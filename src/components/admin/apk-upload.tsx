"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Area, SelectField, Check, Field, options } from "./fields";
import { Button } from "@/components/ui/button";

export function ApkUpload({ versions, maxBytes }: { versions: [string, string][]; maxBytes: number }) {
  const router = useRouter();
  const [state, setState] = useState({ busy: false, message: "", succeeded: false });
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    if (!(file instanceof File) || !file.size || file.size > maxBytes) {
      setState({ busy: false, message: `Choose an APK up to ${Math.floor(maxBytes / 1048576)} MiB.`, succeeded: false });
      return;
    }
    data.set("authorizationVerified", data.get("authorizationVerified") === "on" ? "true" : "false");
    setState({ busy: true, message: "", succeeded: false });
    try {
      const response = await fetch("/api/admin/downloads/upload", { method: "POST", body: data, headers: { Accept: "application/json" } });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "The APK upload could not be completed.");
      setState({ busy: false, message: `Upload received. Scan status is ${String(result.scanStatus).toLowerCase()}.`, succeeded: true });
      form.reset();
      router.refresh();
    } catch (error) {
      setState({ busy: false, message: error instanceof Error ? error.message : "The APK upload could not be completed.", succeeded: false });
    }
  }
  return <form className="studio-panel" onSubmit={upload} method="post" encType="multipart/form-data" action="/api/admin/downloads/upload">
    <h2>Upload an authorized APK</h2>
    <p>New files stay private until scanning succeeds and a download manager activates them.</p>
    <SelectField label="App version" name="versionId" required><option value="">Choose a version</option>{options(versions)}</SelectField>
    <Field label="APK file" name="file" type="file" accept=".apk,application/vnd.android.package-archive" required />
    <Area label="File-specific evidence of distribution permission" name="authorizationEvidence" required maxLength={4000} />
    <Check label="I verified permission for this file" name="authorizationVerified" value="on" required />
    {state.message && <p className={state.succeeded ? "studio-success" : "studio-error"} role="status">{state.message}</p>}
    <Button type="submit" disabled={state.busy}>{state.busy ? "Uploading and scanning…" : "Upload APK"}</Button>
  </form>;
}
