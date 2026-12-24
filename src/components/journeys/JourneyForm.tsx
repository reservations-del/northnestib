"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CaretDown,
  Check,
  CircleNotch,
  Copy,
  DotsSixVertical,
  Image as ImageIcon,
  MagicWand,
  Plus,
  Trash,
  Warning,
} from "@phosphor-icons/react";
import {
  DIFFICULTIES,
  FITNESS_LEVELS,
  SEO_DESCRIPTION_TARGET,
  SEO_TITLE_TARGET,
  STATES,
} from "@/lib/experience-options";
import {
  emptyJourneyDay,
  emptyJourneyPayload,
  MAX_OVERVIEW,
  slugify,
  type JourneyDayPayload,
  type JourneyPayload,
} from "@/lib/journey-payload";
import { TagInput } from "@/components/TagInput";
import { CheckboxGroup } from "@/components/CheckboxGroup";
import { ImageUploader } from "@/components/ImageUploader";
import { GalleryEditor } from "@/components/GalleryEditor";
import { LegsEditor } from "@/components/journeys/LegsEditor";
import { legsFromTitle, routeFromDays, titleFromLegs } from "@/lib/journey-legs";

// Items the itinerary PDF uses over and over, offered as one-click adds.
const COMMON_ITEMS = [
  "Stay",
  "Breakfast",
  "Lunch",
  "Dinner",
  "Transport",
  "Local guide",
  "Naturalist",
  "Forest entries",
  "Inner Line Permits",
] as const;

// Seed places for the from/to autocomplete; places typed anywhere in the
// journey are added on top.
const KNOWN_PLACES = [
  "Guwahati",
  "Guwahati Airport",
  "Shillong",
  "Sohra",
  "Kaziranga",
  "Majuli",
  "Tezpur",
  "Nameri",
  "Dirang",
  "Tawang",
  "Shergaon",
] as const;

const PLACES_LIST_ID = "journey-places";

const norm = (s: string) => s.trim().toLowerCase();

const smallButton =
  "inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-xs font-semibold text-ink-soft transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-neutral-700">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}

const inputClass =
  "w-full rounded-md border border-neutral-300 px-3 py-2 text-sm outline-none transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20";

const iconButton =
  "flex h-8 w-8 items-center justify-center rounded-md text-ink-soft transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

// One bullet per line. Holds its own text so blank lines survive while
// typing; the parent only ever sees the trimmed, non-empty lines.
function LineList({
  label,
  values,
  onChange,
  placeholder,
  rows = 4,
  suggestions,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  rows?: number;
  suggestions?: readonly string[];
}) {
  const [text, setText] = useState(values.join("\n"));
  // Adopt changes made from outside (the quick-add chips), but not the echo
  // of our own onChange — that would eat blank lines mid-typing.
  const [seen, setSeen] = useState(values);
  if (values !== seen) {
    setSeen(values);
    if (parseLines(text).join("\n") !== values.join("\n")) setText(values.join("\n"));
  }
  return (
    <Field label={label}>
      <textarea
        rows={rows}
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          onChange(parseLines(e.target.value));
        }}
        className={inputClass}
      />
      {suggestions && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {suggestions
            .filter((item) => !values.some((v) => norm(v) === norm(item)))
            .map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => onChange([...values, item])}
                className="rounded-full border border-line px-2 py-0.5 text-[11px] font-medium text-ink-soft transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                + {item}
              </button>
            ))}
        </div>
      )}
    </Field>
  );
}

// Pasting straight from the PDF keeps working: bullet glyphs are stripped.
function parseLines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.replace(/^\s*[●•\-*]\s*/, "").trim())
    .filter(Boolean);
}

type DayDraft = JourneyDayPayload & { key: string };

const newKey = () => crypto.randomUUID();

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const stripKey = ({ key, ...day }: DayDraft): JourneyDayPayload => day;

