"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { DownloadSimple, MagnifyingGlass, Plus, SlidersHorizontal } from "@phosphor-icons/react";
import { activeFilterCount, filtersToSearchParams, type ExperienceFilters } from "@/lib/experience-filters";
import { ExperienceCard, type ExperienceCardData } from "@/components/dashboard/ExperienceCard";
import { SearchInput } from "@/components/dashboard/SearchInput";
import { FilterPanel } from "@/components/filters/FilterPanel";

const DESKTOP_QUERY = "(min-width: 1024px)"; // Tailwind's lg, where the panel becomes a sidebar

function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getIsDesktop() {
  return window.matchMedia(DESKTOP_QUERY).matches;
}

export function DashboardShell({
  experiences,
  total,
  filters,
  typeOptions,
}: {
  experiences: ExperienceCardData[];
  total: number;
  filters: ExperienceFilters;
  typeOptions: string[];
}) {
  const router = useRouter();
  // The panel is a sidebar on desktop but a full-height drawer on phones and
  // tablets, where opening it by default would hide the list. So it starts
  // open only on desktop; once toggled, the user's choice wins.
  const isDesktop = useSyncExternalStore(subscribeDesktop, getIsDesktop, () => false);
  const [panelOverride, setPanelOverride] = useState<boolean | null>(null);
  const panelOpen = panelOverride ?? isDesktop;
  const setPanelOpen = (next: boolean | ((open: boolean) => boolean)) =>
    setPanelOverride(typeof next === "function" ? next(panelOpen) : next);
  const activeCount = activeFilterCount(filters);
  const filterKey = filtersToSearchParams(filters).toString();
  const isNarrowed = activeCount > 0 || filters.q.length > 0;

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="basis-full sm:flex sm:flex-1 sm:basis-auto">
          <SearchInput filters={filters} />
        </div>
        <button
          type="button"
          onClick={() => setPanelOpen((open) => !open)}
          aria-pressed={panelOpen}
          aria-controls="filter-panel"
          className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border px-4 text-sm sm:flex-none font-semibold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 ${
            panelOpen
              ? "border-brand-600 bg-brand-50 text-brand-800"
              : "border-line bg-white text-ink hover:border-brand-300"
          }`}
        >
          <SlidersHorizontal size={16} weight="bold" aria-hidden="true" />
          Filters
          {activeCount > 0 && (
            <span className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-bold text-white">
              {activeCount}
            </span>
          )}
        </button>
        {experiences.length > 0 && (
          // Plain <a>: a file download. Carries the current filters, so the
          // CSV holds exactly the experiences listed below.
          <a
            href={`/api/experiences/export${filterKey ? `?${filterKey}` : ""}`}
            download
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink transition-all sm:flex-none hover:border-brand-300 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1"
          >
            <DownloadSimple size={16} weight="bold" aria-hidden="true" />
            Export CSV
          </a>
        )}
        <Link
          href="/dashboard/new"
          className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg sm:flex-none bg-brand-600 px-4 text-sm font-semibold text-white transition-all hover:bg-brand-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1"
        >
          <Plus size={16} weight="bold" aria-hidden="true" />
          Add experience
        </Link>
      </div>

      <div className={`grid gap-5 ${panelOpen ? "lg:grid-cols-[minmax(0,1fr)_360px]" : ""}`}>
        <section aria-label="Experiences" className="min-w-0">
          <p className="mb-3 text-sm text-ink-soft">
            Showing <span className="font-semibold text-ink">{experiences.length}</span> of{" "}
            <span className="font-semibold text-ink">{total}</span> experiences
          </p>

          {experiences.length === 0 ? (
            <div className="flex flex-col items-center rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-14 text-center">
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                <MagnifyingGlass size={20} weight="bold" aria-hidden="true" />
              </span>
              <p className="text-sm font-semibold text-ink">
                {isNarrowed ? "No experiences match these filters" : "No experiences yet"}
              </p>
              <p className="mt-1 max-w-sm text-sm text-ink-soft">
                {isNarrowed
                  ? "Try widening the duration range or clearing a few filters."
                  : "Add the first one, or run the legacy import (see README.md)."}
              </p>
              {isNarrowed && (
                <button
                  type="button"
                  onClick={() => router.push("/dashboard")}
                  className="mt-4 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <ul className="space-y-3">
              {experiences.map((experience) => (
                <li key={experience.id}>
                  <ExperienceCard experience={experience} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {panelOpen && (
          <>
            <button
              type="button"
              aria-label="Close filters"
              onClick={() => setPanelOpen(false)}
              className="fixed inset-0 z-30 bg-ink/25 lg:hidden"
            />
            <aside
              id="filter-panel"
              className="fixed inset-y-0 right-0 z-40 w-[360px] max-w-[92vw] bg-white shadow-2xl lg:sticky lg:top-[84px] lg:z-auto lg:h-[calc(100vh-108px)] lg:w-auto lg:max-w-none lg:self-start lg:rounded-xl lg:border lg:border-line lg:shadow-none"
            >
              <FilterPanel
                key={filterKey}
                filters={filters}
                typeOptions={typeOptions}
                onClose={() => setPanelOpen(false)}
              />
            </aside>
          </>
        )}
      </div>
    </div>
  );
}
