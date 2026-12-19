import { PrismaClient, type Prisma, type RoleKey } from "@prisma/client";

import { emailSchema, hashPassword, passwordSchema } from "../src/lib/password";
import { permissionTitles, type PermissionKey } from "../src/lib/permissions";
import { articles, categories, homepageSections, menus, pages, services } from "./seed-content";
import { demoListings } from "./seed-demo";

const db = new PrismaClient();
const editorPermissions: PermissionKey[] = ["catalog:edit", "catalog:publish", "seo:manage", "moderation:manage", "analytics:view"];
const roles: { key: RoleKey; title: string; permissions: PermissionKey[] }[] = [
  { key: "ADMINISTRATOR", title: "Administrator", permissions: Object.keys(permissionTitles) as PermissionKey[] },
  { key: "EDITOR", title: "Editor", permissions: editorPermissions },
  { key: "CONTRIBUTOR", title: "Contributor", permissions: ["catalog:edit"] },
];

class SeedConfigurationError extends Error {}

async function seedRoles(tx: Prisma.TransactionClient) {
  for (const [key, title] of Object.entries(permissionTitles)) {
    await tx.permission.upsert({ where: { key }, create: { key, title }, update: { title } });
  }
  for (const { key, title, permissions } of roles) {
    const connect = permissions.map((permission) => ({ key: permission }));
    await tx.role.upsert({
      where: { key },
      create: { key, title, permissions: { connect } },
      update: { title, permissions: { set: connect } },
    });
  }
}

async function seedAdministrator(tx: Prisma.TransactionClient, email: string, password: string) {
  const previous = await tx.user.findUnique({ where: { email }, select: { id: true, active: true, role: { select: { key: true } } } });
  if (previous) {
    if (!previous.active || previous.role.key !== "ADMINISTRATOR") {
      throw new SeedConfigurationError("The bootstrap email belongs to an inactive or non-administrator account.");
    }
    return;
  }

  const passwordHash = await hashPassword(password);
  const user = await tx.user.create({
    data: {
      email,
      name: process.env.ADMIN_NAME?.trim() || "Droidfield administrator",
      passwordHash,
      role: { connect: { key: "ADMINISTRATOR" } },
    },
    select: { id: true },
  });
  await tx.auditLog.create({ data: { actorId: user.id, action: "bootstrap_admin", entity: "User", entityId: user.id } });
}

async function seedPublication(tx: Prisma.TransactionClient) {
  const now = new Date();
  const settings: Record<string, Prisma.InputJsonValue> = {
    siteName: "Droidfield",
    siteTagline: "An independent guide to Android.",
    siteDescription: "Discover Android apps and games with clear developer details, compatibility information, and official sources.",
    logoUrl: "",
    accentColor: "#c9f36c",
    contactEmail: process.env.CONTACT_EMAIL?.trim() || "",
    ga4MeasurementId: "",
    gtmContainerId: "",
    searchConsoleVerification: "",
    analyticsConsent: true,
    firstPartyAnalytics: false,
    adsEnabled: false,
    seo: {
      aiCrawlerRules: [],
      llmsEnabled: false,
      description: "Droidfield is an independent editorial catalog of Android apps and games.",
    },
  };

  for (const [key, value] of Object.entries(settings)) {
    await tx.siteSetting.upsert({ where: { key }, update: {}, create: { key, value } });
  }

  for (const [position, section] of homepageSections.entries()) {
    await tx.homepageSection.upsert({ where: { type: section.type }, update: {}, create: { ...section, position: (position + 1) * 10 } });
  }

  for (const entry of categories) {
    await tx.category.upsert({
      where: { slug: entry.slug }, update: {},
      create: { ...entry, seo: { create: { title: `${entry.name} for Android`, description: entry.description } } },
    });
  }

  for (const entry of pages) {
    const status = entry.status ?? "PUBLISHED";
    await tx.page.upsert({
      where: { slug: entry.slug }, update: {},
      create: {
        ...entry, status, publishedAt: status === "PUBLISHED" ? now : null,
        seo: { create: { title: entry.title, description: entry.excerpt } },
      },
    });
  }

  for (const entry of services) {
    await tx.service.upsert({
      where: { slug: entry.slug }, update: {},
      create: {
        ...entry, publishedAt: entry.status === "PUBLISHED" ? now : null,
        seo: { create: { title: entry.title, description: entry.excerpt } },
      },
    });
  }

  for (const entry of articles) {
    await tx.post.upsert({
      where: { slug: entry.slug }, update: {},
      create: {
        ...entry, byline: "Droidfield editorial team", status: "PUBLISHED", publishedAt: now,
        seo: { create: { title: entry.title, description: entry.excerpt } },
      },
    });
  }

  for (const menu of menus) {
    if (await tx.navigationMenu.findUnique({ where: { key: menu.key }, select: { id: true } })) continue;
    const { id: menuId } = await tx.navigationMenu.create({ data: { key: menu.key, title: menu.title } });
    for (const [position, item] of menu.items.entries()) {
      const { id: parentId } = await tx.navigationItem.create({
        data: { menuId, title: item.title, url: item.url, position },
      });
      if (item.children?.length) {
        await tx.navigationItem.createMany({
          data: item.children.map((child, childPosition) => ({
            title: child.title, url: child.url, menuId, parentId, position: childPosition,
          })),
        });
      }
    }
  }
}

