"use client";

import { useRef } from "react";
import { ArrowCounterClockwise, ArrowUUpLeft, LinkSimple, TextB, TextItalic, Warning } from "@phosphor-icons/react";
import { isStale, listItems, normalizeValue, parseRich, type TextField } from "@/lib/site-text-fields";

// One field's editor, chosen by `kind` (uness/dashboard/TEXT_ARCHITECTURE.md §9.3).

const KIND_LABEL: Record<TextField["kind"], string> = {
  line: "Single line",
  text: "Paragraph",
  rich: "Formatted",
  list: "One per line",
  markdown: "Markdown",
  toggle: "Show / hide",
};

const INPUT =
  "w-full rounded-lg border bg-white px-3 text-sm text-ink focus:outline-none focus:ring-2 disabled:bg-canvas";

function RichPreview({ value }: { value: string }) {
  return (
    <div className="rounded-lg bg-canvas px-3 py-2 text-sm text-ink">
      {parseRich(value).map((line, i) => (
        <span key={i}>
          {i > 0 && <br />}
          {line.map((span, j) =>
            span.href ? (
              <span key={j} className="text-brand-700 underline" title={span.href}>
                {span.text}
              </span>
            ) : span.accent ? (
              <em key={j} className="font-serif text-[#a8823a]">
                {span.text}
              </em>
            ) : span.strong ? (
              <strong key={j}>{span.text}</strong>
            ) : (
              <span key={j}>{span.text}</span>
            ),
          )}
        </span>
      ))}
    </div>
  );
}

function ToolButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="flex h-7 items-center gap-1 rounded-md px-2 text-xs font-semibold text-ink-soft transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
    >
      {children}
    </button>
  );
}

