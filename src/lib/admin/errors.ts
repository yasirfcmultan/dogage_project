import { Prisma } from "@prisma/client";
import { z } from "zod";
import { AccessError } from "@/lib/access";
import { InputError } from "@/lib/http-input";

export class StudioError extends Error {}

export function actionMessage(error: unknown) {
  if (error instanceof AccessError || error instanceof StudioError || error instanceof InputError) return error.message;
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    return issue ? [issue.path.join(" "), issue.message].filter(Boolean).join(". ") : "Check the form fields.";
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return "A record already uses that unique value.";
    if (error.code === "P2003") return "A linked record prevents this change.";
    if (error.code === "P2025") return "This record no longer exists.";
  }
  console.error("Studio action failed", error instanceof Error ? error.name : "UnknownError");
  return "The change could not be saved. Try again.";
}
