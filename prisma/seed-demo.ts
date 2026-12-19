import type { AppType, Prisma } from "@prisma/client";

type DemoListing = {
  slug: string;
  title: string;
  type: AppType;
  category: string;
  packageName: string;
  developer: string;
  officialUrl: string;
  sourceUrl: string;
  excerpt: string;
  content: string;
  features: string[];
  releaseUpdatedAt?: Date;
  versions?: Prisma.AppVersionCreateWithoutAppInput[];
};

export const demoListings: DemoListing[] = [
  {
    slug: "antennapod", title: "AntennaPod", type: "APP", category: "media", packageName: "de.danoeh.antennapod",
    developer: "AntennaPod Open Source Team", officialUrl: "https://antennapod.org/download/", sourceUrl: "https://github.com/AntennaPod/AntennaPod",
    excerpt: "Follow podcasts, keep an episode queue, and save listens for a trip without a connection.",
    content: "<p>AntennaPod helps you follow podcasts and organize episodes in one place. It is a useful option if you want to assemble a listening queue and download individual episodes before leaving Wi-Fi.</p><h2>Using the player</h2><p>Search for a show or add its feed address. Once subscribed, open an episode to start listening or add it to your queue. The project’s download page lists its official Android stores.</p>",
    features: ["Podcast subscriptions and RSS feeds", "Episode queue", "Offline listening for downloaded episodes"],
  },
  {
    slug: "organic-maps", title: "Organic Maps", type: "APP", category: "navigation", packageName: "app.organicmaps",
    developer: "Organic Maps", officialUrl: "https://organicmaps.app/", sourceUrl: "https://github.com/organicmaps/organicmaps",
    excerpt: "Download offline maps for walking, cycling, or driving where mobile data is unavailable.",
    content: "<p>Organic Maps uses OpenStreetMap data to help you find places and plan routes. Download the regions you need before a trip to use map search and navigation offline.</p><h2>Before heading out</h2><p>Download the whole area you expect to visit and verify that your destination appears. You can save places in advance and see elevation information for supported outdoor routes.</p>",
    features: ["Offline map search and navigation", "Walking, cycling, and driving routes", "Bookmarks and GPS track recording"],
  },
  {
    slug: "ankidroid", title: "AnkiDroid Flashcards", type: "APP", category: "education", packageName: "com.ichi2.anki",
    developer: "AnkiDroid Open Source Team", officialUrl: "https://play.google.com/store/apps/details?id=com.ichi2.anki", sourceUrl: "https://ankidroid.org/",
    excerpt: "Build your own flashcard decks and review them on a spaced repetition schedule.",
    content: "<p>AnkiDroid is an Android client for the Anki flashcard system. Cards return on a review schedule based on how you answer, which makes the app useful for material you want to remember over time.</p><h2>Start with a small deck</h2><p>Make a handful of cards for a topic you know well. Try daily reviews to understand the schedule before importing a large shared deck. The project manual explains how to work with desktop Anki and AnkiWeb.</p>",
    features: ["Spaced repetition for flashcards", "Card creation and deck imports", "Optional AnkiWeb synchronization"],
    releaseUpdatedAt: new Date("2026-10-18T00:00:00Z"),
  },
  {
    slug: "shattered-pixel-dungeon", title: "Shattered Pixel Dungeon", type: "GAME", category: "role-playing", packageName: "com.shatteredpixel.shatteredpixeldungeon",
    developer: "Shattered Pixel", officialUrl: "https://shattered-pixel.itch.io/shattered-pixel-dungeon", sourceUrl: "https://github.com/00-Evan/shattered-pixel-dungeon",
    excerpt: "A turn-based dungeon crawler where new layouts, items, and enemies change each run.",
    content: "<p>Shattered Pixel Dungeon is a turn-based roguelike for Android. Each run asks you to balance exploration with health and supplies while learning how different items interact.</p><h2>What to expect</h2><p>Choose a hero, take time to read item descriptions, and use passageways to control how many enemies can approach at once. The developer’s release log documents changes to the game over time.</p>",
    features: ["Turn-based dungeon exploration", "Randomized dungeon layouts", "Multiple playable heroes"],
    releaseUpdatedAt: new Date("2026-11-25T19:29:00Z"),
    versions: [{ version: "4.0.3", releasedAt: new Date("2026-11-25T19:29:00Z"), changelog: "See the developer’s 4.0.3 release notes on itch.io." }],
  },
  {
    slug: "unciv", title: "Unciv", type: "GAME", category: "strategy", packageName: "com.unciv.app",
    developer: "Yair Morgenstern", officialUrl: "https://play.google.com/store/apps/details?id=com.unciv.app", sourceUrl: "https://yairm210.github.io/Unciv/",
    excerpt: "Build cities, manage research, and plan turns in a community-developed strategy game.",
    content: "<p>Unciv is a turn-based strategy game about guiding a civilization as it expands. You decide how to spend each city’s resources, which technologies to research, and how to handle rivals.</p><h2>Getting started</h2><p>The built-in tutorial covers early decisions such as founding a city and choosing what to build. A small map can make it easier to follow the consequences of your first few turns.</p>",
    features: ["Turn-based civilization strategy", "Research and city management", "Built-in tutorial and multiplayer"],
    releaseUpdatedAt: new Date("2026-11-24T00:00:00Z"),
  },
  {
    slug: "mindustry", title: "Mindustry", type: "GAME", category: "strategy", packageName: "io.anuke.mindustry",
    developer: "Anuken", officialUrl: "https://mindustrygame.github.io/", sourceUrl: "https://github.com/Anuken/Mindustry",
    excerpt: "Design production lines and defend your base in an automation-focused strategy game.",
    content: "<p>Mindustry combines factory layout with tower defense. Move materials between production buildings and supply defenses before waves of enemies reach the base.</p><h2>Learn by building</h2><p>Set up a small line that delivers one material reliably before expanding. As you add buildings, check for the slowest belt or machine and improve that part of the design first.</p>",
    features: ["Factory automation", "Wave-based defense", "Multiplayer servers"],
  },
];