async function seedDevelopmentCatalog(tx: Prisma.TransactionClient) {
  for (const [index, entry] of demoListings.entries()) {
    const knownCategory = await tx.category.findUniqueOrThrow({ where: { slug: entry.category }, select: { id: true } });
    await tx.post.upsert({
      where: { slug: entry.slug },
      update: {},
      create: {
        slug: entry.slug,
        title: entry.title,
        excerpt: entry.excerpt,
        content: entry.content,
        byline: "Droidfield editorial team",
        status: "PUBLISHED",
        publishedAt: new Date(),
        seo: { create: { title: entry.title, description: entry.excerpt, robots: "noindex,follow" } },
        app: {
          create: {
            type: entry.type,
            name: entry.title,
            packageName: entry.packageName,
            developer: entry.developer,
            categoryId: knownCategory.id,
            officialUrl: entry.officialUrl,
            sourceUrl: entry.sourceUrl,
            features: entry.features,
            releaseUpdatedAt: entry.releaseUpdatedAt,
            installation: "Open the official source and follow the publisher’s installation instructions for your device.",
            featured: index < 4,
            editorsChoice: index % 2 === 0,
            recommended: true,
            versions: entry.versions ? { create: entry.versions } : undefined,
          },
        },
      },
    });
  }
}

async function main() {
  const demo = process.argv.includes("--demo");
  if (demo && process.env.NODE_ENV === "production") throw new SeedConfigurationError("Development fixtures require a non-production environment.");
  const email = process.env.ADMIN_EMAIL?.trim();
  const password = process.env.ADMIN_PASSWORD;
  if (Boolean(email) !== Boolean(password)) throw new SeedConfigurationError("Set ADMIN_EMAIL and ADMIN_PASSWORD together.");

  // Check the input before database writes, without printing credentials in error output.
  const credentials = email && password ? {
    email: emailSchema.safeParse(email),
    password: passwordSchema.safeParse(password),
  } : null;
  if (credentials && (!credentials.email.success || !credentials.password.success)) {
    throw new SeedConfigurationError("Set a valid administrator email and a password with at least 12 characters and at most 72 UTF-8 bytes.");
  }

  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(879116208)`;
    await seedRoles(tx);
    if (credentials?.email.success && credentials.password.success) {
      await seedAdministrator(tx, credentials.email.data, credentials.password.data);
    }
    await seedPublication(tx);
    if (demo) await seedDevelopmentCatalog(tx);
  }, { timeout: 30_000 });
  console.log(demo ? "Publication and development catalog seeded." : "Publication defaults seeded.");
}

main().catch((error: unknown) => {
  console.error(error instanceof SeedConfigurationError ? error.message : "Seeding failed. Check PostgreSQL connectivity and migrations.");
  process.exitCode = 1;
}).finally(() => db.$disconnect());
