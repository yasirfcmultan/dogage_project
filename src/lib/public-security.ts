import { z } from "zod";
import { db } from "@/lib/db";

const flags = z.object({
  publicSubmissions: z.unknown().optional(),
  downloadsEnabled: z.unknown().optional(),
});

export async function getPublicSecurity() {
  const setting = await db.siteSetting.findUnique({ where: { key: "security" }, select: { value: true } });
  const data = flags.safeParse(setting?.value);
  return {
    publicSubmissions: !data.success || data.data.publicSubmissions !== false,
    downloadsEnabled: !data.success || data.data.downloadsEnabled !== false,
  };
}