function DayEditor({
  day,
  index,
  count,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
  drag,
}: {
  day: DayDraft;
  index: number;
  count: number;
  onChange: (day: DayDraft) => void;
  onMove: (delta: -1 | 1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  drag: {
    armed: boolean;
    over: boolean;
    arm: (on: boolean) => void;
    props: React.LiHTMLAttributes<HTMLLIElement>;
  };
}) {
  const [open, setOpen] = useState(!day.title);
  const set = <K extends keyof JourneyDayPayload>(key: K, value: JourneyDayPayload[K]) =>
    onChange({ ...day, [key]: value });

  // The PDF flags exactly this in several places (Dinner in both columns).
  const conflicts = day.inclusions.filter((inc) => day.exclusions.some((exc) => norm(exc) === norm(inc)));
  const routeSummary = day.legs.length ? titleFromLegs(day.legs) : "";

  return (
    <li
      className={`rounded-xl border bg-white transition-shadow ${drag.over ? "border-brand-500 shadow-[0_0_0_2px_rgba(63,95,58,0.25)]" : "border-line"}`}
      draggable={drag.armed}
      {...drag.props}
    >
      <div className="flex flex-wrap items-center gap-2 p-2 sm:flex-nowrap sm:pl-1">
        {/* Drag only works with a mouse; on touch screens the arrows reorder. */}
        <span
          className="hidden h-8 w-6 flex-none cursor-grab sm:flex items-center justify-center rounded text-neutral-400 hover:text-ink-soft active:cursor-grabbing"
          onPointerDown={() => drag.arm(true)}
          onPointerUp={() => drag.arm(false)}
          title="Drag to reorder"
          aria-hidden="true"
        >
          <DotsSixVertical size={18} weight="bold" />
        </span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 basis-full items-center gap-3 rounded-md py-1 text-left sm:basis-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <span className="flex h-8 w-12 flex-none items-center justify-center rounded-md bg-brand-50 text-xs font-bold text-brand-800">
            Day {index + 1}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-ink">
              {day.title || <span className="text-ink-soft">Untitled day</span>}
            </span>
            <span className="block truncate text-xs text-ink-soft">
              {[
                routeSummary && routeSummary !== day.title ? routeSummary : "",
                day.legs.length ? `${day.legs.length} ${day.legs.length === 1 ? "leg" : "legs"}` : "",
                day.drive,
                `${day.experiences.length} experiences`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
          {conflicts.length > 0 && (
            <span className="hidden flex-none items-center gap-1 rounded-full border border-dashed border-red-300 px-2 py-0.5 text-[11px] font-semibold text-red-700 sm:inline-flex">
              <Warning size={12} weight="bold" aria-hidden="true" />
              Check inclusions
            </span>
          )}
          {!day.imageUrl && (
            <span className="hidden flex-none items-center gap-1 rounded-full border border-dashed border-amber-400 px-2 py-0.5 text-[11px] font-semibold text-amber-700 sm:inline-flex">
              <ImageIcon size={12} weight="bold" aria-hidden="true" />
              No image
            </span>
          )}
          <CaretDown
            size={16}
            weight="bold"
            className={`flex-none text-ink-soft transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>
        <div className="ml-auto flex flex-none items-center">
          <button type="button" className={iconButton} onClick={() => onMove(-1)} disabled={index === 0} title="Move up" aria-label={`Move day ${index + 1} up`}>
            <ArrowUp size={16} weight="bold" aria-hidden="true" />
          </button>
          <button type="button" className={iconButton} onClick={() => onMove(1)} disabled={index === count - 1} title="Move down" aria-label={`Move day ${index + 1} down`}>
            <ArrowDown size={16} weight="bold" aria-hidden="true" />
          </button>
          <button type="button" className={iconButton} onClick={onDuplicate} title="Duplicate" aria-label={`Duplicate day ${index + 1}`}>
            <Copy size={16} weight="regular" aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`${iconButton} hover:bg-red-50 hover:text-red-600`}
            onClick={onRemove}
            disabled={count === 1}
            title="Remove day"
            aria-label={`Remove day ${index + 1}`}
          >
            <Trash size={16} weight="regular" aria-hidden="true" />
          </button>
        </div>
      </div>

      {open && (
        <div className="space-y-4 border-t border-line p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" hint="Heading for the day, e.g. Shergaon (via Mandala Top) → Dirang">
              <input
                type="text"
                required
                value={day.title}
                onChange={(e) => set("title", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Driving distance / time" hint="Whole day, e.g. 263 kms (approx. 5-6 hours)">
              <input
                type="text"
                value={day.drive}
                onChange={(e) => set("drive", e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
          <LegsEditor
            dayNumber={index + 1}
            legs={day.legs}
            onChange={(legs) => set("legs", legs)}
            placesListId={PLACES_LIST_ID}
            onSuggestFromTitle={day.title.trim() ? () => set("legs", legsFromTitle(day.title, day.drive)) : undefined}
            onUseAsTitle={() => set("title", titleFromLegs(day.legs))}
          />
          <LineList
            label="Experiences (one per line)"
            values={day.experiences}
            onChange={(v) => set("experiences", v)}
            rows={5}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <LineList
              label="Inclusions (one per line)"
              values={day.inclusions}
              onChange={(v) => set("inclusions", v)}
              suggestions={COMMON_ITEMS.filter((item) => !day.exclusions.some((e) => norm(e) === norm(item)))}
            />
            <LineList
              label="Exclusions (one per line)"
              values={day.exclusions}
              onChange={(v) => set("exclusions", v)}
              suggestions={COMMON_ITEMS.filter((item) => !day.inclusions.some((i) => norm(i) === norm(item)))}
            />
          </div>
          {conflicts.length > 0 && (
            <p className="flex items-start gap-1.5 rounded-md bg-red-50 px-3 py-2 text-xs text-red-800">
              <Warning size={14} weight="bold" className="mt-px flex-none" aria-hidden="true" />
              Listed as both included and not included: {conflicts.join(", ")}. Add a condition to one of them (e.g.
              &ldquo;Lunch (only with the Karbi experience)&rdquo;) or remove it.
            </p>
          )}
          <ImageUploader
            label="Day image"
            folder="journeys"
            hint="Every day needs an image before the journey goes live."
            imageUrl={day.imageUrl}
            onUploaded={(result) =>
              onChange({
                ...day,
                imageUrl: result?.url ?? null,
                imagePublicId: result?.publicId ?? null,
                imageAlt: result ? day.imageAlt : "",
              })
            }
            alt={day.imageAlt}
            onAltChange={(v) => set("imageAlt", v)}
          />
        </div>
      )}
    </li>
  );
}

type SubmitStatus = "idle" | "submitting" | "complete";

export function JourneyForm({
  journeyId,
  initialValue,
}: {
  journeyId?: string;
  initialValue?: JourneyPayload;
}) {
  const router = useRouter();
  const initial = initialValue ?? emptyJourneyPayload();
  const [form, setForm] = useState<JourneyPayload>(initial);
  const [days, setDays] = useState<DayDraft[]>(() => initial.itinerary.map((d) => ({ ...d, key: newKey() })));
  // Until someone edits the slug by hand, it follows the title.
  const [slugTouched, setSlugTouched] = useState(Boolean(initialValue?.slug));
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [armed, setArmed] = useState<number | null>(null);

  // Unsaved-changes tracking: compare against what the page loaded with.
  const [baseline] = useState(() => JSON.stringify(initial));
  const dirty = JSON.stringify({ ...form, itinerary: days.map(stripKey) }) !== baseline;

  useEffect(() => {
    if (!dirty || status !== "idle") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, status]);

  const places = useMemo(() => {
    const all = new Set<string>(KNOWN_PLACES);
    for (const d of days) for (const l of d.legs) for (const p of [l.from, l.to]) if (p.trim()) all.add(p.trim());
    for (const p of [form.startPoint, form.endPoint]) if (p.trim()) all.add(p.trim());
    return [...all].sort((a, b) => a.localeCompare(b));
  }, [days, form.startPoint, form.endPoint]);

  function dropDay(to: number) {
    if (dragFrom === null || dragFrom === to) return;
    setDays((prev) => {
      const next = [...prev];
      const [day] = next.splice(dragFrom, 1);
      next.splice(to, 0, day);
      return next;
    });
  }

  const suggestedRoute = routeFromDays(days);
  const firstLeg = days.find((d) => d.legs.length)?.legs[0];
  const lastLeg = [...days].reverse().find((d) => d.legs.length)?.legs.at(-1);

  function set<K extends keyof JourneyPayload>(key: K, value: JourneyPayload[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function updateDay(index: number, day: DayDraft) {
    setDays((prev) => prev.map((d, i) => (i === index ? day : d)));
  }

  function moveDay(index: number, delta: -1 | 1) {
    setDays((prev) => {
      const next = [...prev];
      const [day] = next.splice(index, 1);
      next.splice(index + delta, 0, day);
      return next;
    });
  }

  function addDay() {
    setDays((prev) => [...prev, { ...emptyJourneyDay(), key: newKey() }]);
  }

  const missingImages = days.filter((d) => !d.imageUrl).length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setError(null);

    const body: JourneyPayload = {
      ...form,
      slug: form.slug || slugify(form.title),
      itinerary: days.map(stripKey),
    };

    const res = await fetch(journeyId ? `/api/journeys/${journeyId}` : "/api/journeys", {
      method: journeyId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (res.ok) {
      setStatus("complete");
      await new Promise((resolve) => setTimeout(resolve, 500));
      router.push("/dashboard/journeys");
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong. Please try again.");
      setStatus("idle");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <datalist id={PLACES_LIST_ID}>
        {places.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Overview</h2>
        <Field label="Title">
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                title: e.target.value,
                slug: slugTouched ? prev.slug : slugify(e.target.value),
              }))
            }
            className={inputClass}
          />
        </Field>
        <Field label="URL slug" hint="Used in the public link, e.g. /journeys/arunachal-itinerary">
          <input
            type="text"
            value={form.slug}
            onChange={(e) => {
              setSlugTouched(true);
              set("slug", slugify(e.target.value));
            }}
            className={inputClass}
          />
        </Field>

        <ImageUploader
          folder="journeys"
          imageUrl={form.coverImageUrl}
          onUploaded={(result) =>
            setForm((prev) => ({
              ...prev,
              coverImageUrl: result?.url ?? null,
              coverImagePublicId: result?.publicId ?? null,
              coverImageAlt: result ? prev.coverImageAlt : "",
            }))
          }
          alt={form.coverImageAlt}
          onAltChange={(v) => set("coverImageAlt", v)}
        />

        <CheckboxGroup label="States" options={STATES} values={form.states} onChange={(v) => set("states", v)} />
        <Field label="Route" hint="Stops in order, e.g. Guwahati – Shergaon – Dirang – Tawang – Guwahati">
          <input type="text" value={form.route} onChange={(e) => set("route", e.target.value)} className={inputClass} />
          {suggestedRoute && suggestedRoute !== form.route && (
            <button type="button" className={`${smallButton} mt-1.5 text-left`} onClick={() => set("route", suggestedRoute)}>
              <MagicWand size={13} weight="bold" className="flex-none" aria-hidden="true" />
              Use overnight stops: {suggestedRoute}
            </button>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Days" hint="Set by the itinerary below">
            <input type="number" value={days.length} readOnly disabled className={`${inputClass} bg-neutral-50`} />
          </Field>
          <Field label="Nights">
            <input
              type="number"
              min={0}
              required
              value={form.nights}
              onChange={(e) => set("nights", Math.max(0, Math.trunc(Number(e.target.value) || 0)))}
              className={inputClass}
            />
            {form.nights !== Math.max(0, days.length - 1) && (
              <button
                type="button"
                className="mt-1 text-xs font-semibold text-brand-700 hover:underline"
                onClick={() => set("nights", Math.max(0, days.length - 1))}
              >
                Set to {Math.max(0, days.length - 1)} ({days.length} days)
              </button>
            )}
          </Field>
          <Field label="Season">
            <input
              type="text"
              value={form.season}
              placeholder="e.g. Autumn / Winter 2026-27"
              onChange={(e) => set("season", e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start point">
            <input type="text" list={PLACES_LIST_ID} value={form.startPoint} onChange={(e) => set("startPoint", e.target.value)} className={inputClass} />
            {!form.startPoint && firstLeg?.from && (
              <button type="button" className="mt-1 text-xs font-semibold text-brand-700 hover:underline" onClick={() => set("startPoint", firstLeg.from)}>
                Use {firstLeg.from} (day 1)
              </button>
            )}
          </Field>
          <Field label="End point">
            <input type="text" list={PLACES_LIST_ID} value={form.endPoint} onChange={(e) => set("endPoint", e.target.value)} className={inputClass} />
            {!form.endPoint && lastLeg?.to && (
              <button type="button" className="mt-1 text-xs font-semibold text-brand-700 hover:underline" onClick={() => set("endPoint", lastLeg.to)}>
                Use {lastLeg.to} (last day)
              </button>
            )}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Difficulty">
            <select value={form.difficulty} onChange={(e) => set("difficulty", e.target.value)} className={inputClass}>
              <option value="">Not set</option>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Price label" hint="Shown as-is, e.g. From ₹85,000 per person">
            <input type="text" value={form.priceLabel} onChange={(e) => set("priceLabel", e.target.value)} className={inputClass} />
          </Field>
        </div>
        <Field label="Overview" hint={`${form.overview.length}/${MAX_OVERVIEW} characters. A short overview of the journey.`}>
          <textarea
            rows={6}
            value={form.overview}
            maxLength={MAX_OVERVIEW}
            onChange={(e) => set("overview", e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Summary" hint="The public introduction, 2–3 paragraphs. Leave a blank line between paragraphs.">
          <textarea rows={8} value={form.summary} onChange={(e) => set("summary", e.target.value)} className={inputClass} />
        </Field>
        <TagInput label="Tags" values={form.tags} onChange={(v) => set("tags", v)} />
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Day-by-day itinerary</h2>
            <p className="mt-1 text-xs text-ink-soft">
              {days.length} {days.length === 1 ? "day" : "days"} · drag a day by its handle to reorder
              {missingImages > 0 && ` · ${missingImages} still need an image`}
            </p>
          </div>
        </div>
        <ol className="space-y-2">
          {days.map((day, i) => (
            <DayEditor
              key={day.key}
              day={day}
              index={i}
              count={days.length}
              onChange={(d) => updateDay(i, d)}
              onMove={(delta) => moveDay(i, delta)}
              onDuplicate={() =>
                setDays((prev) => [...prev.slice(0, i + 1), { ...day, key: newKey() }, ...prev.slice(i + 1)])
              }
              onRemove={() => setDays((prev) => prev.filter((_, j) => j !== i))}
              drag={{
                armed: armed === i,
                over: dragOver === i && dragFrom !== i,
                arm: (on) => setArmed(on ? i : null),
                props: {
                  onDragStart: (e) => {
                    e.dataTransfer.effectAllowed = "move";
                    setDragFrom(i);
                  },
                  onDragOver: (e) => {
                    if (dragFrom === null) return;
                    e.preventDefault();
                    setDragOver(i);
                  },
                  onDrop: (e) => {
                    e.preventDefault();
                    dropDay(i);
                  },
                  onDragEnd: () => {
                    setDragFrom(null);
                    setDragOver(null);
                    setArmed(null);
                  },
                },
              }}
            />
          ))}
        </ol>
        <button
          type="button"
          onClick={addDay}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 py-3 text-sm font-semibold text-ink-soft transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <Plus size={16} weight="bold" aria-hidden="true" />
          Add day {days.length + 1}
        </button>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Safety &amp; permits</h2>
          <p className="mt-1 text-xs text-ink-soft">Shown on the public journey page so travellers can judge if it suits them.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Maximum altitude" hint="Highest point, e.g. 13,700 ft (4,170 m) at Sela Pass">
            <input type="text" value={form.maxAltitude} onChange={(e) => set("maxAltitude", e.target.value)} className={inputClass} />
          </Field>
          <Field label="Fitness level">
            <select value={form.fitnessLevel} onChange={(e) => set("fitnessLevel", e.target.value)} className={inputClass}>
              <option value="">Not set</option>
              {FITNESS_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Walking / trekking hours" hint="e.g. 2–3 hours of easy walking most days; one 5-hour trek on day 4">
          <input type="text" value={form.activityHours} onChange={(e) => set("activityHours", e.target.value)} className={inputClass} />
        </Field>
        <Field label="Road conditions" hint="e.g. Mountain roads with long drives; landslides possible in monsoon">
          <textarea rows={3} value={form.roadConditions} onChange={(e) => set("roadConditions", e.target.value)} className={inputClass} />
        </Field>
        <TagInput
          label="Not suitable for"
          values={form.notSuitableFor}
          onChange={(v) => set("notSuitableFor", v)}
          placeholder="e.g. Travellers with heart or breathing conditions"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Permits: Indian nationals" hint="e.g. Inner Line Permit for Arunachal; we arrange it">
            <textarea rows={3} value={form.permitsIndian} onChange={(e) => set("permitsIndian", e.target.value)} className={inputClass} />
          </Field>
          <Field label="Permits: foreign nationals" hint="e.g. Protected Area Permit, minimum 2 travellers">
            <textarea rows={3} value={form.permitsForeign} onChange={(e) => set("permitsForeign", e.target.value)} className={inputClass} />
          </Field>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Photo gallery</h2>
        <GalleryEditor
          folder="journeys"
          images={form.gallery}
          onChange={(v) => set("gallery", v)}
          hint="Extra photos for the journey page, in the order shown. Separate from the cover and day images."
        />
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Search &amp; sharing</h2>
          <p className="mt-1 text-xs text-ink-soft">Leave blank to use the title and overview.</p>
        </div>
        <Field
          label="SEO title"
          hint={`${form.seoTitle.length}/${SEO_TITLE_TARGET} characters. Google cuts longer titles off.`}
        >
          <input
            type="text"
            value={form.seoTitle}
            placeholder={form.title ? `${form.title} | Northnest` : ""}
            onChange={(e) => set("seoTitle", e.target.value)}
            className={`${inputClass} ${form.seoTitle.length > SEO_TITLE_TARGET ? "border-amber-400" : ""}`}
          />
        </Field>
        <Field
          label="Meta description"
          hint={`${form.seoDescription.length}/${SEO_DESCRIPTION_TARGET} characters. The snippet under the title in search results.`}
        >
          <textarea
            rows={3}
            value={form.seoDescription}
            placeholder={form.summary.split(/\n\s*\n/)[0]?.slice(0, SEO_DESCRIPTION_TARGET) ?? ""}
            onChange={(e) => set("seoDescription", e.target.value)}
            className={`${inputClass} ${form.seoDescription.length > SEO_DESCRIPTION_TARGET ? "border-amber-400" : ""}`}
          />
        </Field>
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Internal</h2>
        <Field label="Notes" hint="Ops notes, never shown on the public site">
          <textarea rows={4} value={form.notes} onChange={(e) => set("notes", e.target.value)} className={inputClass} />
        </Field>
        <label className="flex items-start gap-3 rounded-lg border border-line p-3">
          <input
            type="checkbox"
            checked={form.published}
            onChange={(e) => set("published", e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-brand-600"
          />
          <span>
            <span className="block text-sm font-semibold text-ink">Published</span>
            <span className="block text-xs text-ink-soft">
              Drafts stay in the dashboard only.
              {form.published && missingImages > 0 && ` ${missingImages} day images are still missing.`}
            </span>
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-lg border border-line p-3">
          <input
            type="checkbox"
            checked={form.featured}
            onChange={(e) => set("featured", e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-brand-600"
          />
          <span>
            <span className="block text-sm font-semibold text-ink">Featured on the homepage</span>
            <span className="block text-xs text-ink-soft">
              The homepage shows featured journeys in the order set on the Journeys list.
              {form.featured && !form.published && " It only appears once published."}
            </span>
          </span>
        </label>
      </section>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={status !== "idle"}
          className="flex items-center gap-2 rounded-md bg-brand-700 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {status === "submitting" && <CircleNotch size={16} weight="bold" className="animate-spin" aria-hidden="true" />}
          {status === "complete" && <Check size={16} weight="bold" aria-hidden="true" />}
          {status === "submitting"
            ? "Saving…"
            : status === "complete"
              ? "Saved"
              : journeyId
                ? "Save changes"
                : "Add journey"}
        </button>
        <button
          type="button"
          onClick={() => {
            if (dirty && !window.confirm("Discard your unsaved changes?")) return;
            router.push("/dashboard/journeys");
          }}
          disabled={status !== "idle"}
          className="rounded px-2 py-1 text-sm font-medium text-neutral-500 transition-colors hover:text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:cursor-not-allowed disabled:opacity-70"
        >
          Cancel
        </button>
        {dirty && status === "idle" && <span className="text-xs text-ink-soft">Unsaved changes</span>}
      </div>
    </form>
  );
}
