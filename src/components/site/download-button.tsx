"use client";

import { Download } from "lucide-react";
import { useState, type FormEvent } from "react";
import { recordPublicConversion } from "./analytics";

export function DownloadButton({ id, external }: { id: string; external: boolean }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const path = `/api/downloads/${encodeURIComponent(id)}`;
  async function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setWorking(true);
    setError("");
    try {
      const response = await fetch(path, { method: "POST", headers: { Accept: "application/json" } });
      const result = await response.json() as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error ?? "This download is currently unavailable.");
      recordPublicConversion("download_ready", { file_id: id });
      window.location.assign(result.url);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Unable to prepare the download.");
    } finally {
      setWorking(false);
    }
  }
  return <form method="post" action={path} onSubmit={prepare}>
    <button type="submit" className="button primary" disabled={working}><Download size={18} />
      {working ? "Preparing…" : external ? "Open official source" : "Download APK"}
    </button>
    {error && <p className="form-error" role="alert">{error}</p>}
  </form>;
}
