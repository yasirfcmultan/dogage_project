"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";

const key = "droidfield-analytics-consent";
type Consent = "accepted" | "declined";
type AnalyticsWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };

function analyticsWindow() {
  const browser = window as AnalyticsWindow;
  browser.dataLayer ??= [];
  return browser;
}

export function recordPublicConversion(event: string, details: Record<string, string> = {}) {
  if (localStorage.getItem(key) !== "accepted") return;
  const browser = analyticsWindow();
  if (browser.gtag) browser.gtag("event", event, details);
  else browser.dataLayer?.push({ event, ...details });
}

export function AnalyticsConsent({ ga4, gtm, firstParty }: { ga4?: string; gtm?: string; firstParty?: boolean }) {
  const [consent, setConsent] = useState<Consent | null>(null);
  const [prompt, setPrompt] = useState(false);
  const [ready, setReady] = useState(false);
  const initialized = useRef(false);
  const lastPath = useRef<string | null>(null);
  const pathname = usePathname();
  useEffect(() => {
    const stored = localStorage.getItem(key);
    if (stored === "accepted" || stored === "declined") setConsent(stored);
    else setPrompt(true);
  }, []);
  useEffect(() => {
    if (consent !== "accepted" || initialized.current) return;
    initialized.current = true;
    const browser = analyticsWindow();
    if (ga4) {
      browser.gtag = (...parameters) => browser.dataLayer?.push(parameters);
      browser.gtag("js", new Date());
      browser.gtag("config", ga4, { send_page_view: false, allow_google_signals: false });
    }
    if (gtm) browser.dataLayer?.push({ "gtm.start": Date.now(), event: "gtm.js" });
    setReady(true);
  }, [consent, ga4, gtm]);
  useEffect(() => {
    if (!ready || consent !== "accepted" || lastPath.current === pathname) return;
    if (new URLSearchParams(window.location.search).has("preview") || pathname === "/newsletter/unsubscribe" || pathname === "/search") {
      lastPath.current = null;
      return;
    }
    lastPath.current = pathname;
    if (ga4 || gtm) recordPublicConversion("page_view", { page_path: pathname, page_location: window.location.origin + pathname });
    if (firstParty) {
      fetch("/api/traffic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        referrerPolicy: "no-referrer",
        body: JSON.stringify({ event: "page_view", path: pathname, consent: "accepted" }),
        keepalive: true,
      }).catch(() => {});
    }
  }, [consent, ready, pathname, firstParty, ga4, gtm]);

  function choose(choice: Consent) {
    const revoke = consent === "accepted" && choice === "declined";
    localStorage.setItem(key, choice);
    setConsent(choice);
    setPrompt(false);
    if (revoke) window.location.reload();
  }

  return <>
    <button className="footer-privacy-button" type="button" onClick={() => setPrompt(true)}>Analytics choices</button>
    {prompt && <aside className="consent-notice" aria-label="Optional analytics">
      <div><strong>Optional analytics</strong>
        <p>Allow usage analytics to help us understand which parts of the catalog people use. <Link href="/privacy-policy">Privacy policy</Link></p>
      </div>
      <div className="consent-actions"><button type="button" className="button secondary" onClick={() => choose("declined")}>Decline</button>
        <button type="button" className="button primary" onClick={() => choose("accepted")}>Allow analytics</button></div>
    </aside>}
    {ready && consent === "accepted" && ga4 && <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga4}`} strategy="afterInteractive" />}
    {ready && consent === "accepted" && gtm && <Script src={`https://www.googletagmanager.com/gtm.js?id=${gtm}`} strategy="afterInteractive" />}
  </>;
}
