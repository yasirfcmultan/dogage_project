import { createHash } from "node:crypto";
import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";

import { db } from "@/lib/db";
import { emailSchema, verifyPassword } from "@/lib/password";
import { consumeLimit, requestIdentity } from "@/lib/rate-limit";

declare module "next-auth" {
  interface User {
    sessionVersion?: number;
  }

  interface Session {
    user: DefaultSession["user"] & { id: string; sessionVersion: number };
  }
}

const credentialsSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(72).refine((value) => Buffer.byteLength(value, "utf8") <= 72),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: process.env.AUTH_TRUST_HOST === "true" || process.env.NODE_ENV !== "production",
  pages: { signIn: "/admin/login" },
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  providers: [
    Credentials({
      credentials: { email: { type: "email" }, password: { type: "password" } },
      async authorize(raw, request) {
        const data = credentialsSchema.safeParse(raw);
        if (!data.success) return null;

        const { email, password } = data.data;
        const emailKey = createHash("sha256").update(email).digest("hex");
        const period = 15 * 60 * 1000;
        if (!(await consumeLimit("signin-client", requestIdentity(request.headers), 50, period))) return null;
        if (!(await consumeLimit("signin-account", emailKey, 8, period))) return null;

        const user = await db.user.findUnique({
          where: { email },
          select: { id: true, name: true, email: true, passwordHash: true, sessionVersion: true, active: true },
        });

        const valid = await verifyPassword(password, user?.passwordHash);
        if (!user?.active || !valid) return null;

        await db.auditLog.create({
          data: { actorId: user.id, action: "sign_in", entity: "User", entityId: user.id },
        });

        return { id: user.id, name: user.name, email: user.email, sessionVersion: user.sessionVersion };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) token.sessionVersion = user.sessionVersion;
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.user.sessionVersion = typeof token.sessionVersion === "number" ? token.sessionVersion : -1;
      return session;
    },
  },
});
