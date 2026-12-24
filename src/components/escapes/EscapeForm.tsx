"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowSquareOut, Check, CircleNotch, MapPin, MagnifyingGlass } from "@phosphor-icons/react";
import { STATES } from "@/lib/experience-options";
import { coordsFromMapsText, emptyEscapePayload, type EscapePayload } from "@/lib/escape-payload";
import { TagInput } from "@/components/TagInput";
import { ImageUploader } from "@/components/ImageUploader";
import { GalleryEditor } from "@/components/GalleryEditor";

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

const smallButton =
  "inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-xs font-semibold text-ink-soft transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";

// Keyless map preview of the pin (OpenStreetMap's embed), roughly 2 km across.
function osmEmbedUrl(lat: number, lng: number): string {
  const dLat = 0.008;
  const dLng = 0.012;
  const bbox = [lng - dLng, lat - dLat, lng + dLng, lat + dLat].map((n) => n.toFixed(5)).join(",");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
}

type SubmitStatus = "idle" | "submitting" | "complete";

export function EscapeForm({ escapeId, initialValue }: { escapeId?: string; initialValue?: EscapePayload }) {
  const router = useRouter();
  const initial = initialValue ?? emptyEscapePayload();
  const [form, setForm] = useState<EscapePayload>(initial);
  const [mapsLink, setMapsLink] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  // Unsaved-changes tracking: compare against what the page loaded with.
  const [baseline] = useState(() => JSON.stringify(initial));
  const dirty = JSON.stringify(form) !== baseline;

  useEffect(() => {
    if (!dirty || status !== "idle") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, status]);

  function set<K extends keyof EscapePayload>(key: K, value: EscapePayload[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function applyMapsLink() {
    const coords = coordsFromMapsText(mapsLink);
    if (!coords) {
      setLinkError("No coordinates found. In Google Maps, right-click the spot and copy the numbers, or share the place's link.");
      return;
    }
    setLinkError(null);
    setMapsLink("");
    setForm((prev) => ({ ...prev, latitude: String(coords.latitude), longitude: String(coords.longitude) }));
  }

  const lat = Number(form.latitude);
  const lng = Number(form.longitude);
  const hasPin =
    form.latitude.trim() !== "" && form.longitude.trim() !== "" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  const searchQuery = [form.name, form.district, form.state].filter(Boolean).join(", ");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setError(null);

    const res = await fetch(escapeId ? `/api/escapes/${escapeId}` : "/api/escapes", {
      method: escapeId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    if (res.ok) {
      setStatus("complete");
      await new Promise((resolve) => setTimeout(resolve, 500));
      router.push("/dashboard/escapes");
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong. Please try again.");
      setStatus("idle");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Escape</h2>
        <Field label="Name" hint="e.g. Jia Bhoroli Rafting">
          <input type="text" required value={form.name} onChange={(e) => set("name", e.target.value)} className={inputClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="State">
            <select required value={form.state} onChange={(e) => set("state", e.target.value)} className={inputClass}>
              <option value="" disabled>
                Select a state
              </option>
              {STATES.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </Field>
          <Field label="District">
            <input type="text" value={form.district} onChange={(e) => set("district", e.target.value)} className={inputClass} />
          </Field>
        </div>
        <TagInput
          label="Activities"
          values={form.activities}
          onChange={(v) => set("activities", v)}
          placeholder="e.g. Rafting"
        />
        <Field label="Description" hint="Shown on the card and the escape's details on the website.">
          <textarea rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} className={inputClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Duration" hint="e.g. 1-2 hours">
            <input type="text" value={form.durationLabel} onChange={(e) => set("durationLabel", e.target.value)} className={inputClass} />
          </Field>
          <Field label="Price" hint="Shown as-is, e.g. ₹2,500 per person">
            <input type="text" value={form.priceLabel} onChange={(e) => set("priceLabel", e.target.value)} className={inputClass} />
          </Field>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Location</h2>
          <p className="mt-1 text-xs text-ink-soft">The exact spot, pinned on the website&apos;s map.</p>
        </div>
        <Field label="Place label" hint="Shown next to the pin, e.g. Nameri, near the river gate">
          <input type="text" value={form.locationName} onChange={(e) => set("locationName", e.target.value)} className={inputClass} />
        </Field>

        <div className="rounded-lg border border-line p-3">
          <label htmlFor="maps-link" className="mb-1 block text-sm font-medium text-neutral-700">
            Paste a Google Maps link or coordinates
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="maps-link"
              type="text"
              value={mapsLink}
              onChange={(e) => setMapsLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyMapsLink();
                }
              }}
              placeholder="https://www.google.com/maps/…  or  26.9954, 92.9366"
              className={inputClass}
            />
            <button type="button" onClick={applyMapsLink} disabled={!mapsLink.trim()} className={`${smallButton} justify-center disabled:opacity-50`}>
              <MapPin size={14} weight="bold" aria-hidden="true" />
              Set pin
            </button>
          </div>
          {linkError && (
            <p role="alert" className="mt-1 text-xs text-red-600">
              {linkError}
            </p>
          )}
          <p className="mt-2 text-xs text-ink-soft">
            In Google Maps, right-click the exact spot and click the numbers at the top to copy them.{" "}
            {searchQuery && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(searchQuery)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
              >
                <MagnifyingGlass size={12} weight="bold" aria-hidden="true" />
                Find &ldquo;{searchQuery}&rdquo; on Google Maps
              </a>
            )}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Latitude">
            <input
              type="text"
              inputMode="decimal"
              value={form.latitude}
              onChange={(e) => set("latitude", e.target.value)}
              placeholder="e.g. 26.9954"
              className={inputClass}
            />
          </Field>
          <Field label="Longitude">
            <input
              type="text"
              inputMode="decimal"
              value={form.longitude}
              onChange={(e) => set("longitude", e.target.value)}
              placeholder="e.g. 92.9366"
              className={inputClass}
            />
          </Field>
        </div>

        {hasPin ? (
          <div className="overflow-hidden rounded-lg border border-line">
            <iframe
              title="Pin preview"
              src={osmEmbedUrl(lat, lng)}
              className="h-56 w-full"
              loading="lazy"
              referrerPolicy="no-referrer"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 text-xs">
              <span className="text-ink-soft">
                Pin at {lat.toFixed(5)}, {lng.toFixed(5)}
              </span>
              <span className="flex items-center gap-3">
                <a
                  href={`https://www.google.com/maps?q=${lat},${lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
                >
                  Check on Google Maps
                  <ArrowSquareOut size={12} weight="bold" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, latitude: "", longitude: "" }))}
                  className="font-semibold text-red-600 hover:underline"
                >
                  Remove pin
                </button>
              </span>
            </div>
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-amber-400 px-3 py-2 text-xs text-amber-800">
            No pin yet. Without one the escape still lists on the website, but not on the map.
          </p>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Photos</h2>
        <ImageUploader
          folder="escapes"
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
        <GalleryEditor folder="escapes" images={form.gallery} onChange={(v) => set("gallery", v)} />
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Visibility</h2>
        <label className="flex items-start gap-3 rounded-lg border border-line p-3">
          <input
            type="checkbox"
            checked={form.published}
            onChange={(e) => set("published", e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-brand-600"
          />
          <span>
            <span className="block text-sm font-semibold text-ink">Published</span>
            <span className="block text-xs text-ink-soft">Drafts stay in the dashboard only.</span>
          </span>
        </label>
      </section>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={status !== "idle"}
          className="flex items-center gap-2 rounded-md bg-brand-700 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {status === "submitting" && <CircleNotch size={16} weight="bold" className="animate-spin" aria-hidden="true" />}
          {status === "complete" && <Check size={16} weight="bold" aria-hidden="true" />}
          {status === "submitting" ? "Saving…" : status === "complete" ? "Saved" : escapeId ? "Save changes" : "Add escape"}
        </button>
        <button
          type="button"
          onClick={() => {
            if (dirty && !window.confirm("Discard your unsaved changes?")) return;
            router.push("/dashboard/escapes");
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
