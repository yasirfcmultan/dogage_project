"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <section className="status-page" aria-labelledby="server-error">
    <span>500</span>
    <h1 id="server-error">Page temporarily unavailable</h1>
    <p>Try the page again in a moment or return to the homepage.</p>
    <div className="status-actions"><button className="button primary" type="button" onClick={reset}>Try again</button>
      <Link href="/" className="button secondary">Go to homepage</Link></div>
  </section>;
}
