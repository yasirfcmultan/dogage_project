# Menu Prices Center SEO fixes

WordPress SEO audit and updates, 30 November 2026. Search Console performance and index coverage were unavailable for this property, so the priorities below are based on live responses and the site's published content.

## Robots.txt updated in Rank Math

The live `robots.txt` returned HTTP 200 with 1,081 bytes and zero line breaks. It starts with `#`, so Google treats the entire line as a comment, including the sitemap declaration. A response that bypassed both CDN and WordPress caches had the same problem. The sitemap index itself returned HTTP 200. [Live robots.txt](https://menupricescenter.com/robots.txt) · [Google robots.txt syntax](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec)

The supplied `robots.txt` was saved in Rank Math with the existing crawler groups and directives on separate lines. LiteSpeed was purged. A fresh response returned the corrected rules and a standalone sitemap declaration. The canonical public URL was still a Hostinger CDN cache hit serving the original text on the last check. The Hosting control panel cache flush is pending. [Rank Math robots.txt editor](https://rankmath.com/kb/how-to-edit-robots-txt-with-rank-math/) · [Hostinger CDN cache instructions](https://www.hostinger.com/support/hostinger-cdn-how-to-clear-the-cache/)

## Utility pages removed from the sitemap

Before the update, the sitemap index contained three child sitemaps and 600 unique URLs. The homepage appeared twice and all 37 city categories linked from the homepage were included. The cart, checkout, account and empty shop pages returned 200 and `index, follow`. All four have been set to `noindex` and removed from Rank Math's public page sitemap. Uncategorized contains a Dutch Bros USA article. Confirm where it belongs before excluding the generic archive. Verify or submit the sitemap index once the Search Console property is available. [Sitemap index](https://menupricescenter.com/sitemap_index.xml) · [Page sitemap](https://menupricescenter.com/page-sitemap.xml) · [Category sitemap](https://menupricescenter.com/category-sitemap.xml) · [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)

## City archive copy

The titles, meta descriptions and intros below were published and verified on Lahore, Islamabad and Karachi, which have the most menu guides on the site. The homepage already has a country-focused title and linked city navigation. Move its primary H1 and short intro above the listing widgets when the theme layout can be edited. [Homepage](https://menupricescenter.com/)

| Archive | Rank Math SEO title | Meta description |
| --- | --- | --- |
| [Lahore](https://menupricescenter.com/category/lahore-restaurant-menus/) | Lahore Restaurant Menus & Prices \| Menu Prices Center | Browse Lahore restaurant menus and prices in PKR, from cafés in Gulberg to nihari in Mozang and dining options in Model Town and Johar Town. |
| [Islamabad](https://menupricescenter.com/category/islamabad-restaurant-menus/) | Islamabad Restaurant Menus & Prices \| Menu Prices Center | Browse Islamabad restaurant menus and prices in PKR, including Chinese food in G-11 Markaz and Pakistani dishes in F-7 Markaz and Soan Garden. |
| [Karachi](https://menupricescenter.com/category/karachi-restaurant-menus/) | Karachi Restaurant Menus & Prices \| Menu Prices Center | Browse Karachi restaurant menus and prices in PKR, including burgers in DHA Phase 1, cafés in DHA Phase 6 and pizza in DHA Phase 8. |

- **Lahore intro.** Explore menus from cafés in Gulberg, nihari spots in Mozang and restaurants in Model Town and Johar Town. Individual guides show listed prices in PKR where available.
- **Islamabad intro.** Find menus for Chinese food in G-11 Markaz and Pakistani dishes in F-7 Markaz, Soan Garden and Bhara Kahu. Individual branch guides show listed prices in PKR where available.
- **Karachi intro.** Compare menus from burger spots in DHA Phase 1, cafés in DHA Phase 6 and pizza restaurants in DHA Phase 8. Restaurant guides show listed prices in PKR where available.

## Resolve restaurant guide overlap and price conflicts

- **Hardee’s Karachi.** Both articles describe the Khayaban-e-Badar location in DHA Phase 1. Both return 200 and are indexable. Compare search clicks, search queries and inbound links for both URLs before selecting a primary guide. Merge unique branch details into that guide, apply a permanent redirect from the duplicate, and update any internal links to use the final URL. Verify the redirect lands on a 200 with a self-canonical. [Karachi guide](https://menupricescenter.com/hardees-menu-in-karachi/) · [DHA Phase 1 guide](https://menupricescenter.com/hardees-dha-phase-1-menu-in-karachi/) · [Google redirect guidance](https://developers.google.com/search/docs/crawling-indexing/301-redirects)
- **McDonald’s Lahore.** The Model Town search title is live as “McDonald’s Model Town Lahore Menu & Prices (2026).” The WordPress connection's daily write limit stopped the remaining branch metadata edits. Verify value-meal pricing in the official app before updating the Model Town guide, which gives both Rs 526 and Rs 415 as starting prices. Verify the Filet-O-Fish price and availability across the two guides, and clarify the note next to priced items where portion details are missing. [Model Town guide](https://menupricescenter.com/mcdonalds-menu-in-lahore/) · [MM Alam Road guide](https://menupricescenter.com/mcdonalds-mm-alam-road-menu-in-lahore/)

| Branch | Pending SEO title | Pending meta description |
| --- | --- | --- |
| Model Town | Published and verified | See listed McDonald’s Pakistan menu prices in PKR plus the Model Town branch on Township Link Road, with opening hours and delivery details. |
| MM Alam Road | McDonald’s MM Alam Road Lahore Menu & Prices (2026) | See listed McDonald’s Pakistan menu prices in PKR and find the MM Alam Road branch at Ali Towers in Gulberg III, Lahore, with hours and contact details. |