export function TextFieldEditor({
  field,
  value,
  pending,
  resetting,
  error,
  onChange,
  onReset,
}: {
  field: TextField;
  value: string;
  pending: boolean;
  resetting: boolean;
  error: string | null;
  onChange: (value: string) => void;
  onReset: (on: boolean) => void;
}) {
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const id = `text-${field.key}`;
  const multiline = field.kind === "rich" || field.kind === "list" || field.kind === "markdown";
  const length = normalizeValue(field, value).length;
  const items = field.kind === "list" ? listItems(value).length : 0;

  // line / text refuse line breaks (§6): typed or pasted ones become spaces.
  const set = (v: string) => onChange(multiline ? v : v.replace(/\r?\n/g, " "));

  // Wraps the selection (or inserts at the cursor) and keeps it selected.
  function wrap(before: string, after = "", placeholder = "") {
    const el = ref.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const inner = value.slice(start, end) || placeholder;
    set(value.slice(0, start) + before + inner + after + value.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + inner.length);
    });
  }

  const status = resetting
    ? { text: "Will reset", cls: "bg-amber-100 text-amber-900" }
    : pending
      ? { text: "Unsaved", cls: "bg-amber-100 text-amber-900" }
      : field.override
        ? { text: "Custom", cls: "bg-brand-600 text-white" }
        : { text: "Default", cls: "bg-canvas text-ink-soft" };

  const updated = field.override
    ? new Date(field.override.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : null;

  const border = error
    ? "border-red-400 focus:border-red-500 focus:ring-red-100"
    : "border-line focus:border-brand-500 focus:ring-brand-200";

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          {field.label}
        </label>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${status.cls}`}
          title={
            field.override
              ? `Changed ${updated}${field.override.updatedBy ? ` by ${field.override.updatedBy}` : ""}`
              : undefined
          }
        >
          {status.text}
        </span>
        <span className="text-[11px] text-ink-soft">{KIND_LABEL[field.kind]}</span>
        {field.optional && <span className="text-[11px] text-ink-soft">· may be left empty</span>}
        {field.kind !== "toggle" && (
          <span className={`ml-auto text-[11px] tabular-nums ${length > field.max ? "font-semibold text-red-600" : "text-ink-soft"}`}>
            {length} / {field.max}
          </span>
        )}
      </div>

      {field.kind === "rich" && (
        <div className="mb-1 flex flex-wrap gap-0.5">
          <ToolButton label="Accent (gold italic)" onClick={() => wrap("*", "*", "words")}>
            <TextItalic size={14} weight="bold" aria-hidden="true" /> Accent
          </ToolButton>
          <ToolButton label="Bold" onClick={() => wrap("**", "**", "words")}>
            <TextB size={14} weight="bold" aria-hidden="true" /> Bold
          </ToolButton>
          <ToolButton label="Link" onClick={() => wrap("[", "](/)", "label")}>
            <LinkSimple size={14} weight="bold" aria-hidden="true" /> Link
          </ToolButton>
        </div>
      )}

      {field.kind === "toggle" ? (
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={value === "show"}
          onClick={() => onChange(value === "show" ? "hide" : "show")}
          className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold text-ink hover:border-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <span className={`relative h-5 w-9 rounded-full transition-colors ${value === "show" ? "bg-brand-600" : "bg-line"}`}>
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${value === "show" ? "left-[18px]" : "left-0.5"}`}
            />
          </span>
          {value === "show" ? "Shown on the site" : "Hidden from the site"}
        </button>
      ) : field.kind === "line" ? (
        <input
          ref={ref}
          id={id}
          type={field.format === "email" ? "email" : "text"}
          value={value}
          onChange={(e) => set(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${INPUT} ${border} h-10`}
        />
      ) : (
        <textarea
          ref={ref}
          id={id}
          value={value}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (!multiline && e.key === "Enter") e.preventDefault();
          }}
          rows={field.kind === "markdown" ? 6 : field.kind === "list" ? 4 : 2}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${INPUT} ${border} field-sizing-content min-h-16 py-2 leading-relaxed ${
            field.kind === "markdown" || field.kind === "list" ? "font-mono text-[13px]" : ""
          }`}
        />
      )}

      {field.kind === "rich" && value.trim() && (
        <div className="mt-1.5">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-soft">Preview</p>
          <RichPreview value={value} />
        </div>
      )}

      {field.vars && field.vars.length > 0 && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1 text-xs text-ink-soft">
          Insert:
          {field.vars.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => wrap(`{${v}}`)}
              className="rounded-md border border-line bg-white px-1.5 py-0.5 font-mono text-[11px] text-ink hover:border-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {`{${v}}`}
            </button>
          ))}
          <span>replaced by the site when the page is shown.</span>
        </div>
      )}

      {field.kind === "list" && field.count && (
        <p className={`mt-1 text-xs ${items === field.count ? "text-ink-soft" : "font-semibold text-amber-700"}`}>
          {items} of {field.count} items
        </p>
      )}

      {field.help && <p className="mt-1 text-xs text-ink-soft">{field.help}</p>}

      {isStale(field) && !pending && (
        <p className="mt-1.5 flex gap-1.5 rounded-md bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
          <Warning size={14} weight="bold" className="mt-px flex-none text-amber-600" aria-hidden="true" />
          Saved text no longer fits this field. Showing the default.
        </p>
      )}

      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}

      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {resetting ? (
          <button
            type="button"
            onClick={() => onReset(false)}
            className="inline-flex items-center gap-1 font-medium text-ink-soft hover:text-ink focus-visible:outline-none focus-visible:underline"
          >
            <ArrowUUpLeft size={13} weight="bold" aria-hidden="true" />
            Keep custom text
          </button>
        ) : (
          field.override && (
            <button
              type="button"
              onClick={() => onReset(true)}
              className="inline-flex items-center gap-1 font-medium text-ink-soft hover:text-red-700 focus-visible:outline-none focus-visible:underline"
            >
              <ArrowCounterClockwise size={13} weight="bold" aria-hidden="true" />
              Reset to default
            </button>
          )
        )}
        {pending && !resetting && (
          <button
            type="button"
            onClick={() => onReset(false)}
            className="inline-flex items-center gap-1 font-medium text-ink-soft hover:text-ink focus-visible:outline-none focus-visible:underline"
          >
            <ArrowUUpLeft size={13} weight="bold" aria-hidden="true" />
            Undo edit
          </button>
        )}
        {value !== field.default && !resetting && (
          <details className="w-full text-ink-soft">
            <summary className="cursor-pointer select-none font-medium hover:text-ink">View default</summary>
            <p className="mt-1 whitespace-pre-wrap rounded-md bg-canvas px-2.5 py-2 text-ink">{field.default}</p>
          </details>
        )}
      </div>
    </div>
  );
}
