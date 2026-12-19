"use client";

import { Mail } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { recordPublicConversion } from "./analytics";

export type FormKind = "contact" | "request" | "report" | "newsletter" | "comment" | "review" | "unsubscribe";

type Field = {
  name: string;
  label: string;
  type?: "email" | "url" | "textarea" | "rating" | "text";
  required?: boolean;
  placeholder?: string;
  maxLength?: number;
};

const fields: Record<FormKind, Field[]> = {
  contact: [
    { name: "name", label: "Your name", required: true, maxLength: 100 },
    { name: "email", label: "Email address", type: "email", required: true, maxLength: 254 },
    { name: "subject", label: "Subject", maxLength: 150 },
    { name: "message", label: "Message", type: "textarea", required: true, maxLength: 3000 },
  ],
  request: [
    { name: "appName", label: "App or game name", required: true, maxLength: 160 },
    { name: "officialUrl", label: "Developer or official store URL", type: "url", maxLength: 500 },
    { name: "message", label: "Why should we cover it?", type: "textarea", maxLength: 3000 },
    { name: "name", label: "Your name", maxLength: 100 },
    { name: "email", label: "Email address", type: "email", maxLength: 254 },
  ],
  report: [
    { name: "url", label: "Affected page URL", type: "url", required: true, maxLength: 500 },
    { name: "category", label: "Issue type", maxLength: 100 },
    { name: "message", label: "Describe the issue", type: "textarea", required: true, maxLength: 3000 },
    { name: "email", label: "Email address", type: "email", maxLength: 254 },
  ],
  newsletter: [{ name: "email", label: "Email address", type: "email", required: true, placeholder: "you@example.com", maxLength: 254 }],
  comment: [
    { name: "name", label: "Display name", required: true, maxLength: 100 },
    { name: "body", label: "Comment", type: "textarea", required: true, maxLength: 3000 },
  ],
  review: [
    { name: "name", label: "Display name", required: true, maxLength: 100 },
    { name: "rating", label: "Rating", type: "rating", required: true },
    { name: "body", label: "Your experience", type: "textarea", maxLength: 3000 },
  ],
  unsubscribe: [],
};

const buttonLabels: Record<FormKind, string> = {
  contact: "Send message",
  request: "Send request",
  report: "Send report",
  newsletter: "Subscribe",
  comment: "Submit comment",
  review: "Submit review",
  unsubscribe: "Unsubscribe",
};

const confirmations: Record<FormKind, string> = {
  contact: "Your message has been received.",
  request: "Your suggestion has been received.",
  report: "Your issue report has been received.",
  newsletter: "Your subscription has been recorded.",
  comment: "Your comment has been submitted for review.",
  review: "Your review has been submitted for moderation.",
  unsubscribe: "Your email will no longer receive this newsletter.",
};

export function PublicForm({ kind, defaults }: { kind: FormKind; defaults?: Record<string, string> }) {
  const id = useId();
  const [status, setStatus] = useState<"idle" | "working" | "done" | "error">("idle");
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const newsletter = kind === "newsletter";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus("working");
    setMessage("");
    setFieldErrors({});
    const data = { ...defaults, ...Object.fromEntries(new FormData(form)) };
    try {
      const response = await fetch(`/api/forms/${kind}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { error?: string; fieldErrors?: Record<string, string[]> } | null;
        setFieldErrors(result?.fieldErrors ?? {});
        throw new Error(result?.error ?? "Please check your details and try again.");
      }
      form.reset();
      setStatus("done");
      setMessage(confirmations[kind]);
      if (kind === "contact" || kind === "request" || kind === "newsletter") recordPublicConversion(`${kind}_submitted`);
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Unable to submit the form.");
    }
  }
  return (
    <form method="post" action={`/api/forms/${kind}`} className={newsletter ? "public-form newsletter-form" : "public-form"}
      onSubmit={submit} aria-busy={status === "working"}>
      {fields[kind].map((field) => {
        const fieldId = `${id}-${field.name}`;
        const errors = fieldErrors[field.name];
        const shared = {
          id: fieldId, name: field.name, required: field.required,
          defaultValue: defaults?.[field.name], "aria-invalid": errors?.length ? true : undefined,
          "aria-describedby": errors?.length ? `${fieldId}-error` : undefined,
        };
        return <div key={field.name} className="public-field">
          <label className={newsletter ? "visually-hidden" : undefined} htmlFor={fieldId}>
            {field.label}{!newsletter && !field.required && <span> (optional)</span>}
          </label>
          {field.type === "textarea" ? <textarea {...shared} rows={5} maxLength={field.maxLength} />
            : field.type === "rating" ? <select {...shared} defaultValue={defaults?.[field.name] ?? ""}>
              <option value="" disabled>Choose a rating</option>
              {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} out of 5</option>)}
            </select>
              : <div className={newsletter ? "newsletter-field" : undefined}>
                {newsletter && <Mail size={18} aria-hidden="true" />}
                <input {...shared} type={field.type ?? "text"} autoComplete={field.name === "email" ? "email" : field.name === "name" ? "name" : undefined}
                  maxLength={field.maxLength} placeholder={field.placeholder} />
              </div>}
          {errors?.length ? <small id={`${fieldId}-error`} className="form-error">{errors.join(" ")}</small> : null}
        </div>;
      })}
      <div hidden><label htmlFor={`${id}-website`}>Website</label><input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off" /></div>
      <button className="button primary" disabled={status === "working"} type="submit">{status === "working" ? "Sending…" : buttonLabels[kind]}</button>
      {message && <p role={status === "error" ? "alert" : "status"} className={status === "error" ? "form-error" : "form-confirmation"}>{message}</p>}
    </form>
  );
}
