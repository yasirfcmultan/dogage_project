import { PrismaClient } from "@prisma/client";

const globalDb = globalThis as typeof globalThis & { droidfieldDb?: PrismaClient };

export const db = globalDb.droidfieldDb ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalDb.droidfieldDb = db;
}
