"use client";

import { useState, type KeyboardEvent } from "react";
import { X } from "@phosphor-icons/react";

export function TagInput({
  label,
  values,
  onChange,
  placeholder,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState("");

  function commit() {
    const value = draft.trim();
    if (value && !values.includes(value)) {
      onChange([...values, value]);
    }
    setDraft("");
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commit();
    } else if (e.key === "Backspace" && draft === "" && values.length > 0) {
      onChange(values.slice(0, -1));
    }
  }

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-neutral-700">{label}</label>
      <div className="flex flex-wrap items-center gap-2 rounded-md border border-neutral-300 p-2">
        {values.map((value) => (
          <span
            key={value}
            className="flex items-center gap-1 rounded bg-brand-50 px-2 py-1 text-xs text-brand-800"
          >
            {value}
            <button
              type="button"
              onClick={() => onChange(values.filter((v) => v !== value))}
              className="-m-0.5 rounded p-0.5 text-brand-600 transition-colors hover:bg-brand-100 hover:text-brand-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              aria-label={`Remove ${value}`}
            >
              <X size={12} weight="bold" aria-hidden="true" />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={commit}
          placeholder={placeholder ?? "Type and press Enter"}
          className="min-w-[10ch] flex-1 border-none text-sm outline-none"
        />
      </div>
    </div>
  );
}
