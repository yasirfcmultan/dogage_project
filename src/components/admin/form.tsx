"use client";

import { useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

export type AdminAction = (state: string, form: FormData) => Promise<string>;

export function StudioForm({ action, children, label = "Save changes", className = "studio-panel" }: {
  action: AdminAction; children: ReactNode; label?: string; className?: string;
}) {
  const [message, submit, pending] = useActionState(action, "");
  return <form action={submit} className={className}>
    {children}
    {message && <p className={message.startsWith("Saved") ? "studio-success" : "studio-error"} role="status">{message}</p>}
    <div className="studio-buttons"><Button type="submit" disabled={pending}>{pending ? "Working…" : label}</Button></div>
  </form>;
}
