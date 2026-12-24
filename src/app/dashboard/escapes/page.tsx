import Link from "next/link";
import { DownloadSimple, MapPinSimpleArea, Plus } from "@phosphor-icons/react/ssr";
import { requirePageUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { AppHeader } from "@/components/AppHeader";
import { EscapeCard } from "@/components/escapes/EscapeCard";

export const dynamic = "force-dynamic";

export default async function EscapesPage() {
  // Authorize before touching data — proxy.ts is only the optimistic gate.
  const user = await requirePageUser();

  const rows = await prisma.shortEscape.findMany({
    orderBy: [{ state: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      state: true,
      district: true,
      activities: true,
      durationLabel: true,
      priceLabel: true,
      latitude: true,
      longitude: true,
      images: true,
      published: true,
      coverImageUrl: true,
    },
  });

  const escapes = rows.map(({ latitude, longitude, images, ...row }) => ({
    ...row,
    hasPin: latitude != null && longitude != null,
    photoCount: images.length,
  }));

  return (
    <>
      <AppHeader title="Short Escapes" section="escapes" userLabel={user.email ?? user.name} />
      <main className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-soft">
            <span className="font-semibold text-ink">{escapes.length}</span> short{" "}
            {escapes.length === 1 ? "escape" : "escapes"}: single activities pinned to an exact spot
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {escapes.length > 0 && (
              // Plain <a>: a file download, not a client-side navigation.
              <a
                href="/api/escapes/export"
                download
                className="flex h-11 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink transition-all hover:bg-canvas active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1"
              >
                <DownloadSimple size={16} weight="bold" aria-hidden="true" />
                Export CSV
              </a>
            )}
            <Link
              href="/dashboard/escapes/new"
              className="flex h-11 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white transition-all hover:bg-brand-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1"
            >
              <Plus size={16} weight="bold" aria-hidden="true" />
              Add escape
            </Link>
          </div>
        </div>

        {escapes.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-14 text-center">
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <MapPinSimpleArea size={20} weight="bold" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold text-ink">No short escapes yet</p>
            <p className="mt-1 max-w-sm text-sm text-ink-soft">
              Add bite-sized activities like a rafting run or a boat hour. Until there are some, the website fills its
              Short Escapes page from Experiences.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {escapes.map((escape) => (
              <li key={escape.id}>
                <EscapeCard escape={escape} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
