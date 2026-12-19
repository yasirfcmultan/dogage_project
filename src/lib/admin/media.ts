"use server";

import { revalidatePath } from "next/cache";
import { audit, requirePermission } from "@/lib/access";
import { db } from "@/lib/db";
import { addImage } from "@/lib/media";
import { actionMessage, StudioError } from "./errors";
import { field, freshId, text, url } from "./input";

export async function saveMedia(id: string, _state: string, form: FormData) {
  try {
    const actor = await requirePermission("catalog:edit");
    const alt = text(300).parse(field(form, "alt"));
    const file = form.get("file");
    if (!id && file instanceof File && file.size) {
      await addImage(actor, file, alt);
    } else {
      const destination = url.parse(field(form, "url"));
      await db.$transaction(async (tx) => {
        const previous = id ? await tx.media.findUnique({ where: { id: freshId.parse(id) } }) : null;
        if (id && !previous) throw new StudioError("This media item no longer exists.");
        if (previous && actor.role === "CONTRIBUTOR" && previous.uploadedById !== actor.id) throw new StudioError("Contributors can edit their own uploads.");
        if (!previous && !destination) throw new StudioError("Choose an image file or enter an authorized image URL.");
        const record = previous
          ? await tx.media.update({ where: { id }, data: { alt } })
          : await tx.media.create({ data: { alt, url: destination, fileName: destination.split("/").pop()?.slice(0, 160) || "Image", contentType: "image/remote", uploadedById: actor.id } });
        await audit(actor, id ? "media.update" : "media.register", "Media", record.id, {}, tx);
      });
    }
  } catch (error) {
    return actionMessage(error);
  }
  revalidatePath("/admin/media");
  return "Saved media.";
}
