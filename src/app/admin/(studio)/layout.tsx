import Link from "next/link";
import { redirect } from "next/navigation";
import { Grid2X2, LogOut, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { signOut } from "@/auth";
import { getActor, hasPermission } from "@/lib/access";
import { modules } from "@/lib/admin/modules";

async function logout() {
  "use server";
  await signOut({ redirectTo: "/admin/login" });
}

export default async function StudioLayout({ children }: { children: ReactNode }) {
  const actor = await getActor();
  if (!actor) redirect("/admin/login");
  const visible = Object.entries(modules).filter(([, [, permission]]) => hasPermission(actor, permission));
  const groups = [...new Set(visible.map(([, [, , group]]) => group))];
  return <div className="studio-layout">
    <aside className="studio-sidebar">
      <Link className="studio-brand" href="/admin"><Grid2X2 size={20} /> Droidfield Studio</Link>
      <nav aria-label="Studio navigation">
        <Link href="/admin">Dashboard</Link>
        {hasPermission(actor, "catalog:edit") && <Link href="/admin/posts/new"><Plus size={16} /> Add new post</Link>}
        {groups.map((group) => <div key={group} className="studio-navgroup">
          <h2>{group}</h2>
          {visible.filter(([, [, , value]]) => value === group).map(([key, [name]]) => <Link key={key} href={`/admin/${key}`}>{name}</Link>)}
        </div>)}
      </nav>
    </aside>
    <div className="studio-body">
      <header className="studio-top">
        <Link href="/">View site</Link>
        <span>{actor.name} <small>{actor.role.toLowerCase()}</small></span>
        <form action={logout}><button type="submit" title="Sign out" aria-label="Sign out"><LogOut size={18} /></button></form>
      </header>
      <main className="studio-content">{children}</main>
    </div>
  </div>;
}
