"use client";

import "./globals.css";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <html lang="en"><body>
    <main className="status-page">
      <span>500</span>
      <h1>Site temporarily unavailable</h1>
      <p>Reload the page to try again.</p>
      <div className="status-actions"><button className="button primary" type="button" onClick={reset}>Try again</button></div>
    </main>
  </body></html>;
}
