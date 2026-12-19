import type { AppType, ContentStatus, Prisma, SectionType } from "@prisma/client";

type Faq = { question: string; answer: string };
type EditorialEntry = {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  faqs?: Faq[];
  status?: ContentStatus;
};

export const categories: Array<{ slug: string; name: string; type: AppType; icon: string; color: string; description: string }> = [
  { slug: "productivity", name: "Productivity", type: "APP", icon: "list-todo", color: "#41664e", description: "Find Android tools for organizing work, taking notes, and simplifying tasks you repeat every day." },
  { slug: "media", name: "Audio & Video", type: "APP", icon: "headphones", color: "#87502f", description: "Explore players, podcast managers, and tools for listening or watching on the go." },
  { slug: "navigation", name: "Maps & Travel", type: "APP", icon: "compass", color: "#326279", description: "Plan routes, save places, and find offline maps before your next trip." },
  { slug: "education", name: "Education", type: "APP", icon: "graduation-cap", color: "#5b4b86", description: "Study on Android with flashcards, reference libraries, and tools that help you build a learning routine." },
  { slug: "utilities", name: "Utilities", type: "APP", icon: "settings", color: "#566535", description: "Find focused tools for managing your device, working with files, and handling everyday chores." },
  { slug: "role-playing", name: "Role-playing", type: "GAME", icon: "swords", color: "#794c37", description: "Find Android role-playing games where building a character and learning the world shape each run." },
  { slug: "strategy", name: "Strategy", type: "GAME", icon: "blocks", color: "#365585", description: "Compare Android strategy games built around planning, resource management, and tactical decisions." },
  { slug: "puzzle", name: "Puzzle", type: "GAME", icon: "puzzle", color: "#67513a", description: "Explore logic puzzles and other games designed around finding patterns and testing solutions." },
];

