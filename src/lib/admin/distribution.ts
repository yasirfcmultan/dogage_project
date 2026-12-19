"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/access";
import { createExternalDownload, retryDownloadScan, setDownloadActive } from "@/lib/distribution";
import { actionMessage, StudioError } from "./errors";
import { checked, field, freshId, required, web } from "./input";

export async function manageDownload(operation: "external" | "scan" | "activate" | "deactivate", id: string, _state: string, form: FormData) {
  try {
    const actor = await requirePermission("downloads:manage");
    if (operation === "external") {
      await createExternalDownload(actor, {
        versionId: freshId.parse(field(form, "versionId")),
        externalUrl: web.parse(field(form, "externalUrl")),
        authorizationEvidence: required(4000).parse(field(form, "authorizationEvidence")),
        authorizationVerified: checked(form, "authorizationVerified"),
      });
    } else if (operation === "scan") {
      const record = await retryDownloadScan(actor, freshId.parse(id));
      if (record.scanStatus !== "CLEAN") throw new StudioError(`File status is ${record.scanStatus.toLowerCase()}. The file remains private.`);
    } else if (operation === "activate" || operation === "deactivate") await setDownloadActive(actor, freshId.parse(id), operation === "activate");
    else throw new StudioError("This distribution action is unavailable.");
  } catch (error) {
    return actionMessage(error);
  }
  revalidatePath("/", "layout");
  return "Saved distribution record.";
}
