import type { Prisma } from "@/generated/prisma";
import { DIFFICULTIES, DURATIONS, STATES } from "@/lib/experience-options";

export const DURATION_MAX_INDEX = DURATIONS.length - 1;

export type ExperienceFilters = {
  q: string;
  states: string[];
  difficulties: string[];
  durationMin: number;
  durationMax: number;
  types: string[];
};

export const defaultFilters: ExperienceFilters = {
  q: "",
  states: [],
  difficulties: [],
  durationMin: 0,
  durationMax: DURATION_MAX_INDEX,
  types: [],
};

type RawParams = Record<string, string | string[] | undefined>;

function list(raw: string | string[] | undefined): string[] {
  if (!raw) return [];
  const values = Array.isArray(raw) ? raw : raw.split(",");
  return values.map((v) => v.trim()).filter(Boolean);
}

function clampIndex(raw: string | string[] | undefined, fallback: number): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isInteger(n)) return fallback;
  return Math.min(Math.max(n, 0), DURATION_MAX_INDEX);
}

export function parseFilters(params: RawParams): ExperienceFilters {
  const states = list(params.state).filter((s) => (STATES as readonly string[]).includes(s));
  const difficulties = list(params.difficulty).filter((d) =>
    (DIFFICULTIES as readonly string[]).includes(d),
  );
  let durationMin = clampIndex(params.dmin, 0);
  let durationMax = clampIndex(params.dmax, DURATION_MAX_INDEX);
  if (durationMin > durationMax) [durationMin, durationMax] = [durationMax, durationMin];

  return {
    q: (Array.isArray(params.q) ? params.q[0] : params.q)?.trim() ?? "",
    states,
    difficulties,
    durationMin,
    durationMax,
    types: list(params.type),
  };
}

export function filtersToSearchParams(filters: ExperienceFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.states.length) params.set("state", filters.states.join(","));
  if (filters.difficulties.length) params.set("difficulty", filters.difficulties.join(","));
  if (filters.durationMin > 0) params.set("dmin", String(filters.durationMin));
  if (filters.durationMax < DURATION_MAX_INDEX) params.set("dmax", String(filters.durationMax));
  if (filters.types.length) params.set("type", filters.types.join(","));
  return params;
}

// Count of non-search filters currently narrowing results (for the badge on
// the Filters button). The search box is shown separately, so it's excluded.
export function activeFilterCount(filters: ExperienceFilters): number {
  let count = 0;
  if (filters.states.length) count++;
  if (filters.difficulties.length) count++;
  if (filters.durationMin > 0 || filters.durationMax < DURATION_MAX_INDEX) count++;
  if (filters.types.length) count++;
  return count;
}

export function buildWhere(filters: ExperienceFilters): Prisma.ExperienceWhereInput {
  const where: Prisma.ExperienceWhereInput = {};
  if (filters.states.length) where.state = { in: filters.states };
  if (filters.difficulties.length) where.difficulty = { in: filters.difficulties };
  if (filters.durationMin > 0 || filters.durationMax < DURATION_MAX_INDEX) {
    where.duration = { in: DURATIONS.slice(filters.durationMin, filters.durationMax + 1) };
  }
  if (filters.types.length) where.experienceType = { hasSome: filters.types };
  return where;
}

// Free-text search is applied in memory (after the structured Prisma
// filters) so it can match partial strings inside array fields, which
// Postgres array filters can't do. The dataset is small enough for this.
export function matchesSearch(
  q: string,
  experience: {
    name: string;
    state: string;
    district: string | null;
    description: string;
    experienceType: string[];
    tags: string[];
    salesPointers: string;
  },
): boolean {
  if (!q) return true;
  const needle = q.toLowerCase();
  const haystack = [
    experience.name,
    experience.state,
    experience.district ?? "",
    experience.description,
    ...experience.experienceType,
    ...experience.tags,
    experience.salesPointers,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}
