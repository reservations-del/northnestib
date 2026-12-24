"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, CircleNotch, FunnelSimple, MapPin, X } from "@phosphor-icons/react";
import { DIFFICULTIES, DURATIONS, STATES } from "@/lib/experience-options";
import {
  DURATION_MAX_INDEX,
  defaultFilters,
  filtersToSearchParams,
  type ExperienceFilters,
} from "@/lib/experience-filters";
import { DualRangeSlider } from "@/components/filters/DualRangeSlider";

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-line py-5 first:pt-0 last:border-b-0">
      <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
        {title}
      </h3>
      {children}
    </section>
  );
}

export function FilterPanel({
  filters,
  typeOptions,
  onClose,
}: {
  filters: ExperienceFilters;
  typeOptions: string[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<ExperienceFilters>(filters);
  const [isPending, startTransition] = useTransition();
  const [justApplied, setJustApplied] = useState(false);
  const wasPending = useRef(false);

  // Flash "Applied" once a navigation transition finishes.
  useEffect(() => {
    if (isPending) {
      wasPending.current = true;
      return;
    }
    if (!wasPending.current) return;
    wasPending.current = false;
    setJustApplied(true);
    const t = setTimeout(() => setJustApplied(false), 1200);
    return () => clearTimeout(t);
  }, [isPending]);

  function apply() {
    startTransition(() => {
      const params = filtersToSearchParams({ ...draft, q: filters.q });
      router.push(params.size ? `/dashboard?${params}` : "/dashboard");
    });
  }

  function reset() {
    setDraft({ ...defaultFilters, q: filters.q });
    startTransition(() => {
      const params = filtersToSearchParams({ ...defaultFilters, q: filters.q });
      router.push(params.size ? `/dashboard?${params}` : "/dashboard");
    });
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-line px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
            <FunnelSimple size={16} weight="bold" aria-hidden="true" />
          </span>
          <h2 className="text-base font-bold">Filters</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close filters"
          className="flex h-8 w-8 items-center justify-center rounded-md text-ink-soft transition-colors hover:bg-neutral-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <X size={16} weight="bold" aria-hidden="true" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-5 pt-5">
        <Section title="State">
          <div className="grid grid-cols-2 gap-2.5">
            {STATES.map((state) => {
              const selected = draft.states.includes(state);
              return (
                <button
                  key={state}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setDraft({ ...draft, states: toggle(draft.states, state) })}
                  className={`flex min-h-[46px] items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 ${
                    selected
                      ? "border-brand-600 bg-brand-50 text-brand-800 shadow-[inset_0_0_0_1px_var(--color-brand-600)]"
                      : "border-line bg-white text-ink hover:border-brand-300 hover:bg-brand-50/40"
                  }`}
                >
                  <MapPin
                    size={16}
                    weight={selected ? "fill" : "regular"}
                    className={selected ? "text-brand-600" : "text-ink-soft"}
                    aria-hidden="true"
                  />
                  <span className="truncate">{state}</span>
                </button>
              );
            })}
          </div>
        </Section>

        <Section title="Difficulty">
          <div className="flex flex-wrap gap-2">
            {DIFFICULTIES.map((difficulty) => {
              const selected = draft.difficulties.includes(difficulty);
              return (
                <button
                  key={difficulty}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    setDraft({ ...draft, difficulties: toggle(draft.difficulties, difficulty) })
                  }
                  className={`min-h-[34px] rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 ${
                    selected
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-line bg-white text-ink hover:border-brand-300"
                  }`}
                >
                  {difficulty}
                </button>
              );
            })}
          </div>
        </Section>

        <Section title="Duration">
          <DualRangeSlider
            min={0}
            max={DURATION_MAX_INDEX}
            value={[draft.durationMin, draft.durationMax]}
            onChange={([durationMin, durationMax]) =>
              setDraft({ ...draft, durationMin, durationMax })
            }
            formatLabel={(i) => DURATIONS[i]}
            ariaLabel="Duration"
          />
        </Section>

        <Section title="Experience type">
          {typeOptions.length === 0 ? (
            <p className="text-sm text-ink-soft">No types recorded yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {typeOptions.map((type) => {
                const checked = draft.types.includes(type);
                return (
                  <li key={type}>
                    <label className="group flex cursor-pointer items-center gap-2.5 text-sm text-ink">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setDraft({ ...draft, types: toggle(draft.types, type) })}
                        className="peer sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border transition-all group-active:scale-90 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-focus-visible:ring-offset-1 ${
                          checked
                            ? "border-brand-600 bg-brand-600 text-white"
                            : "border-neutral-300 bg-white group-hover:border-brand-400"
                        }`}
                      >
                        {checked && <Check size={12} weight="bold" />}
                      </span>
                      {type}
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      </div>

      <footer className="grid grid-cols-2 gap-3 border-t border-line px-5 py-4">
        <button
          type="button"
          onClick={reset}
          disabled={isPending}
          className="min-h-[42px] rounded-lg border border-line bg-white text-sm font-semibold text-ink transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={apply}
          disabled={isPending}
          className="flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-brand-600 text-sm font-semibold text-white transition-all hover:bg-brand-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isPending && (
            <CircleNotch size={16} weight="bold" className="animate-spin" aria-hidden="true" />
          )}
          {!isPending && justApplied && <Check size={16} weight="bold" aria-hidden="true" />}
          {isPending ? "Applying…" : justApplied ? "Applied" : "Apply filters"}
        </button>
      </footer>
    </div>
  );
}