export const pages: EditorialEntry[] = [
  {
    slug: "about-us",
    title: "About Droidfield",
    excerpt: "An independent field guide to Android apps and games, with clear sources and context for what you install.",
    content: `<p>Droidfield helps you decide which Android apps and games are worth installing. Listings bring together what an app does, who makes it, and where its publisher makes it available.</p>
<h2>How listings work</h2><p>We use developer documentation, official download pages, and published release notes to describe each listing. When a source does not disclose a version, compatibility requirement, or file size, we leave the field blank.</p>
<h2>Where files come from</h2><p>We link to official sources by default. A file offered directly on Droidfield must have distribution permission and pass our upload review. A malware scan is one part of that review and has limits.</p>
<h2>Help improve the guide</h2><p>If something is missing, <a href="/request-app">suggest an app</a>. If a listing contains outdated information or a broken link, <a href="/report-issue">send an issue report</a>.</p>`,
  },
  {
    slug: "contact-us",
    title: "Contact Droidfield",
    excerpt: "Reach the Droidfield team about listings, rights questions, publisher enquiries, or feedback on the catalog.",
    content: `<p>Use the contact form for editorial, publishing, or website enquiries. Include a link to the relevant listing or developer page when you have one.</p><h2>Choose the right form</h2><p>For a new listing, <a href="/request-app">request an app or game</a>. For a broken link, incorrect detail, or issue with a file, <a href="/report-issue">report an issue</a>. If you represent a developer, see the <a href="/developers">developer information</a> before sending materials.</p><p>Use an email address where we can reach you. Keep account passwords, device identifiers, and other sensitive details out of your message.</p>`,
  },
  {
    slug: "faqs",
    title: "Frequently asked questions",
    excerpt: "Find answers about Droidfield listings, official downloads, compatibility, and how to report an issue.",
    content: "<p>Use these answers to understand a listing or find the right way to reach us.</p>",
    faqs: [
      { question: "Where do app and game links go?", answer: "A listing may link to a developer website or an official store that the developer identifies. If Droidfield hosts an authorized APK, the download page shows its file details." },
      { question: "How do I check whether an app works on my device?", answer: "Compare the Android requirement in the listing with the version shown in your device settings. Where requirements are unavailable or vary by device, check the publisher’s listing." },
      { question: "What if a download link is broken?", answer: "Use the report link on the listing and include what happened, the page address, and which version you tried." },
      { question: "Can I suggest an app or game?", answer: "Yes. Send the name and its official website or store page through the app request form. We review suggestions before listing them." },
      { question: "How does a developer update a listing?", answer: "Use the contact page with the Droidfield listing URL and a link to the developer’s updated information. We may need to verify your connection to the app." },
    ],
  },
  {
    slug: "request-app",
    title: "Request an app or game",
    excerpt: "Suggest an Android app or game and include a link to the developer’s official page so we can review it.",
    content: "<p>Tell us the app or game you want to see in Droidfield. An official store page or developer website helps us identify the right project when names are similar.</p><p>Use the message field to explain where the app fits or why you find it useful. We review suggestions for relevance, reliable publisher information, and an official source.</p>",
  },
  {
    slug: "report-issue",
    title: "Report an issue",
    excerpt: "Report a broken download link, incorrect app information, an accessibility issue, or a problem with the website.",
    content: "<p>Add the page address and describe what you expected to happen. If the issue affects a particular app version or Android release, tell us which one. If you see an error message, include its text without any private information.</p>",
  },
  {
    slug: "developers",
    title: "Developer information",
    excerpt: "Find out how to suggest an Android listing, send a correction, or discuss authorized distribution on Droidfield.",
    content: `<p>Developers can suggest an app or ask us to correct an existing entry. Start with the <a href="/contact-us">contact form</a> and tell us who maintains the app and where it is published.</p>
<h2>What to include</h2><ul><li>App name, package ID, official landing page, and developer contact.</li><li>A source for compatibility requirements and recent changes.</li><li>Permission details for any screenshots, icons, or files you want Droidfield to host.</li></ul>
<h2>Distribution review</h2><p>We can link to a developer-authorized source. Before hosting a file, we review distribution permissions, validate the upload, record its checksum, and require a clean malware scan. Provide the release and scope when granting permission.</p>`,
  },
  {
    slug: "blog",
    title: "The Droidfield journal",
    excerpt: "Practical guides for choosing, updating, and using Android apps and games.",
    content: "<p>Find practical explanations of Android compatibility, official app sources, offline tools, and release notes. Each guide focuses on decisions you can apply to your own device.</p>",
  },
  {
    slug: "privacy-policy",
    title: "Privacy policy",
    excerpt: "How Droidfield handles submissions, moderation, staff access, subscriptions, and download activity.",
    status: "DRAFT",
    content: `<p>Droidfield processes information needed to operate the catalog, respond to requests, and protect staff access.</p><h2>Information you provide</h2><p>Contact messages, listing requests, issue reports, and reviews may include your name, email address, and message. Newsletter sign-ups store your email and subscription status. We use this information to respond, moderate content, and manage subscriptions.</p><h2>Website activity and cookies</h2><p>Staff sessions use authentication cookies. The website can remember a theme preference. Download events can record the file requested, time, outcome, and source page. Rate limiting uses limited request identifiers to protect site forms, analytics collection, and sign-in.</p><h2>Optional services</h2><p>Where enabled and allowed through your analytics choice, the site can increment a daily total for a public page. This report contains the page path, date, and total. Review or change your choice through the analytics link in the footer. This policy will identify any additional analytics providers or advertising services when those are enabled.</p><h2>Contact about your information</h2><p>Use the <a href="/contact-us">contact form</a> for questions about use of your information or requests concerning your submission.</p>`,
  },
  {
    slug: "terms-and-conditions",
    title: "Terms and conditions",
    excerpt: "The terms for using the Droidfield catalog, submitting content, and following developer links.",
    status: "DRAFT",
    content: `<p>Droidfield provides editorial information about Android software and links to developer-authorized sources.</p><h2>App ownership and availability</h2><p>Third-party apps and their trademarks belong to their respective owners. Apps are subject to any license or terms from their publisher. Availability and compatibility can change by region, store, and device.</p><h2>Submissions</h2><p>Use the website’s forms for relevant requests, corrections, or firsthand reviews. Submissions may be moderated before publication. You are responsible for any information or materials you submit.</p><h2>Corrections</h2><p>Use the <a href="/report-issue">issue report form</a> if you find an error in the catalog. Rights questions can be sent through the <a href="/contact-us">contact form</a>.</p>`,
  },
  {
    slug: "dmca",
    title: "Copyright and takedown requests",
    excerpt: "How to contact Droidfield about material you own or represent.",
    status: "DRAFT",
    content: `<p>If you believe material on Droidfield infringes rights you control, use the <a href="/contact-us">contact form</a> and select a subject that identifies it as a copyright request.</p><h2>What helps us locate the material</h2><p>Identify the protected work, provide the specific Droidfield page or file URL, and explain your relationship to the rights holder. Include a reliable reply address. We may ask for information needed to review the request and may restrict access to material while it is investigated.</p>`,
  },
  {
    slug: "disclaimer",
    title: "Disclaimer",
    excerpt: "Important context about availability, compatibility, external sources, and file checks.",
    status: "DRAFT",
    content: `<p>Droidfield provides editorial guidance about Android software. Publisher pages can change after a listing is updated. Check the official source before installing if compatibility, pricing, availability, or privacy practices matter to your decision.</p><h2>Downloads and external sources</h2><p>External downloads are operated by their publishers or stores. For a file hosted on Droidfield, a checksum identifies the bytes of that release, and scanning helps identify some known threats. These measures have limits.</p><p><a href="/report-issue">Tell us about incorrect details or a problem with a link.</a></p>`,
  },
];

