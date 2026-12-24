import Link from "next/link";
import { DownloadSimple, Path, Plus } from "@phosphor-icons/react/ssr";
import { requirePageUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { AppHeader } from "@/components/AppHeader";
import { JourneyOrderList } from "@/components/journeys/JourneyOrderList";

export const dynamic = "force-dynamic";

export default async function JourneysPage() {
  // Authorize before touching data — proxy.ts is only the optimistic gate.
  const user = await requirePageUser();

  const rows = await prisma.journey.findMany({
    // Display order — the same order the public site lists them in.
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      route: true,
      states: true,
      days: true,
      nights: true,
      season: true,
      published: true,
      featured: true,
      coverImageUrl: true,
      updatedAt: true,
      itinerary: { select: { imageUrl: true } },
    },
  });

  const journeys = rows.map(({ itinerary, updatedAt, ...row }) => ({
    ...row,
    dayImages: itinerary.filter((d) => d.imageUrl).length,
    updatedAt: updatedAt.toISOString(),
  }));

  return (
    <>
      <AppHeader title="Journeys" section="journeys" userLabel={user.email ?? user.name} />
      <main className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-soft">
            <span className="font-semibold text-ink">{journeys.length}</span> multi-day{" "}
            {journeys.length === 1 ? "itinerary" : "itineraries"}, in the order the website shows them
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {journeys.length > 0 && (
              // Plain <a>: a file download, not a client-side navigation.
              <a
                href="/api/journeys/export"
                download
                className="flex h-11 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink transition-all hover:bg-canvas active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1"
              >
                <DownloadSimple size={16} weight="bold" aria-hidden="true" />
                Export CSV
              </a>
            )}
            <Link
              href="/dashboard/journeys/new"
              className="flex h-11 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white transition-all hover:bg-brand-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1"
            >
              <Plus size={16} weight="bold" aria-hidden="true" />
              Add journey
            </Link>
          </div>
        </div>

        {journeys.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-14 text-center">
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <Path size={20} weight="bold" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold text-ink">No journeys yet</p>
            <p className="mt-1 max-w-sm text-sm text-ink-soft">
              Build one day by day, or run the itinerary import (npm run db:import-journeys).
            </p>
          </div>
        ) : (
          <JourneyOrderList key={journeys.map((j) => j.id).join()} journeys={journeys} />
        )}
      </main>
    </>
  );
}
