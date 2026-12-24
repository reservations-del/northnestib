"use client";

import { Plus, X } from "@phosphor-icons/react";
import { emptyContact, type ContactEntry } from "@/lib/experience-options";

export function ContactListEditor({
  label,
  contacts,
  onChange,
}: {
  label: string;
  contacts: ContactEntry[];
  onChange: (contacts: ContactEntry[]) => void;
}) {
  function update(index: number, patch: Partial<ContactEntry>) {
    onChange(contacts.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  function remove(index: number) {
    onChange(contacts.filter((_, i) => i !== index));
  }

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label className="block text-sm font-medium text-neutral-700">{label}</label>
        <button
          type="button"
          onClick={() => onChange([...contacts, emptyContact()])}
          className="flex items-center gap-1 rounded px-1 py-0.5 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
        >
          <Plus size={12} weight="bold" aria-hidden="true" />
          Add contact
        </button>
      </div>
      <div className="space-y-2">
        {contacts.map((contact, index) => (
          <div
            key={index}
            className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 sm:flex sm:flex-wrap"
          >
            <input
              type="text"
              placeholder="Name"
              aria-label="Contact name"
              value={contact.name}
              onChange={(e) => update(index, { name: e.target.value })}
              className="min-w-0 flex-1 rounded-md sm:min-w-[10ch] border border-neutral-300 px-2 py-1.5 text-sm"
            />
            <input
              type="text"
              placeholder="Phone"
              aria-label="Contact phone"
              value={contact.phone}
              onChange={(e) => update(index, { phone: e.target.value })}
              className="min-w-0 rounded-md sm:w-36 border border-neutral-300 px-2 py-1.5 text-sm"
            />
            <input
              type="text"
              placeholder="Note"
              aria-label="Contact note"
              value={contact.note}
              onChange={(e) => update(index, { note: e.target.value })}
              className="order-last col-span-3 min-w-[10ch] flex-1 rounded-md sm:order-none border border-neutral-300 px-2 py-1.5 text-sm"
            />
            <button
              type="button"
              onClick={() => remove(index)}
              className="-m-0.5 rounded p-0.5 text-red-600 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
              aria-label="Remove contact"
            >
              <X size={14} weight="bold" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
