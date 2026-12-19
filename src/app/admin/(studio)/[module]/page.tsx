import { forbidden, notFound, redirect } from "next/navigation";
import { ModuleView, type StudioQuery } from "@/components/admin/module-view";
import { getActor, hasPermission } from "@/lib/access";
import { isModule, modules } from "@/lib/admin/modules";

export default async function StudioModule({ params, searchParams }: { params: Promise<{ module: string }>; searchParams: Promise<StudioQuery> }) {
  const [{ module }, query, actor] = await Promise.all([params, searchParams, getActor()]);
  if (!actor) redirect("/admin/login");
  if (!isModule(module)) notFound();
  const [name, permission] = modules[module];
  if (!hasPermission(actor, permission)) forbidden();
  return <>
    <header className="studio-title"><h1>{name}</h1></header>
    <ModuleView module={module} query={query} actor={actor} />
  </>;
}
