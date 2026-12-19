import { compare, hash } from "bcryptjs";
import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const passwordSchema = z
  .string()
  .min(12, "Use at least 12 characters.")
  .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Use at most 72 UTF-8 bytes.");

// Unknown accounts still incur the same bcrypt work as known accounts.
const dummyHash = "$2b$12$yRKT6G5pH4bWTdlhXQjEZ.rDg2DyUX6OYjT0SdgDCutN4XfSGzXUe";

export async function hashPassword(password: string) {
  return hash(passwordSchema.parse(password), 12);
}

export async function verifyPassword(password: string, digest?: string) {
  const valid = await compare(password, digest ?? dummyHash);
  return Boolean(digest && valid);
}
