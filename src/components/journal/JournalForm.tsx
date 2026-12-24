"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Markdown, { type Components } from "react-markdown";
import { Check, CircleNotch } from "@phosphor-icons/react";
import { JOURNAL_CATEGORIES, estimateReadMinutes, journalCategoryLabel } from "@/lib/journal-options";
import { emptyJournalPayload, type JournalPayload } from "@/lib/journal-payload";
import { slugify } from "@/lib/journey-payload";
import { TagInput } from "@/components/TagInput";
import { ImageUploader } from "@/components/ImageUploader";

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

// Preview styling for the Markdown body. Raw HTML in the body is not
// rendered (react-markdown's default), here or on the public site.
// `node` (react-markdown's syntax-tree node) is pulled off each element's
// props so it isn't forwarded to the DOM as an attribute.
/* eslint-disable @typescript-eslint/no-unused-vars */
const previewComponents: Components = {
  h2: ({ node: _node, ...props }) => <h2 className="mb-2 mt-6 text-lg font-bold text-ink" {...props} />,
  h3: ({ node: _node, ...props }) => <h3 className="mb-2 mt-5 text-base font-bold text-ink" {...props} />,
  p: ({ node: _node, ...props }) => <p className="mb-3 leading-relaxed" {...props} />,
  ul: ({ node: _node, ...props }) => <ul className="mb-3 list-disc space-y-1 pl-5" {...props} />,
  ol: ({ node: _node, ...props }) => <ol className="mb-3 list-decimal space-y-1 pl-5" {...props} />,
  blockquote: ({ node: _node, ...props }) => (
    <blockquote className="mb-3 border-l-2 border-brand-300 pl-3 italic text-ink-soft" {...props} />
  ),
  a: ({ node: _node, ...props }) => (
    <a className="text-brand-700 underline" target="_blank" rel="noopener noreferrer" {...props} />
  ),
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  img: ({ node: _node, ...props }) => <img className="my-3 rounded-lg" {...props} />,
  hr: () => <hr className="my-5 border-line" />,
};
/* eslint-enable @typescript-eslint/no-unused-vars */

type SubmitStatus = "idle" | "submitting" | "complete";

export function JournalForm({ postId, initialValue }: { postId?: string; initialValue?: JournalPayload }) {
  const router = useRouter();
  const initial = initialValue ?? emptyJournalPayload();
  const [form, setForm] = useState<JournalPayload>(initial);
  // Until someone edits the slug by hand, it follows the title.
  const [slugTouched, setSlugTouched] = useState(Boolean(initialValue?.slug));
  const [preview, setPreview] = useState(false);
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

  function set<K extends keyof JournalPayload>(key: K, value: JournalPayload[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  const estimatedMinutes = estimateReadMinutes(form.body);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setError(null);

    const res = await fetch(postId ? `/api/journal/${postId}` : "/api/journal", {
      method: postId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, slug: form.slug || slugify(form.title) }),
    });

    if (res.ok) {
      setStatus("complete");
      await new Promise((resolve) => setTimeout(resolve, 500));
      router.push("/dashboard/journal");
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
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Article</h2>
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
        <Field label="Slug" hint={`Public URL: /journal/${form.slug || "…"}`}>
          <input
            type="text"
            value={form.slug}
            onChange={(e) => {
              setSlugTouched(true);
              set("slug", e.target.value);
            }}
            onBlur={() => set("slug", slugify(form.slug || form.title))}
            className={inputClass}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category">
            <select
              required
              value={form.category}
              onChange={(e) => set("category", e.target.value)}
              className={inputClass}
            >
              <option value="" disabled>
                Select a category
              </option>
              {JOURNAL_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Display label" hint="Optional, e.g. “Destinations · Guide”">
            <input
              type="text"
              value={form.label}
              placeholder={form.category ? journalCategoryLabel(form.category) : ""}
              onChange={(e) => set("label", e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="Excerpt" hint="One or two sentences for the card and the search snippet">
          <textarea
            rows={2}
            value={form.excerpt}
            onChange={(e) => set("excerpt", e.target.value)}
            className={inputClass}
          />
        </Field>

        <ImageUploader
          folder="journal"
          imageUrl={form.coverImageUrl}
          hint="Banner on the article page and the card image"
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
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Body</h2>
          <div className="flex items-center gap-1 rounded-lg bg-canvas p-1" role="group" aria-label="Body view">
            {[
              { value: false, label: "Write" },
              { value: true, label: "Preview" },
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                aria-pressed={preview === tab.value}
                onClick={() => setPreview(tab.value)}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  preview === tab.value ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        {preview ? (
          <div className="min-h-[320px] rounded-md border border-neutral-300 px-4 py-3 text-sm text-ink">
            {form.body.trim() ? (
              <Markdown components={previewComponents}>{form.body}</Markdown>
            ) : (
              <p className="text-ink-soft">Nothing written yet.</p>
            )}
          </div>
        ) : (
          <textarea
            rows={18}
            value={form.body}
            onChange={(e) => set("body", e.target.value)}
            placeholder={"Write in Markdown.\n\n## A section heading\n\nA paragraph, with **bold**, *italics* and [links](https://…).\n\n- A list item\n\n> A pull quote"}
            className={`${inputClass} font-mono leading-relaxed`}
          />
        )}
        <p className="text-xs text-ink-soft">
          Markdown: <code>##</code> headings, <code>**bold**</code>, <code>*italic*</code>,{" "}
          <code>[link](url)</code>, <code>- lists</code>, <code>&gt; quotes</code>,{" "}
          <code>![alt](image-url)</code>. {estimatedMinutes > 0 && `About ${estimatedMinutes} min read.`}
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Byline</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Author">
            <input
              type="text"
              value={form.author}
              onChange={(e) => set("author", e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Date" hint="Blank = the day it's published">
            <input
              type="date"
              value={form.publishedAt}
              onChange={(e) => set("publishedAt", e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Read time (min)" hint="0 = work it out from the body">
            <input
              type="number"
              min={0}
              max={240}
              value={form.readMinutes}
              onChange={(e) => set("readMinutes", Math.max(0, Math.trunc(Number(e.target.value) || 0)))}
              className={inputClass}
            />
          </Field>
        </div>
        <TagInput label="Tags" values={form.tags} onChange={(v) => set("tags", v)} placeholder="e.g. Meghalaya" />
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Internal</h2>
        <Field label="Notes" hint="Editorial notes, never shown on the public site">
          <textarea rows={3} value={form.notes} onChange={(e) => set("notes", e.target.value)} className={inputClass} />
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
              {form.published && !form.body.trim() && " The body is empty, so the site will show a “being written” note."}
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
            <span className="block text-sm font-semibold text-ink">Featured</span>
            <span className="block text-xs text-ink-soft">
              The big card at the top of /journal. Featuring this un-features any other article.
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
              : postId
                ? "Save changes"
                : "Add article"}
        </button>
        <button
          type="button"
          onClick={() => {
            if (dirty && !window.confirm("Discard your unsaved changes?")) return;
            router.push("/dashboard/journal");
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
