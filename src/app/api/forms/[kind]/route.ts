import { z } from "zod";
import { db } from "@/lib/db";
import { boundedJson, InputError, requestIsSameOrigin } from "@/lib/http-input";
import { internalPath } from "@/lib/path";
import { getPublicSecurity } from "@/lib/public-security";
import { consumeLimit, requestIdentity } from "@/lib/rate-limit";
import { published, siteOrigin } from "@/lib/seo";

const formKinds = ["contact", "request", "report", "newsletter", "comment", "review", "unsubscribe"] as const;
const kindSchema = z.enum(formKinds);
const requiredEmail = z.string().trim().max(254).pipe(z.email()).transform((value) => value.toLowerCase());
const email = z.union([requiredEmail, z.literal(""), z.undefined()]).transform((value) => value ?? "");
const name = z.string().trim().max(100).optional().default("");
const displayName = z.string().trim().min(2).max(100);
const text = z.string().trim().max(3000).optional().default("");
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const subject = z.string().trim().max(150).optional().default("");
const publicUrl = z.string().trim().max(500).refine((input) => {
  try {
    const url = new URL(input);
    if (url.username || url.password) return false;
    return url.protocol === "https:" || url.origin === siteOrigin();
  } catch {
    return false;
  }
}, "Enter a valid HTTPS URL.");
const contactSchema = z.object({ name: displayName, email: requiredEmail, subject, message: z.string().trim().min(5).max(3000), sourcePath: z.string().max(300).optional() });
const requestSchema = z.object({ name, email, appName: z.string().trim().min(2).max(160), officialUrl: z.union([publicUrl, z.literal("")]).optional().default(""), reason: text, message: text });
const reportSchema = z.object({ name, email, url: publicUrl, reason: subject, category: subject, details: text, message: text })
  .refine((input) => (input.details || input.message).length >= 5, { path: ["message"], message: "Describe the issue in at least 5 characters." });
const newsletterSchema = z.object({ email: requiredEmail });
const commentSchema = z.object({ name: displayName, email, body: z.string().trim().min(2).max(3000), postId: id.optional(), appId: id.optional() })
  .refine((input) => Boolean(input.postId || input.appId), { message: "Select a published entry." });
const reviewSchema = z.object({ name: displayName, email, body: text, rating: z.coerce.number().int().min(1).max(5), appId: id });
const unsubscribeSchema = z.object({ token: z.uuid() });
const honeypotSchema = z.object({ website: z.string().optional() });

function reportError(error: unknown) {
  if (error instanceof z.ZodError) {
    return Response.json({ error: "Check the form details and try again.", fieldErrors: z.flattenError(error).fieldErrors }, { status: 422 });
  }
  if (error instanceof InputError) return Response.json({ error: error.message }, { status: error.status });
  return Response.json({ error: "The form could not be saved. Try again shortly." }, { status: 503 });
}

function sourcePath(request: Request, suggested?: string) {
  if (suggested) return internalPath(suggested)?.split(/[?#]/)[0] ?? "";
  const referrer = request.headers.get("referer");
  if (!referrer) return "";
  try {
    const ref = new URL(referrer);
    return ref.pathname.length <= 300 && (ref.origin === siteOrigin() || ref.origin === new URL(request.url).origin) ? ref.pathname : "";
  } catch {
    return "";
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  if (!requestIsSameOrigin(request)) return Response.json({ error: "This request could not be verified." }, { status: 403 });
  const kind = kindSchema.safeParse((await params).kind);
  if (!kind.success) return Response.json({ error: "Form not found." }, { status: 404 });
  const identity = requestIdentity(request.headers);
  if (!await consumeLimit(`form:${kind.data}`, identity, 8, 15 * 60_000)) {
    return Response.json({ error: "Too many submissions. Try again in 15 minutes." }, {
      status: 429, headers: { "Retry-After": "900" },
    });
  }
  try {
    if (kind.data !== "unsubscribe" && !(await getPublicSecurity()).publicSubmissions) {
      throw new InputError("Public forms are temporarily unavailable.", 503);
    }
    const raw = await boundedJson(request);
    const honey = honeypotSchema.safeParse(raw);
    if (honey.success && honey.data.website?.trim()) return Response.json({ ok: true }, { status: 201 });

    switch (kind.data) {
      case "contact": {
        const data = contactSchema.parse(raw);
        await db.contactSubmission.create({
          data: { ...data, subject: data.subject || "General inquiry", sourcePath: sourcePath(request, data.sourcePath) },
        });
        break;
      }
      case "request": {
        const { message, reason, ...data } = requestSchema.parse(raw);
        await db.appRequest.create({ data: { ...data, reason: reason || message } });
        break;
      }
      case "report": {
        const { category, details, message, reason, ...data } = reportSchema.parse(raw);
        await db.issueReport.create({ data: { ...data, reason: reason || category || "Other", details: details || message } });
        break;
      }
      case "newsletter": {
        const data = newsletterSchema.parse(raw);
        await db.newsletterSubscription.upsert({
          where: { email: data.email },
          create: data,
          update: { unsubscribedAt: null },
        });
        break;
      }
      case "comment": {
        const { postId, appId, ...data } = commentSchema.parse(raw);
        const post = await db.post.findFirst({
          where: { ...published(), ...(postId ? { id: postId } : { app: { is: { id: appId } } }) },
          select: { id: true },
        });
        if (!post) throw new InputError("Published entry not found.", 404);
        await db.comment.create({ data: { ...data, postId: post.id } });
        break;
      }
      case "review": {
        const data = reviewSchema.parse(raw);
        const app = await db.app.findFirst({ where: { id: data.appId, post: published() }, select: { id: true } });
        if (!app) throw new InputError("Published app or game not found.", 404);
        await db.review.create({ data });
        break;
      }
      case "unsubscribe": {
        const { token } = unsubscribeSchema.parse(raw);
        await db.newsletterSubscription.updateMany({
          where: { unsubscribeToken: token, unsubscribedAt: null },
          data: { unsubscribedAt: new Date() },
        });
        break;
      }
    }
    return Response.json({ ok: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return reportError(error);
  }
}
