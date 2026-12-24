// Route legs: the individual hops that make up one itinerary day. A day can
// have any number of them (Dirang → Sangti Valley → Dirang Village → Dirang),
// or none at all for a day spent in one place. Shared by the builder (client)
// and the payload validator (server), so it must stay free of server imports.

export const LEG_MODES = ["drive", "walk", "trek", "ferry", "boat", "flight", "train", "other"] as const;
export type LegMode = (typeof LEG_MODES)[number];

export const LEG_MODE_LABELS: Record<LegMode, string> = {
  drive: "Drive",
  walk: "Walk",
  trek: "Trek",
  ferry: "Ferry",
  boat: "Boat",
  flight: "Flight",
  train: "Train",
  other: "Other",
};

export type JourneyLeg = {
  from: string;
  to: string;
  mode: LegMode;
  distance: string; // free text as written in the source, e.g. "263 kms"
  duration: string; // e.g. "approx. 5-6 hours"
  note: string; // e.g. "via Sela Pass (13,700 ft)"
};

export const emptyLeg = (from = ""): JourneyLeg => ({
  from,
  to: "",
  mode: "drive",
  distance: "",
  duration: "",
  note: "",
});

export const MAX_LEGS_PER_DAY = 20;

const isMode = (v: unknown): v is LegMode => (LEG_MODES as readonly unknown[]).includes(v);

// Lenient reader for legs already stored in the database (a JSON column), so
// a malformed row degrades to "no legs" instead of crashing a page.
export function readLegs(value: unknown): JourneyLeg[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];
    const l = raw as Record<string, unknown>;
    const s = (v: unknown) => (typeof v === "string" ? v : "");
    if (!s(l.from) && !s(l.to)) return [];
    return [
      {
        from: s(l.from),
        to: s(l.to),
        mode: isMode(l.mode) ? l.mode : "drive",
        distance: s(l.distance),
        duration: s(l.duration),
        note: s(l.note),
      },
    ];
  });
}

// "263 kms (approx. 5-6 hours)" → distance "263 kms", duration "approx. 5-6 hours".
export function splitDrive(drive: string): { distance: string; duration: string } {
  const text = drive.trim();
  if (!text || text === "—" || /not specified/i.test(text)) return { distance: "", duration: "" };
  const withParen = text.match(/^(\d[\d,.]*\s*(?:kms?|km))\s*\((.+)\)$/i);
  if (withParen) return { distance: withParen[1], duration: withParen[2] };
  if (/^\d[\d,.]*\s*kms?$/i.test(text)) return { distance: text, duration: "" };
  return { distance: "", duration: text };
}

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

// Best-effort legs from a day title written the way the itinerary PDF writes
// them. Covers "A → B", "A (via X) → B", "A → B (return to A)",
// "A → B (day trip, return to A)", and treats "A → A" / "Day in A" as a day
// with no travel. Anything it can't read comes back empty so the builder can
// fall back to manual entry.
export function legsFromTitle(title: string, drive = ""): JourneyLeg[] {
  const parts = title.split(/\s*(?:→|->)\s*/);
  if (parts.length < 2) return [];

  let returnTo = "";
  const stops: string[] = [];
  parts.forEach((part, i) => {
    let p = part;
    const ret = p.match(/\((?:[^)]*,\s*)?return to ([^)]+)\)\s*$/i);
    if (ret && i === parts.length - 1) {
      returnTo = clean(ret[1]);
      p = p.slice(0, ret.index);
    }
    const via = p.match(/^(.*?)\s*\(via ([^)]+)\)\s*$/i);
    if (via) {
      stops.push(clean(via[1]), clean(via[2]));
    } else {
      stops.push(clean(p));
    }
  });
  if (returnTo) stops.push(returnTo);

  const route = stops.filter(Boolean).filter((s, i, all) => i === 0 || s !== all[i - 1]);
  if (route.length < 2) return [];

  const legs = route.slice(1).map((to, i) => ({ ...emptyLeg(route[i]), to }));
  // The PDF gives one drive figure per day; it only belongs to a leg when the
  // day has exactly one.
  if (legs.length === 1) Object.assign(legs[0], splitDrive(drive));
  return legs;
}

// "A → B → C", with an out-and-back day written the way the PDF does it.
export function titleFromLegs(legs: JourneyLeg[]): string {
  const filled = legs.filter((l) => l.from.trim() || l.to.trim());
  if (filled.length === 0) return "";
  const first = filled[0].from.trim();
  const last = filled[filled.length - 1].to.trim();
  const chained = filled.every((l, i) => i === 0 || l.from.trim() === filled[i - 1].to.trim());

  if (!chained) return filled.map((l) => `${l.from.trim()} → ${l.to.trim()}`).join(" · ");

  const stops = [first, ...filled.map((l) => l.to.trim())];
  if (stops.length >= 3 && first && first === last) {
    return `${first} → ${stops.slice(1, -1).join(" & ")} (return to ${first})`;
  }
  return stops.join(" → ");
}

// A journey's headline route, from where each night is spent: the first
// departure point, then the last stop of each day, with repeats collapsed
// (the PDF's "Guwahati – Shergaon – Dirang – Tawang – Guwahati").
export function routeFromDays(days: { title: string; legs: JourneyLeg[] }[]): string {
  const stops: string[] = [];
  for (const day of days) {
    const legs = day.legs.length ? day.legs : legsFromTitle(day.title);
    if (legs.length === 0) continue;
    if (stops.length === 0 && legs[0].from.trim()) stops.push(legs[0].from.trim());
    const end = legs[legs.length - 1].to.trim();
    if (end) stops.push(end);
  }
  return stops.filter((s, i) => i === 0 || s !== stops[i - 1]).join(" – ");
}
