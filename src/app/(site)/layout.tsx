import { Layers3 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { AnalyticsConsent } from "@/components/site/analytics";
import { HeaderControls } from "@/components/site/navigation";
import { SiteImage } from "@/components/site/visuals";
import { getPublicNavigation, getSiteSettings } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const verify = settings.raw.searchConsoleVerification;
  return {
    title: { default: settings.name, template: `%s | ${settings.name}` },
    description: settings.description,
    verification: typeof verify === "string" && /^[A-Za-z0-9_-]{8,160}$/.test(verify) ? { google: verify } : undefined,
  };
}

function Brand({ name, logo }: { name: string; logo?: string }) {
  return <Link href="/" className="brand" aria-label={`${name} home`}>
    <span className="brand-emblem" aria-hidden="true">
      {logo ? <SiteImage src={logo} alt="" width={38} height={38} /> : <Layers3 size={23} strokeWidth={2.4} />}
    </span>
    <span>{name}</span>
  </Link>;
}

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [settings, navigation] = await Promise.all([getSiteSettings(), getPublicNavigation()]);
  const analytics = settings.raw.analytics;
  const analyticsConfig = analytics && typeof analytics === "object" && !Array.isArray(analytics) ? analytics : {};
  const ga4Value = settings.raw.ga4MeasurementId ?? analyticsConfig.ga4MeasurementId;
  const gtmValue = settings.raw.gtmContainerId ?? analyticsConfig.gtmContainerId;
  const ga4 = typeof ga4Value === "string" && /^G-[A-Z0-9]+$/.test(ga4Value) ? ga4Value : undefined;
  const gtm = typeof gtmValue === "string" && /^GTM-[A-Z0-9]+$/.test(gtmValue) ? gtmValue : undefined;
  const firstParty = settings.raw.firstPartyAnalytics === true;
  return <div className="site-root" style={settings.accent ? { "--accent": settings.accent } as CSSProperties : undefined}>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="site-header">
      <div className="container header-inner"><Brand name={settings.name} logo={settings.logo} />
        <HeaderControls navigation={navigation.header} />
      </div>
    </header>
    <main id="main-content" tabIndex={-1}>{children}</main>
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-about"><Brand name={settings.name} logo={settings.logo} /><p>{settings.description}</p></div>
        <nav aria-label="Footer navigation" className="footer-links">
          {navigation.footer.map((item) => item.children.length
            ? <div className="footer-group" key={item.id}>
              <h2><Link href={item.url}>{item.title}</Link></h2>
              <ul>{item.children.map((child) => <li key={child.id}><Link href={child.url}>{child.title}</Link></li>)}</ul>
            </div>
            : <Link key={item.id} href={item.url}>{item.title}</Link>)}
        </nav>
      </div>
      <div className="container footer-bottom"><span>© {new Date().getUTCFullYear()} {settings.name}</span>
        {(ga4 || gtm || firstParty) && <AnalyticsConsent ga4={ga4} gtm={gtm} firstParty={firstParty} />}
      </div>
    </footer>
  </div>;
}
