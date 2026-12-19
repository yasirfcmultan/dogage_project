import type { ComponentProps } from "react";

export function Field({ label, ...input }: ComponentProps<"input"> & { label: string }) {
  return <label>{label}<input {...input} /></label>;
}
export function Area({ label, ...input }: ComponentProps<"textarea"> & { label: string }) {
  return <label>{label}<textarea {...input} /></label>;
}
export function SelectField({ label, children, ...input }: ComponentProps<"select"> & { label: string }) {
  return <label>{label}<select {...input}>{children}</select></label>;
}
export function Check({ label, ...input }: ComponentProps<"input"> & { label: string }) {
  return <label><input type="checkbox" {...input} />{label}</label>;
}
export const utcValue = (value?: Date | null) => value?.toISOString().slice(0, 16) ?? "";
export const statuses = ["DRAFT", "PUBLISHED", "SCHEDULED", "TRASHED"];
export const options = (values: readonly (string | readonly [string, string])[]) => values.map((value) => {
  const [key, title] = typeof value === "string" ? [value, value.toLowerCase().replaceAll("_", " ")] : value;
  return <option key={key} value={key}>{title}</option>;
});