type ServiceTopic = {
  slug: string;
  title: string;
  excerpt: string;
  focus: string;
  benefits: string[];
  steps: string[];
  question: string;
  answer: string;
  status: ContentStatus;
};

const serviceTopics: ServiceTopic[] = [
  { slug: "android-app-publishing", title: "Android App Publishing", excerpt: "Prepare a source-backed Droidfield listing for an Android app.", focus: "A publishing request starts with an official release page, identifiable developer, and enough product information to explain the app to readers.", benefits: ["Explain the app’s purpose in plain language", "Document requirements and official distribution channels", "Keep links together as releases change"], steps: ["Share the package ID and official listing.", "Provide publisher contact and release sources.", "Review the listing details before publication."], question: "Can you host my APK?", answer: "Hosted builds require verified rights, documented release information, and a clean upload scan. An official source link can be reviewed separately.", status: "DRAFT" },
  { slug: "android-game-publishing", title: "Android Game Publishing", excerpt: "Prepare an Android game listing that explains how it plays and where players can get it.", focus: "A game listing helps people understand its genre, play style, platform requirements, and publisher’s distribution options.", benefits: ["Set expectations about gameplay", "Show authorized art where available", "Link readers to publisher-approved sources"], steps: ["Send the official game page and studio details.", "Provide release notes, supported devices, and permission for media.", "Review how the game and its availability are described."], question: "What gameplay details should I send?", answer: "Describe the core play loop and identify any online requirement, controls, or access information the publisher documents.", status: "DRAFT" },
  { slug: "app-review-services", title: "App Review Services", excerpt: "Share the Android workflows you want evaluated and the context needed to review them.", focus: "A useful evaluation considers how quickly someone can understand the app, accomplish a common task, and recover when something goes wrong.", benefits: ["Focus on defined user workflows", "Record the version and device context", "Identify reproducible points of friction"], steps: ["Describe the audience and main workflows.", "Provide access to a legitimate test release.", "Agree on the evaluation scope and evidence format."], question: "Are favorable reviews guaranteed?", answer: "Editorial assessment reflects the evidence available about the version and workflows being evaluated.", status: "DRAFT" },
  { slug: "app-promotion", title: "App Promotion", excerpt: "Discuss a publisher announcement or visible, labeled placement for an Android release.", focus: "A promotion enquiry should identify the audience, the release, and the official destination. Any paid placement would be identified to readers.", benefits: ["Explain the release in relevant editorial context", "Use approved material and destination links", "Label sponsored placements clearly"], steps: ["Send the campaign goal, dates, and official destination.", "Provide rights-cleared material.", "Review placement and disclosure requirements."], question: "Can promotion guarantee installs?", answer: "Installs depend on factors such as audience, product, store conditions, and campaign context. A placement does not guarantee a result.", status: "DRAFT" },
  { slug: "app-update-requests", title: "App Update Requests", excerpt: "Submit reliable evidence for a version, compatibility, or source change.", focus: "Reliable release information helps readers choose the right version and verify where it came from.", benefits: ["Replace obsolete source links", "Explain meaningful release changes", "Correct outdated compatibility details"], steps: ["Share the existing Droidfield listing.", "Link to the changed official source or release notes.", "Tell us which fields need correction."], question: "Should I send the new APK?", answer: "An official release link is enough for most editorial updates. Contact the team before sending a file intended for Droidfield hosting.", status: "DRAFT" },
  { slug: "developer-support", title: "Developer Support", excerpt: "Discuss listing information, editorial corrections, or how to document distribution permissions.", focus: "A support enquiry can cover clear attribution, release metadata, authorized assets, and updates to an existing listing.", benefits: ["Identify the information a listing needs", "Resolve source and attribution questions", "Route changes through a single enquiry"], steps: ["Identify the developer and app.", "Describe the issue and link to supporting material.", "Discuss what is needed for the next review."], question: "Can support diagnose bugs in a third-party app?", answer: "Contact the app’s developer for help with app behavior. Droidfield can review a listing, broken source, or hosted file issue.", status: "DRAFT" },
  { slug: "advertising-services", title: "Advertising Services", excerpt: "Enquire about clearly labeled Android catalog placements.", focus: "An advertising enquiry starts with the proposed material, landing page, and a description of what you want readers to find.", benefits: ["Discuss suitable placements and formats", "Review the destination and material before use", "Keep ads visibly distinct from catalog actions"], steps: ["Describe the campaign and destination.", "Share a representative creative and dates.", "Review suitability, disclosures, and availability."], question: "Can an ad look like a download button?", answer: "Advertising placements must be clearly labeled. Download actions are reserved for the app or version they describe.", status: "DRAFT" },
  { slug: "app-discovery", title: "Android App Discovery", excerpt: "Find Android apps and games through a catalog organized by purpose, genre, and official sources.", focus: "Use Droidfield to compare Android software before you install it. Start with a category when you have a task in mind, or search by title or developer if you know part of the name.", benefits: ["Find an official source alongside editorial context", "Compare compatibility and release information when available", "Suggest a missing entry or report an outdated detail"], steps: ["Search the catalog or browse a category.", "Read the listing and check its developer and requirements.", "Follow the source link or report a detail that needs updating."], question: "How do I suggest something the catalog is missing?", answer: "Use the request form with the app name and an official link. A short explanation of what makes it worth covering helps us evaluate the request.", status: "PUBLISHED" },
];

