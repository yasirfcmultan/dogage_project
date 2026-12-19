import { z } from "zod";
import { db } from "@/lib/db";

const seoSettingsSchema = z.object({
  description: z.string().trim().max(300).optional(),
  llmsEnabled: z.boolean().default(false),
  aiCrawlerRules: z.array(z.object({
    userAgent: z.string().regex(/^[a-zA-Z0-9_-]{2,64}$/),
    allow: z.boolean(),
  })).max(100).default([]),
}).prefault({});

export async function getSeoSettings() {
  const record = await db.siteSetting.findUnique({ where: { key: "seo" } });
  const parsed = seoSettingsSchema.safeParse(record?.value ?? undefined);
  return parsed.success ? parsed.data : { llmsEnabled: false, aiCrawlerRules: [] };
}
