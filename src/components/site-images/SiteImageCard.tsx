"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  ArrowCounterClockwise,
  Check,
  CircleNotch,
  Crop,
  Image as ImageIcon,
  Ruler,
  UploadSimple,
  Warning,
} from "@phosphor-icons/react";
import { IMAGE_ACCEPT, AltTextInput } from "@/components/ImageUploader";
import { thumbnailUrl, type SiteImageSlot } from "@/lib/site-image-sections";

type Status = "idle" | "uploading" | "saving-alt" | "resetting" | "done";

// "16:9 (wide…)", "1.91:1 (1200×630)", "wide, roughly 3:1" → width / height.
function aspectRatio(aspect: string): number {
  const m = /(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)/.exec(aspect);
  return m ? Number(m[1]) / Number(m[2]) : 16 / 9;
}

// Preview area is ~3:2; wider shapes fill its width, taller ones its height.
const PREVIEW_RATIO = 1.5;

async function errorMessage(res: Response, fallback: string) {
  const body = await res.json().catch(() => ({}));
  return typeof body.error === "string" ? body.error : fallback;
}

export function SiteImageCard({ slot: initial }: { slot: SiteImageSlot }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [slot, setSlot] = useState(initial);
  const [alt, setAlt] = useState(initial.override?.alt ?? "");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  // A save elsewhere (the same slot shown in another section) refreshes the page.
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setSlot(initial);
    setAlt(initial.override?.alt ?? "");
  }

  const busy = status !== "idle" && status !== "done";
  const custom = slot.override !== null;
  const ratio = aspectRatio(slot.aspect);
  const altChanged = custom && alt.trim() !== (slot.override?.alt ?? "");

  function applied(next: SiteImageSlot) {
    setSlot(next);
    setSeen(next);
    setAlt(next.override?.alt ?? "");
    setStatus("done");
    setTimeout(() => setStatus((s) => (s === "done" ? "idle" : s)), 1500);
    router.refresh();
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setStatus("uploading");
    setError(null);
    setWarning(null);
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`/api/site-images/${slot.key}`, { method: "POST", body: formData });
    if (!res.ok) {
      setError(await errorMessage(res, "Upload failed"));
      setStatus("idle");
      return;
    }
    const data = await res.json();
    setWarning(data.warning ?? null);
    applied(data.slot);
  }

  async function saveAlt() {
    setStatus("saving-alt");
    setError(null);
    const res = await fetch(`/api/site-images/${slot.key}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alt }),
    });
    if (!res.ok) {
      setError(await errorMessage(res, "Couldn't save the alt text"));
      setStatus("idle");
      return;
    }
    applied((await res.json()).slot);
  }

  async function reset() {
    if (!confirm(`Put the website's original photo back for "${slot.label}"? Your uploaded photo will be deleted.`)) return;
    setStatus("resetting");
    setError(null);
    setWarning(null);
    const res = await fetch(`/api/site-images/${slot.key}`, { method: "DELETE" });
    if (!res.ok) {
      setError(await errorMessage(res, "Couldn't reset the image"));
      setStatus("idle");
      return;
    }
    applied((await res.json()).slot);
  }

  const updated = slot.override
    ? new Date(slot.override.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : null;

  return (
    <article className="flex w-full flex-col overflow-hidden rounded-xl border border-line bg-white">
      <div className="relative flex h-56 items-center justify-center bg-canvas p-3">
        <div
          className={`relative overflow-hidden rounded-md bg-brand-100 shadow-sm ${ratio >= PREVIEW_RATIO ? "w-full" : "h-full"}`}
          style={{ aspectRatio: ratio }}
        >
          {slot.currentUrl ? (
            // Defaults live on the website's domain, which next/image isn't allowed to load.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumbnailUrl(slot.currentUrl)}
              alt={slot.override?.alt || slot.alt || ""}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-brand-200 to-brand-500 p-2 text-center text-[11px] font-medium text-white">
              <ImageIcon size={22} weight="regular" aria-hidden="true" />
              No photo yet
            </div>
          )}
          {busy && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/60">
              <CircleNotch size={24} weight="bold" className="animate-spin text-brand-700" aria-hidden="true" />
            </div>
          )}
        </div>
        <span
          className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-semibold shadow-sm ${
            custom ? "bg-brand-600 text-white" : "bg-white/95 text-ink"
          }`}
        >
          {custom ? "Custom" : "Default"}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-3.5">
        <div>
          <h4 className="text-[15px] font-bold text-ink">{slot.label}</h4>
          <p className="mt-1 text-sm text-ink-soft">{slot.description}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <span className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line px-2 text-xs font-medium text-ink">
            <Crop size={13} weight="bold" className="text-ink-soft" aria-hidden="true" />
            {slot.aspect}
          </span>
          <span className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line px-2 text-xs font-medium text-ink">
            <Ruler size={13} weight="bold" className="text-ink-soft" aria-hidden="true" />
            {slot.minWidth}px+ wide
          </span>
        </div>

        {updated && (
          <p className="text-xs text-ink-soft">
            Changed {updated}
            {slot.override?.updatedBy && <> by {slot.override.updatedBy}</>}
          </p>
        )}

        {custom && slot.usesAlt && (
          <div>
            <div className="flex gap-2">
              <AltTextInput value={alt} onChange={setAlt} id={`alt-${slot.key}`} />
              <button
                type="button"
                onClick={saveAlt}
                disabled={!altChanged || busy}
                className="flex-none rounded-md border border-line px-3 text-xs font-semibold text-ink transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {status === "saving-alt" ? "Saving…" : "Save"}
              </button>
            </div>
            <p className="mt-1 text-xs text-ink-soft">
              Read aloud by screen readers. Left blank, the site uses: &ldquo;{slot.alt}&rdquo;
            </p>
          </div>
        )}

        {warning && (
          <p className="flex gap-1.5 rounded-md bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
            <Warning size={14} weight="bold" className="mt-px flex-none text-amber-600" aria-hidden="true" />
            {warning}
          </p>
        )}
        {error && (
          <p role="alert" className="text-xs text-red-600">
            {error}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
          <input ref={fileInputRef} type="file" accept={IMAGE_ACCEPT} onChange={handleFile} disabled={busy} className="hidden" />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-sm font-semibold text-white transition-all hover:bg-brand-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {status === "uploading" ? (
              <CircleNotch size={15} weight="bold" className="animate-spin" aria-hidden="true" />
            ) : status === "done" ? (
              <Check size={15} weight="bold" aria-hidden="true" />
            ) : (
              <UploadSimple size={15} weight="bold" aria-hidden="true" />
            )}
            {status === "uploading" ? "Uploading…" : status === "done" ? "Saved" : "Replace photo"}
          </button>
          {custom && (
            <button
              type="button"
              onClick={reset}
              disabled={busy}
              className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-ink-soft transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <ArrowCounterClockwise size={15} weight="bold" aria-hidden="true" />
              {status === "resetting" ? "Resetting…" : "Reset to default"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
