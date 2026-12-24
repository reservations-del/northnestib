"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CircleNotch, FloppyDisk, MagnifyingGlass, WarningCircle } from "@phosphor-icons/react";
import { sectionAnchor } from "@/lib/site-image-sections";
import {
  groupSections,
  normalizeValue,
  validateValue,
  type TextBlock,
  type TextChange,
  type TextField,
} from "@/lib/site-text-fields";
import { TextFieldEditor } from "@/components/site-text/TextFieldEditor";

// One website page's copy (uness/dashboard/TEXT_ARCHITECTURE.md §9). Edits
// stay local until Save, which sends every changed field in one
// all-or-nothing request; a rejected save keeps every edit and shows the
// website's message under each failing field.

type Drafts = Record<string, string>;

function matches(field: TextField, query: string) {
  return [field.label, field.section, field.item ?? "", field.value, field.key].some((s) =>
    s.toLowerCase().includes(query),
  );
}

// Runs of consecutive cards share a grid; plain fields stay full width.
function chunks(blocks: TextBlock[]) {
  const out: { cards: boolean; blocks: TextBlock[] }[] = [];
  for (const block of blocks) {
    const cards = block.item !== null;
    const last = out.at(-1);
    if (last && last.cards === cards) last.blocks.push(block);
    else out.push({ cards, blocks: [block] });
  }
  return out;
}

