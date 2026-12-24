"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDown, ArrowUp } from "@phosphor-icons/react";
import { JourneyCard, type JourneyCardData } from "@/components/journeys/JourneyCard";

const iconButton =
  "flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft transition-all hover:bg-brand-50 hover:text-brand-700 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent";

// The journeys list in display order (the order the public site uses).
// Moving a journey saves the whole order straight away; on failure the list
// snaps back and the error is shown.
export function JourneyOrderList({ journeys: initial }: { journeys: JourneyCardData[] }) {
  const router = useRouter();
  const [journeys, setJourneys] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function move(index: number, delta: -1 | 1) {
    const before = journeys;
    const next = [...journeys];
    const [journey] = next.splice(index, 1);
    next.splice(index + delta, 0, journey);
    setJourneys(next);
    setSaving(true);
    setError(null);
    const res = await fetch("/api/journeys/order", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: next.map((j) => j.id) }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setJourneys(before);
      setError(data.error ?? "Couldn't save the new order. Please try again.");
      return;
    }
    router.refresh();
  }

  return (
    <>
      {error && (
        <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <ul className="space-y-3" aria-busy={saving}>
        {journeys.map((journey, i) => (
          <li key={journey.id}>
            <JourneyCard
              journey={journey}
              orderControls={
                <>
                  <button
                    type="button"
                    className={iconButton}
                    onClick={() => move(i, -1)}
                    disabled={saving || i === 0}
                    aria-label={`Move ${journey.title} up`}
                    title="Move up"
                  >
                    <ArrowUp size={18} weight="regular" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    onClick={() => move(i, 1)}
                    disabled={saving || i === journeys.length - 1}
                    aria-label={`Move ${journey.title} down`}
                    title="Move down"
                  >
                    <ArrowDown size={18} weight="regular" aria-hidden="true" />
                  </button>
                </>
              }
            />
          </li>
        ))}
      </ul>
    </>
  );
}
