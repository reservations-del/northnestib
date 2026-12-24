"use client";

import { ArrowDown, ArrowRight, ArrowUp, ArrowsCounterClockwise, MagicWand, Plus, Trash } from "@phosphor-icons/react";
import { emptyLeg, LEG_MODE_LABELS, LEG_MODES, type JourneyLeg, type LegMode } from "@/lib/journey-legs";

const cell =
  "w-full rounded-md border border-neutral-300 px-2.5 py-1.5 text-sm outline-none transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20";

const iconButton =
  "flex h-7 w-7 items-center justify-center rounded-md text-ink-soft transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

const textButton =
  "inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-xs font-semibold text-ink-soft transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50";

// Every route leg of one day, in order. Each new leg starts where the
// previous one ended, so a chain like A → B → E → A is quick to type.
export function LegsEditor({
  dayNumber,
  legs,
  onChange,
  placesListId,
  onSuggestFromTitle,
  onUseAsTitle,
}: {
  dayNumber: number;
  legs: JourneyLeg[];
  onChange: (legs: JourneyLeg[]) => void;
  placesListId: string;
  onSuggestFromTitle?: () => void;
  onUseAsTitle?: () => void;
}) {
  const setLeg = (i: number, patch: Partial<JourneyLeg>) =>
    onChange(legs.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const move = (i: number, delta: -1 | 1) => {
    const next = [...legs];
    const [leg] = next.splice(i, 1);
    next.splice(i + delta, 0, leg);
    onChange(next);
  };

  const last = legs[legs.length - 1];
  const first = legs[0];
  const canReturn = Boolean(first?.from.trim() && last?.to.trim() && last.to.trim() !== first.from.trim());

  return (
    <fieldset>
      <legend className="mb-1 block text-sm font-medium text-neutral-700">Route legs</legend>
      <p className="mb-2 text-xs text-ink-soft">
        Every hop in the day, in order: one leg for a straight transfer, several for stops, detours or a return. Leave
        empty for a day spent in one place.
      </p>

      {legs.length > 0 && (
        <ol className="space-y-2">
          {legs.map((leg, i) => (
            <li key={i} className="rounded-lg border border-line bg-neutral-50/60 p-2.5">
              <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                <span className="w-5 flex-none text-center text-xs font-bold text-ink-soft">{i + 1}</span>
                <input
                  aria-label={`Day ${dayNumber} leg ${i + 1}: from`}
                  placeholder="From"
                  list={placesListId}
                  value={leg.from}
                  onChange={(e) => setLeg(i, { from: e.target.value })}
                  className={`${cell} min-w-0 flex-1`}
                />
                <ArrowRight size={14} weight="bold" className="flex-none text-ink-soft" aria-hidden="true" />
                <input
                  aria-label={`Day ${dayNumber} leg ${i + 1}: to`}
                  placeholder="To"
                  list={placesListId}
                  value={leg.to}
                  onChange={(e) => setLeg(i, { to: e.target.value })}
                  className={`${cell} min-w-0 flex-1`}
                />
                <div className="flex flex-none basis-full items-center justify-end sm:basis-auto">
                  <button type="button" className={iconButton} onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move leg ${i + 1} up`} title="Move up">
                    <ArrowUp size={14} weight="bold" aria-hidden="true" />
                  </button>
                  <button type="button" className={iconButton} onClick={() => move(i, 1)} disabled={i === legs.length - 1} aria-label={`Move leg ${i + 1} down`} title="Move down">
                    <ArrowDown size={14} weight="bold" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={`${iconButton} hover:bg-red-50 hover:text-red-600`}
                    onClick={() => onChange(legs.filter((_, j) => j !== i))}
                    aria-label={`Remove leg ${i + 1}`}
                    title="Remove leg"
                  >
                    <Trash size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-[7.5rem_1fr_1fr] sm:pl-7">
                <select
                  aria-label={`Day ${dayNumber} leg ${i + 1}: mode`}
                  value={leg.mode}
                  onChange={(e) => setLeg(i, { mode: e.target.value as LegMode })}
                  className={cell}
                >
                  {LEG_MODES.map((m) => (
                    <option key={m} value={m}>
                      {LEG_MODE_LABELS[m]}
                    </option>
                  ))}
                </select>
                <input
                  aria-label={`Day ${dayNumber} leg ${i + 1}: distance`}
                  placeholder="Distance, e.g. 263 kms"
                  value={leg.distance}
                  onChange={(e) => setLeg(i, { distance: e.target.value })}
                  className={cell}
                />
                <input
                  aria-label={`Day ${dayNumber} leg ${i + 1}: time`}
                  placeholder="Time, e.g. approx. 5-6 hours"
                  value={leg.duration}
                  onChange={(e) => setLeg(i, { duration: e.target.value })}
                  className={cell}
                />
                <input
                  aria-label={`Day ${dayNumber} leg ${i + 1}: note`}
                  placeholder="Note (optional), e.g. via Sela Pass, 13,700 ft"
                  value={leg.note}
                  onChange={(e) => setLeg(i, { note: e.target.value })}
                  className={`${cell} sm:col-span-3`}
                />
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={textButton} onClick={() => onChange([...legs, emptyLeg(last?.to ?? "")])}>
          <Plus size={13} weight="bold" aria-hidden="true" />
          {legs.length ? "Add next leg" : "Add a leg"}
        </button>
        {canReturn && (
          <button
            type="button"
            className={textButton}
            onClick={() => onChange([...legs, { ...emptyLeg(last.to), to: first.from, mode: last.mode }])}
          >
            <ArrowsCounterClockwise size={13} weight="bold" aria-hidden="true" />
            Return to {first.from}
          </button>
        )}
        {onSuggestFromTitle && legs.length === 0 && (
          <button type="button" className={textButton} onClick={onSuggestFromTitle}>
            <MagicWand size={13} weight="bold" aria-hidden="true" />
            Fill from day title
          </button>
        )}
        {onUseAsTitle && legs.length > 0 && (
          <button type="button" className={textButton} onClick={onUseAsTitle}>
            <MagicWand size={13} weight="bold" aria-hidden="true" />
            Use legs as day title
          </button>
        )}
      </div>
    </fieldset>
  );
}