export const services: EditorialEntry[] = serviceTopics.map((topic) => ({
  slug: topic.slug,
  title: topic.title,
  excerpt: topic.excerpt,
  status: topic.status,
  content: `<p>${topic.focus}</p><h2>What this covers</h2><ul>${topic.benefits.map((benefit) => `<li>${benefit}</li>`).join("")}</ul>
<h2>How to get started</h2><ol>${topic.steps.map((step) => `<li>${step}</li>`).join("")}</ol>
<h2>Send an enquiry</h2><p>Use the form below or visit the <a href="/contact-us">contact page</a> for a broader enquiry. Developers can also read the <a href="/developers">listing and distribution guidance</a>.</p>`,
  faqs: [{ question: topic.question, answer: topic.answer }],
}));

export const articles = [
  {
    slug: "how-to-find-an-official-android-app-source",
    title: "How to find an official Android app source",
    excerpt: "Check the developer, store link, and release information before installing a new Android app.",
    content: `<p>Start with the developer's website. Follow the Android link it provides, then compare the developer and app name with the listing you found. This reduces the chance of installing an unrelated app with a similar name.</p>
<h2>Check the source and the app identity</h2><p>Look for a publisher name and official support page that agree across the store and developer site. If you know the Android package ID, compare it with the developer’s documented ID. A familiar icon or name can appear on several unrelated listings.</p>
<h2>Check what changes between releases</h2><p>Read the publisher’s latest release notes for compatibility, feature changes, or migration instructions. If a publisher offers several kinds of downloads, follow the instructions for your device and install method.</p>
<h2>When to pause</h2><p>If a page has no identifiable publisher or asks you to ignore a device warning, look for another source. Droidfield listings link to official sources when available. You can <a href="/report-issue">report a broken or misleading link</a>.</p>`,
  },
  {
    slug: "android-compatibility-before-installing",
    title: "What Android compatibility means before you install",
    excerpt: "Learn to read an Android requirement, recognize device-specific restrictions, and check a new version.",
    content: `<p>Check the version of Android shown in your device settings before trusting a general compatibility label. When a publisher lists a minimum Android release, compare it with what your device runs today.</p>
<h2>Look for device-specific notes</h2><p>A minimum Android version is one requirement. The publisher may also limit support by processor, screen, region, or hardware feature. A store listing on your device can help confirm availability.</p>
<h2>Read the update notes</h2><p>A later app release can raise the minimum Android version. Before replacing an installation you rely on, check the developer’s release notes and backup instructions. An older version may lack security fixes.</p>
<h2>Ask about a mismatch</h2><p>Report the app name, listed requirement, and the source you checked if our listing is out of date. You can leave out Device IDs and account information.</p>`,
  },
  {
    slug: "prepare-android-apps-for-offline-use",
    title: "Prepare your Android apps for a day offline",
    excerpt: "A short checklist for maps, audio, reading, and other files you need before you disconnect.",
    content: `<p>Download the maps, episodes, and documents you plan to use before you leave a reliable connection. Open each app in airplane mode to check whether the content actually works without a network.</p>
<h2>Make room for the things you need</h2><p>Check free storage and start with the regions, playlists, or reference files you will use. Some apps split downloads by region or quality, which can make it easier to plan storage.</p>
<h2>Check what still needs a connection</h2><p>Search, live traffic, account sign-in, and sync may behave differently offline. Prepare a simple fallback, such as a saved address or local document, if one of those features matters to your trip.</p>
<h2>Browse by what you want to do</h2><p>Start with <a href="/category/navigation">maps and travel</a> for navigation or <a href="/category/media">audio and video</a> for listening tools.</p>`,
  },
];

