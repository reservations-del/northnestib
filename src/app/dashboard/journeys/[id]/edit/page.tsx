import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "@phosphor-icons/react/ssr";
import { requirePageUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { toJourneyPayload } from "@/lib/journey-payload";
import { AppHeader } from "@/components/AppHeader";
import { JourneyForm } from "@/components/journeys/JourneyForm";

export const dynamic = "force-dynamic";

export default async function EditJourneyPage({ params }: { params: Promise<{ id: string }> }) {
  // Authorize before touching data — proxy.ts is only the optimistic gate.
  const user = await requirePageUser();
  const { id } = await params;
  const journey = await prisma.journey.findUnique({ where: { id }, include: { itinerary: true } });
  if (!journey) notFound();

  return (
    <>
      <AppHeader title="Edit journey" section="journeys" userLabel={user.email ?? user.name} />
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <Link
          href="/dashboard/journeys"
          className="mb-4 flex w-fit items-center gap-1 rounded-md px-1 py-0.5 text-sm text-ink-soft transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <ArrowLeft size={14} weight="bold" aria-hidden="true" />
          Back to journeys
        </Link>
        <div className="rounded-xl border border-line bg-white p-4 sm:p-8">
          <JourneyForm journeyId={journey.id} initialValue={toJourneyPayload(journey)} />
        </div>
      </main>
    </>
  );
}