export function SiteTextEditor({ fields: initial }: { fields: TextField[] }) {
  const router = useRouter();
  const [fields, setFields] = useState(initial);
  const [drafts, setDrafts] = useState<Drafts>({});
  const [resets, setResets] = useState<Set<string>>(new Set());
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const [query, setQuery] = useState("");

  // A refresh after saving brings a new manifest; adopt it as the baseline.
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setFields(initial);
  }

  const sections = useMemo(() => groupSections(fields), [fields]);

  // Every pending change, with the normalised value the website will store.
  const changes = useMemo(() => {
    const out: { field: TextField; change: TextChange; error: string | null }[] = [];
    for (const field of fields) {
      if (resets.has(field.key)) {
        out.push({ field, change: { key: field.key, reset: true }, error: null });
        continue;
      }
      if (!(field.key in drafts)) continue;
      const value = normalizeValue(field, drafts[field.key]);
      if (value === field.value && !(field.override && field.value !== field.override.value)) continue;
      out.push({ field, change: { key: field.key, value }, error: validateValue(field, value) });
    }
    return out;
  }, [fields, drafts, resets]);

  const dirty = changes.length > 0;
  const clientErrors = Object.fromEntries(changes.filter((c) => c.error).map((c) => [c.field.key, c.error as string]));

  // Unsaved edits: warn before closing the tab or following a link away.
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const click = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (!link || link.getAttribute("href")?.startsWith("#") || link.getAttribute("target") === "_blank") return;
      if (!confirm("You have unsaved text changes. Leave without saving?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", click, true);
    };
  }, [dirty]);

  function clearServerError(key: string) {
    setServerErrors((errs) => {
      if (!(key in errs)) return errs;
      const next = { ...errs };
      delete next[key];
      return next;
    });
  }

  function edit(key: string, value: string) {
    setDrafts((d) => ({ ...d, [key]: value }));
    setResets((r) => {
      if (!r.has(key)) return r;
      const next = new Set(r);
      next.delete(key);
      return next;
    });
    clearServerError(key);
    setBanner(null);
  }

  function markReset(key: string, on: boolean) {
    setResets((r) => {
      const next = new Set(r);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
    setDrafts((d) => {
      const next = { ...d };
      delete next[key];
      return next;
    });
    clearServerError(key);
    setBanner(null);
  }

  function discard() {
    setDrafts({});
    setResets(new Set());
    setServerErrors({});
    setShowErrors(false);
    setBanner(null);
  }

  async function save() {
    setBanner(null);
    if (Object.keys(clientErrors).length > 0) {
      setShowErrors(true);
      const first = changes.find((c) => c.error)?.field.key;
      if (first) document.getElementById(`text-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      setBanner({ tone: "error", text: "Fix the highlighted fields, then save again." });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/site-text", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ changes: changes.map((c) => c.change) }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerErrors(body.errors ?? {});
        setShowErrors(true);
        setBanner({ tone: "error", text: body.error ?? "Couldn't save. Nothing was changed." });
        return;
      }
      const updated = new Map((body.fields as TextField[]).map((f) => [f.key, f]));
      setFields((fs) => fs.map((f) => updated.get(f.key) ?? f));
      setDrafts({});
      setResets(new Set());
      setServerErrors({});
      setShowErrors(false);
      setBanner({ tone: "ok", text: `Saved ${updated.size} ${updated.size === 1 ? "field" : "fields"}. The website shows it on its next page load.` });
      router.refresh();
    } catch {
      setBanner({ tone: "error", text: "Couldn't reach the dashboard server. Your edits are still here." });
    } finally {
      setSaving(false);
    }
  }

  const q = query.trim().toLowerCase();
  const pendingKeys = new Set(changes.map((c) => c.field.key));

  return (
    <div className="pb-24">
      <label className="relative mb-6 block">
        <span className="sr-only">Search this page&apos;s text</span>
        <MagnifyingGlass
          size={16}
          weight="bold"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search labels, sections and text on this page"
          className="h-10 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-sm text-ink placeholder:text-ink-soft/70 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
        />
      </label>

      <div className="space-y-10">
        {sections.map((section) => {
          const blocks = q
            ? section.blocks
                .map((b) => ({ ...b, fields: b.fields.filter((f) => matches(f, q)) }))
                .filter((b) => b.fields.length > 0)
            : section.blocks;
          if (blocks.length === 0) return null;
          return (
            <section
              key={section.id}
              id={sectionAnchor(section.id)}
              aria-labelledby={`${sectionAnchor(section.id)}-title`}
              className="scroll-mt-40 sm:scroll-mt-32 lg:scroll-mt-24"
            >
              <div className="mb-3 border-b border-line pb-2">
                <h3 id={`${sectionAnchor(section.id)}-title`} className="text-base font-bold text-ink">
                  {section.title}
                </h3>
              </div>
              <div className="space-y-4">
                {chunks(blocks).map((chunk, i) =>
                  chunk.cards ? (
                    <div key={i} className="grid gap-4 xl:grid-cols-2">
                      {chunk.blocks.map((block, j) => (
                        <div key={`${block.item}-${j}`} className="rounded-xl border border-line bg-white p-3.5">
                          <h4 className="mb-3 text-sm font-bold text-ink">{block.item}</h4>
                          <div className="space-y-4">
                            {block.fields.map((field) => renderField(field))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div key={i} className="divide-y divide-line rounded-xl border border-line bg-white">
                      {chunk.blocks.flatMap((block) =>
                        block.fields.map((field) => (
                          <div key={field.key} className="p-3.5">
                            {renderField(field)}
                          </div>
                        )),
                      )}
                    </div>
                  ),
                )}
              </div>
            </section>
          );
        })}
        {q && sections.every((s) => s.blocks.every((b) => b.fields.every((f) => !matches(f, q)))) && (
          <p className="rounded-xl border border-dashed border-line bg-white px-4 py-10 text-center text-sm text-ink-soft">
            No text on this page matches &ldquo;{query.trim()}&rdquo;.
          </p>
        )}
      </div>

      {(dirty || banner) && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
            <p
              role={banner?.tone === "error" ? "alert" : "status"}
              className={`flex min-w-0 items-center gap-1.5 text-sm ${
                banner?.tone === "error" ? "text-red-700" : banner?.tone === "ok" ? "text-brand-800" : "text-ink"
              }`}
            >
              {banner?.tone === "error" && <WarningCircle size={16} weight="bold" className="flex-none" aria-hidden="true" />}
              {banner?.text ??
                `${changes.length} unsaved ${changes.length === 1 ? "change" : "changes"}`}
            </p>
            {dirty ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={discard}
                  disabled={saving}
                  className="flex h-9 items-center rounded-lg px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-60"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-sm font-semibold text-white transition-all hover:bg-brand-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {saving ? (
                    <CircleNotch size={15} weight="bold" className="animate-spin" aria-hidden="true" />
                  ) : (
                    <FloppyDisk size={15} weight="bold" aria-hidden="true" />
                  )}
                  {saving ? "Saving…" : `Save ${changes.length} ${changes.length === 1 ? "change" : "changes"}`}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setBanner(null)}
                className="h-9 rounded-lg px-3 text-sm font-medium text-ink-soft hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  function renderField(field: TextField) {
    const key = field.key;
    return (
      <TextFieldEditor
        key={key}
        field={field}
        value={resets.has(key) ? field.default : (drafts[key] ?? field.value)}
        pending={pendingKeys.has(key)}
        resetting={resets.has(key)}
        error={serverErrors[key] ?? (showErrors || key in drafts ? clientErrors[key] : undefined) ?? null}
        onChange={(v) => edit(key, v)}
        onReset={(on) => markReset(key, on)}
      />
    );
  }
}
