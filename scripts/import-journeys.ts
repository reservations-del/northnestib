// Imports the four Autumn / Winter 2026-27 itineraries
// (NE_Itineraries_Autumn-Winter_2026-27 v fa.pdf, transcribed into
// journeys-autumn-winter-2026-27.json) into the journeys builder.
//
// Usage: npm run db:import-journeys
//
// Safe to re-run: journeys are upserted by slug and the fields this file
// holds (title, states, route, nights, season, start/end, notes, days) are
// rewritten from it; everything else edited in the dashboard (summary,
// safety, permits, SEO, gallery, images and alt text, published, featured,
// order) is kept. New journeys are imported as drafts (published = false) —
// the source flags a few inclusions to confirm with ops first (see notes).

import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { JourneyLeg } from "../src/lib/journey-legs";

// Loaded before the dynamic prisma import so DATABASE_URL exists by the
// time src/lib/prisma.ts reads it (see migrate-experiences.ts).
config({ path: join(__dirname, "..", ".env.local") });

type SourceJourney = {
  slug: string;
  title: string;
  states: string[];
  route: string;
  nights: number;
  season: string;
  startPoint: string;
  endPoint: string;
  notes: string;
  itinerary: {
    title: string;
    drive: string;
    legs?: JourneyLeg[];
    experiences: string[];
    inclusions: string[];
    exclusions: string[];
  }[];
};

async function main() {
  const { prisma } = await import("../src/lib/prisma");
  const { emptyJourneyPayload, parseJourneyPayload, journeyDaysData, journeyRowData, toJourneyPayload } =
    await import("../src/lib/journey-payload");

  const source: SourceJourney[] = JSON.parse(
    readFileSync(join(__dirname, "journeys-autumn-winter-2026-27.json"), "utf8"),
  );

  for (const item of source) {
    const existing = await prisma.journey.findUnique({
      where: { slug: item.slug },
      include: { itinerary: true },
    });
    const keptImage = (dayNumber: number) => existing?.itinerary.find((d) => d.dayNumber === dayNumber);

    // Run the same validation the API uses, so imported rows can't be
    // anything the dashboard itself would refuse to save.
    // Start from what the dashboard already holds (so summaries, safety,
    // permits, SEO, gallery, images and alt text survive a re-import) and
    // overlay only the fields this file owns.
    const parsed = parseJourneyPayload({
      ...(existing ? toJourneyPayload(existing) : emptyJourneyPayload()),
      ...item,
      itinerary: item.itinerary.map((day, i) => ({
        ...day,
        imageUrl: keptImage(i + 1)?.imageUrl ?? null,
        imagePublicId: keptImage(i + 1)?.imagePublicId ?? null,
        imageAlt: keptImage(i + 1)?.imageAlt ?? "",
      })),
    });
    if (!parsed.ok) throw new Error(`${item.title}: ${parsed.error}`);

    const row = journeyRowData(parsed.value);
    const days = journeyDaysData(parsed.value);

    const journey = await prisma.$transaction(async (tx) => {
      // New journeys go to the end of the display order.
      const last = await tx.journey.aggregate({ _max: { sortOrder: true } });
      const saved = await tx.journey.upsert({
        where: { slug: item.slug },
        create: { ...row, sortOrder: (last._max.sortOrder ?? 0) + 1 },
        update: row,
      });
      await tx.journeyDay.deleteMany({ where: { journeyId: saved.id } });
      await tx.journeyDay.createMany({ data: days.map((d) => ({ ...d, journeyId: saved.id })) });
      return saved;
    });

    console.log(`${existing ? "Updated" : "Created"}: ${journey.title} (${days.length} days)`);
  }

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