type SectionSeed = {
  type: SectionType;
  title: string;
  description: string;
  settings?: Prisma.InputJsonObject;
  enabled?: boolean;
  limit?: number;
};

export const homepageSections: SectionSeed[] = [
  {
    type: "HERO",
    title: "Android,\nworth exploring.",
    description: "Find Android apps and games with clear developer information, useful details, and links to official sources.",
    settings: { eyebrow: "The Android discovery guide", primaryLabel: "Explore apps", primaryHref: "/apps", secondaryLabel: "Browse games", secondaryHref: "/games", imageUrl: "/images/droidfield-hero.webp" },
  },
  { type: "FEATURED", title: "Featured this week", description: "Apps and games selected by the Droidfield editorial team.", limit: 6 },
  { type: "CATEGORIES", title: "Browse categories", description: "Start with what you want to do.", limit: 8 },
  { type: "TRENDING_APPS", title: "Trending apps", description: "Android apps seeing activity in the catalog.", limit: 6 },
  { type: "TRENDING_GAMES", title: "Trending games", description: "Android games readers are exploring.", limit: 6 },
  { type: "EDITORS_CHOICE", title: "Editor’s choice", description: "A short list of titles worth a closer look.", limit: 6 },
  { type: "LATEST_APPS", title: "Latest apps", description: "New arrivals in the Android app catalog.", limit: 6 },
  { type: "LATEST_GAMES", title: "Latest games", description: "New arrivals in the Android game catalog.", limit: 6 },
  { type: "UPDATED_APPS", title: "Recently updated apps", description: "App listings with a documented release update.", limit: 6 },
  { type: "UPDATED_GAMES", title: "Recently updated games", description: "Game listings with a documented release update.", limit: 6 },
  { type: "UPCOMING", title: "Upcoming releases", description: "Announcements supported by an official source.", limit: 6 },
  { type: "RECOMMENDED", title: "Recommended apps and games", description: "Start here if you are looking for something different.", limit: 6 },
  { type: "BLOG", title: "From the journal", description: "Practical advice for finding and using Android software.", limit: 3 },
  { type: "SERVICES", title: "For Android readers and developers", description: "Find apps or contact us about an official listing.", limit: 4 },
  { type: "NEWSLETTER", title: "Droidfield in your inbox", description: "Sign up for editorial updates about Android apps, games, and guides." },
  { type: "ADVERTISEMENT", title: "Sponsored placement", description: "", enabled: false },
];

