// Imports the nine articles hardcoded in the public site's src/lib/journal.ts
// (transcribed into journal-seed.json) into journal_posts, so the site can
// switch to reading the database without losing anything.
//
// Usage: npm run db:import-journal
//
// Safe to re-run: an article whose slug already exists is left untouched,
// so bodies, covers and edits made in the dashboard are never overwritten.
// Imported as published (they are live on the site today) with empty
// bodies; the site shows its "being written" note until a body is added.

import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Loaded before the dynamic prisma import so DATABASE_URL exists by the
// time src/lib/prisma.ts reads it (see migrate-experiences.ts).
config({ path: join(__dirname, "..", ".env.local") });

type SeedArticle = {
  slug: string;
  category: string;
  label: string;
  title: string;
  excerpt: string;
  author: string;
  readMinutes: number;
  publishedAt: string;
  featured?: boolean;
};

async function main() {
  const { prisma } = await import("../src/lib/prisma");
  const { parseJournalPayload, journalRowData } = await import("../src/lib/journal-payload");

  const source: SeedArticle[] = JSON.parse(readFileSync(join(__dirname, "journal-seed.json"), "utf8"));
  const alreadyFeatured = await prisma.journalPost.count({ where: { featured: true } });

  let created = 0;
  for (const item of source) {
    const existing = await prisma.journalPost.findUnique({ where: { slug: item.slug }, select: { id: true } });
    if (existing) {
      console.log(`skip   ${item.slug} (already exists)`);
      continue;
    }

    const parsed = parseJournalPayload({
      ...item,
      body: "",
      tags: [],
      notes: "Imported from the public site's hardcoded list. Body still to be written.",
      published: true,
      // Never steal the featured slot from an article featured in the dashboard.
      featured: Boolean(item.featured) && alreadyFeatured === 0,
      coverImageUrl: null,
      coverImagePublicId: null,
    });
    if (!parsed.ok) throw new Error(`${item.slug}: ${parsed.error}`);

    await prisma.journalPost.create({ data: journalRowData(parsed.value) });
    created++;
    console.log(`create ${item.slug}`);
  }

  console.log(`\nDone: ${created} created, ${source.length - created} skipped.`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
