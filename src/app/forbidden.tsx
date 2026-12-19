import Link from "next/link";

export default function Forbidden() {
  return <main className="status-page">
    <span>403</span>
    <h1>Access restricted</h1>
    <p>This page requires an account with the appropriate permissions.</p>
    <div className="status-actions"><Link href="/" className="button primary">Go to homepage</Link>
      <Link href="/admin/login" className="button secondary">Admin sign-in</Link></div>
  </main>;
}
