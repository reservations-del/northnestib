// One-time migration: imports the 24 rows exported from the legacy
// Supabase-backed "Travel Data Inserter" tool (see
// /experience-database-architecture.md) into this project's Neon database.
//
// Usage: npm run db:migrate-legacy
//
// Safe to re-run — rows are upserted by their original id, so running this
// twice won't create duplicates.

import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Loaded before the (dynamic, on purpose — see below) prisma import, so
// DATABASE_URL exists by the time src/lib/prisma.ts reads it at module
// load time. A static top-level `import` here would be hoisted above this
// config() call and load prisma.ts too early.
config({ path: join(__dirname, "..", ".env.local") });

type LegacyContact = { name: string; phone: string; note: string };

type LegacyExperience = {
  id: string;
  name: string;
  state: string;
  district: string | null;
  experience_type: string[];
  duration: string;
  difficulty: string;
  age_group: string[];
  ideal_season: string[];
  challenges: string[];
  challenges_note: string;
  transport_option: string[];
  stay_option: string[];
  food_option: string[];
  ideal_for: string[];
  sales_pointers: string;
  operation_pointers: string;
  nearby_experiences: string;
  notes: string;
  tags: string[];
  hotel_contacts: LegacyContact[];
  homestay_contacts: LegacyContact[];
  cab_contacts: LegacyContact[];
  created_at: string;
  updated_at: string;
};

async function main() {
  const { prisma } = await import("../src/lib/prisma");
  const { slugify } = await import("../src/lib/journey-payload");
  const filePath = join(__dirname, "legacy-experiences-export.json");
  const rows: LegacyExperience[] = JSON.parse(readFileSync(filePath, "utf-8"));

  console.log(`Migrating ${rows.length} experiences from ${filePath}...`);

  for (const row of rows) {
    await prisma.experience.upsert({
      where: { id: row.id },
      create: {
        id: row.id,
        name: row.name,
        slug: slugify(row.name),
        state: row.state,
        district: row.district,
        experienceType: row.experience_type,
        duration: row.duration,
        difficulty: row.difficulty,
        ageGroup: row.age_group,
        idealSeason: row.ideal_season,
        challenges: row.challenges,
        challengesNote: row.challenges_note,
        transportOption: row.transport_option,
        stayOption: row.stay_option,
        foodOption: row.food_option,
        idealFor: row.ideal_for,
        salesPointers: row.sales_pointers,
        operationPointers: row.operation_pointers,
        nearbyExperiences: row.nearby_experiences,
        notes: row.notes,
        tags: row.tags,
        hotelContacts: row.hotel_contacts,
        homestayContacts: row.homestay_contacts,
        cabContacts: row.cab_contacts,
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at),
      },
      update: {},
    });
    console.log(`  ✓ ${row.name}`);
  }

  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