type SeedMenuItem = { title: string; url: string; children?: SeedMenuItem[] };
export const menus: { key: string; title: string; items: SeedMenuItem[] }[] = [
  {
    key: "header",
    title: "Main navigation",
    items: [
      { title: "Discover", url: "/" },
      { title: "Apps", url: "/apps", children: [
        { title: "Popular apps", url: "/popular-apps" }, { title: "Productivity", url: "/category/productivity" },
        { title: "Audio & Video", url: "/category/media" }, { title: "Maps & Travel", url: "/category/navigation" },
      ] },
      { title: "Games", url: "/games", children: [
        { title: "Popular games", url: "/popular-games" }, { title: "Strategy", url: "/category/strategy" },
        { title: "Role-playing", url: "/category/role-playing" }, { title: "Puzzle", url: "/category/puzzle" },
      ] },
      { title: "Categories", url: "/categories", children: [{ title: "Latest updates", url: "/latest-updates" }, { title: "Trending", url: "/trending" }, { title: "Upcoming", url: "/upcoming" }] },
      { title: "Blog", url: "/blog" },
      { title: "Services", url: "/services" },
    ],
  },
  {
    key: "footer",
    title: "Footer navigation",
    items: [
      { title: "Discover", url: "/categories", children: [
        { title: "All apps", url: "/apps" }, { title: "All games", url: "/games" }, { title: "Categories", url: "/categories" },
        { title: "Latest updates", url: "/latest-updates" }, { title: "Upcoming releases", url: "/upcoming" },
      ] },
      { title: "Droidfield", url: "/about-us", children: [
        { title: "About us", url: "/about-us" }, { title: "Journal", url: "/blog" }, { title: "Developer information", url: "/developers" },
        { title: "Services", url: "/services" },
      ] },
      { title: "Support", url: "/contact-us", children: [{ title: "Contact us", url: "/contact-us" }, { title: "FAQs", url: "/faqs" }, { title: "Request an app", url: "/request-app" }, { title: "Report an issue", url: "/report-issue" }] },
      { title: "Privacy and terms", url: "/privacy-policy", children: [
        { title: "Privacy policy", url: "/privacy-policy" }, { title: "Terms and conditions", url: "/terms-and-conditions" },
        { title: "Copyright requests", url: "/dmca" }, { title: "Disclaimer", url: "/disclaimer" },
      ] },
    ],
  },
];
