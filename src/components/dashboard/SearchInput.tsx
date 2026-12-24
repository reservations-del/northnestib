"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { CircleNotch, MagnifyingGlass, X } from "@phosphor-icons/react";
import { filtersToSearchParams, type ExperienceFilters } from "@/lib/experience-filters";

export function SearchInput({ filters }: { filters: ExperienceFilters }) {
  const router = useRouter();
  const [value, setValue] = useState(filters.q);
  const [isPending, startTransition] = useTransition();
  const lastPushed = useRef(filters.q);

  // Sync from the URL only when it changed externally — not when it's just
  // echoing back the value this component pushed (that would clobber
  // whatever the user has typed since).
  useEffect(() => {
    if (filters.q !== lastPushed.current) {
      setValue(filters.q);
      lastPushed.current = filters.q;
    }
  }, [filters.q]);

  useEffect(() => {
    const trimmed = value.trim();
    if (trimmed === lastPushed.current) return;
    const t = setTimeout(() => {
      lastPushed.current = trimmed;
      startTransition(() => {
        const params = filtersToSearchParams({ ...filters, q: trimmed });
        router.replace(params.size ? `/dashboard?${params}` : "/dashboard");
      });
    }, 300);
    return () => clearTimeout(t);
  }, [value, filters, router]);

  return (
    <div className="relative flex-1">
      <MagnifyingGlass
        size={16}
        weight="bold"
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search experiences…"
        aria-label="Search experiences"
        className="h-11 w-full rounded-lg border border-line bg-white pl-10 pr-10 text-sm text-ink placeholder:text-ink-soft/70 transition-shadow focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-600/15 [&::-webkit-search-cancel-button]:hidden"
      />
      <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center">
        {isPending ? (
          <CircleNotch
            size={16}
            weight="bold"
            className="mr-1.5 animate-spin text-brand-600"
            aria-hidden="true"
          />
        ) : value ? (
          <button
            type="button"
            onClick={() => setValue("")}
            aria-label="Clear search"
            className="flex h-7 w-7 items-center justify-center rounded-md text-ink-soft transition-colors hover:bg-neutral-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <X size={14} weight="bold" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
