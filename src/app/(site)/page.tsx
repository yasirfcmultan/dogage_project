import { Homepage } from "@/components/site/home";
import { Schema } from "@/components/site/content";
import { pageMetadata, siteOrigin } from "@/lib/seo";
import { getSiteSettings } from "@/lib/site";

export async function generateMetadata() {
  const site = await getSiteSettings();
  return pageMetadata({ title: site.name, excerpt: site.description }, "/");
}

export default async function Home() {
  const site = await getSiteSettings();
  const url = siteOrigin();
  const schema = [
    {
      "@context": "https://schema.org", "@type": "Organization", "@id": `${url}/#organization`,
      name: site.name, url,
      ...(site.logo && { logo: new URL(site.logo, url).href }),
    },
    {
      "@context": "https://schema.org", "@type": "WebSite", name: site.name, url, description: site.description,
      publisher: { "@id": `${url}/#organization` },
    },
  ];
  return <>
    {schema.map((value) => <Schema key={value["@type"]} data={value} />)}
    <Homepage brand={site.name} description={site.description} />
  </>;
}
