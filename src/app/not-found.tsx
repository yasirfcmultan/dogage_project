import Link from "next/link";
import { recordNotFound } from "@/lib/not-found";

export default async function NotFound() {
  await recordNotFound();
  return <section className="status-page" aria-labelledby="missing-page">
    <span>404</span>
    <h1 id="missing-page">Page not found</h1>
    <p>The address may have changed, or the listing may be awaiting publication.</p>
    <div className="status-actions"><Link href="/" className="button primary">Go to homepage</Link>
      <Link href="/search" className="button secondary">Search the catalog</Link></div>
  </section>;
}
