// Fills in route legs (journey_days.legs) for journeys imported before legs
// existed, from scripts/journeys-autumn-winter-2026-27.json.
//
// Usage: npm run db:backfill-legs            (dry run: prints what it would do)
//        npm run db:backfill-legs -- --apply
//
// Only touches a day when it has no legs yet AND its title still matches the
// source file, so anything edited in the dashboard since the import is left
// alone. Unlike db:import-journeys it never rewrites any other field.

import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { JourneyLeg } from "../src/lib/journey-legs";

config({ path: join(__dirname, "..", ".env.local") });

type SourceJourney = { slug: string; itinerary: { title: string; legs?: JourneyLeg[] }[] };

async function main() {
  const apply = process.argv.includes("--apply");
  const { prisma } = await import("../src/lib/prisma");
  const { readLegs } = await import("../src/lib/journey-legs");

  const source: SourceJourney[] = JSON.parse(
    readFileSync(join(__dirname, "journeys-autumn-winter-2026-27.json"), "utf8"),
  );

  let changed = 0;
  for (const item of source) {
    const journey = await prisma.journey.findUnique({
      where: { slug: item.slug },
      select: { title: true, itinerary: { select: { id: true, dayNumber: true, title: true, legs: true } } },
    });
    if (!journey) {
      console.log(`skip ${item.slug}: not in the database`);
      continue;
    }
    for (const day of journey.itinerary) {
      const src = item.itinerary[day.dayNumber - 1];
      const legs = src?.legs ?? [];
      if (!src || legs.length === 0) continue;
      if (readLegs(day.legs).length > 0) continue;
      if (src.title !== day.title) {
        console.log(`skip ${journey.title} day ${day.dayNumber}: title was edited in the dashboard`);
        continue;
      }
      console.log(`${apply ? "set " : "would set"} ${journey.title} day ${day.dayNumber}: ${legs.map((l) => `${l.from} → ${l.to}`).join(", ")}`);
      if (apply) await prisma.journeyDay.update({ where: { id: day.id }, data: { legs } });
      changed++;
    }
  }

  console.log(`\n${changed} day(s) ${apply ? "updated" : "would be updated — re-run with --apply to write"}.`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
