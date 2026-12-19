import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/components/admin/admin.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Droidfield Studio", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className="studio">{children}</div>;
}
