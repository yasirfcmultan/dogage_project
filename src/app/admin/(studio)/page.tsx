import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { db } from "@/lib/db";
import { getActor, hasPermission } from "@/lib/access";

export default async function Dashboard() {
  const actor = await getActor();
  const canPublish = hasPermission(actor, "catalog:publish");
  const visibility = canPublish ? {} : { authorId: actor?.id ?? "" };
  const [posts, drafts, scheduled, recent] = await Promise.all([
    db.post.count({ where: visibility }),
    db.post.count({ where: { ...visibility, status: "DRAFT" } }),
    db.post.count({ where: { ...visibility, status: "SCHEDULED", publishedAt: { gt: new Date() } } }),
    db.post.findMany({ where: visibility, orderBy: { updatedAt: "desc" }, take: 8 }),
  ]);
  return <>
    <header className="studio-title"><h1>Dashboard</h1><p>Manage the editorial catalog and website.</p></header>
    <div className="studio-stats">
      {[["Posts", posts], ["Drafts", drafts], ["Upcoming scheduled posts", scheduled]].map(([label, count]) => <div className="studio-panel" key={label}><span>{label}</span><strong>{count}</strong></div>)}
    </div>
    <section className="studio-panel"><h2>Recently edited</h2>
      {recent.length ? <ul className="studio-rows">{recent.map((post) => <li key={post.id}><Link href={`/admin/posts/${post.id}`}>{post.title}<ArrowUpRight size={15} /></Link><small>{post.status.toLowerCase()}</small></li>)}</ul> : <p>No posts yet. <Link href="/admin/posts/new">Start a new post</Link>.</p>}
    </section>
  </>;
}
