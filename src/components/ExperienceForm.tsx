"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, CircleNotch } from "@phosphor-icons/react";
import {
  STATES,
  DURATIONS,
  DIFFICULTIES,
  AGE_GROUPS,
  TRANSPORT_OPTIONS,
  FOOD_OPTIONS,
} from "@/lib/experience-options";
import { emptyExperiencePayload, type ExperiencePayload } from "@/lib/experience-payload";
import { slugify } from "@/lib/journey-payload";
import { TagInput } from "@/components/TagInput";
import { CheckboxGroup } from "@/components/CheckboxGroup";
import { ContactListEditor } from "@/components/ContactListEditor";
import { ImageUploader } from "@/components/ImageUploader";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-neutral-700">{label}</label>
      {children}
    </div>
  );
}

const inputClass =
  "w-full rounded-md border border-neutral-300 px-3 py-2 text-sm outline-none transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20";

type SubmitStatus = "idle" | "submitting" | "complete";

export function ExperienceForm({
  experienceId,
  initialValue,
}: {
  experienceId?: string;
  initialValue?: ExperiencePayload;
}) {
  const router = useRouter();
  const [form, setForm] = useState<ExperiencePayload>(initialValue ?? emptyExperiencePayload());
  // Until someone edits the slug by hand, it follows the name.
  const [slugTouched, setSlugTouched] = useState(Boolean(initialValue?.slug));
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof ExperiencePayload>(key: K, value: ExperiencePayload[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setError(null);

    const url = experienceId ? `/api/experiences/${experienceId}` : "/api/experiences";
    const method = experienceId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, slug: form.slug || slugify(form.name) }),
    });

    if (res.ok) {
      setStatus("complete");
      await new Promise((resolve) => setTimeout(resolve, 500));
      router.push("/dashboard");
      router.refresh();
    } else {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Something went wrong. Please try again.");
      setStatus("idle");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Identity
        </h2>
        <Field label="Name">
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                name: e.target.value,
                slug: slugTouched ? prev.slug : slugify(e.target.value),
              }))
            }
            className={inputClass}
          />
        </Field>
        <Field label="URL slug">
          <input
            type="text"
            value={form.slug}
            onChange={(e) => {
              setSlugTouched(true);
              set("slug", e.target.value);
            }}
            onBlur={() => set("slug", slugify(form.slug || form.name))}
            className={inputClass}
          />
          <p className="mt-1 text-xs text-ink-soft">
            Public link: /journeys/{form.slug || "…"}. Changing it breaks links already shared.
          </p>
        </Field>

        <ImageUploader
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

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="State">
            <select
              required
              value={form.state}
              onChange={(e) => set("state", e.target.value)}
              className={inputClass}
            >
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
            <input
              type="text"
              value={form.district}
              onChange={(e) => set("district", e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        <TagInput
          label="Experience type"
          values={form.experienceType}
          onChange={(v) => set("experienceType", v)}
          placeholder="e.g. Wildlife & Safari"
        />
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Description
        </h2>
        <Field label="Description">
          <textarea
            rows={5}
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder="What the experience is, what guests will see and do, and what makes it special."
            className={inputClass}
          />
        </Field>
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">Effort</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Duration">
            <select
              required
              value={form.duration}
              onChange={(e) => set("duration", e.target.value)}
              className={inputClass}
            >
              <option value="" disabled>
                Select duration
              </option>
              {DURATIONS.map((duration) => (
                <option key={duration} value={duration}>
                  {duration}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Difficulty">
            <select
              required
              value={form.difficulty}
              onChange={(e) => set("difficulty", e.target.value)}
              className={inputClass}
            >
              <option value="" disabled>
                Select difficulty
              </option>
              {DIFFICULTIES.map((difficulty) => (
                <option key={difficulty} value={difficulty}>
                  {difficulty}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <CheckboxGroup
          label="Age group"
          options={AGE_GROUPS}
          values={form.ageGroup}
          onChange={(v) => set("ageGroup", v)}
        />
        <TagInput
          label="Ideal season"
          values={form.idealSeason}
          onChange={(v) => set("idealSeason", v)}
          placeholder="e.g. Winter (Dec-Feb)"
        />
        <TagInput
          label="Challenges"
          values={form.challenges}
          onChange={(v) => set("challenges", v)}
          placeholder="e.g. Limited mobile network"
        />
        <Field label="Challenges note">
          <textarea
            rows={2}
            value={form.challengesNote}
            onChange={(e) => set("challengesNote", e.target.value)}
            className={inputClass}
          />
        </Field>
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Logistics
        </h2>
        <CheckboxGroup
          label="Transport option"
          options={TRANSPORT_OPTIONS}
          values={form.transportOption}
          onChange={(v) => set("transportOption", v)}
        />
        <TagInput
          label="Stay option"
          values={form.stayOption}
          onChange={(v) => set("stayOption", v)}
          placeholder="e.g. Eco lodge"
        />
        <CheckboxGroup
          label="Food option"
          options={FOOD_OPTIONS}
          values={form.foodOption}
          onChange={(v) => set("foodOption", v)}
        />
        <TagInput
          label="Ideal for"
          values={form.idealFor}
          onChange={(v) => set("idealFor", v)}
          placeholder="e.g. Families"
        />
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Contacts
        </h2>
        <ContactListEditor
          label="Hotel contacts"
          contacts={form.hotelContacts}
          onChange={(v) => set("hotelContacts", v)}
        />
        <ContactListEditor
          label="Homestay contacts"
          contacts={form.homestayContacts}
          onChange={(v) => set("homestayContacts", v)}
        />
        <ContactListEditor
          label="Cab contacts"
          contacts={form.cabContacts}
          onChange={(v) => set("cabContacts", v)}
        />
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">
          Sales & operations
        </h2>
        <Field label="Sales pointers">
          <textarea
            rows={3}
            value={form.salesPointers}
            onChange={(e) => set("salesPointers", e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Operation pointers">
          <textarea
            rows={3}
            value={form.operationPointers}
            onChange={(e) => set("operationPointers", e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Nearby experiences">
          <textarea
            rows={2}
            value={form.nearbyExperiences}
            onChange={(e) => set("nearbyExperiences", e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Notes">
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            className={inputClass}
          />
        </Field>
        <TagInput label="Tags" values={form.tags} onChange={(v) => set("tags", v)} />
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
          {status === "submitting" && (
            <CircleNotch size={16} weight="bold" className="animate-spin" aria-hidden="true" />
          )}
          {status === "complete" && <Check size={16} weight="bold" aria-hidden="true" />}
          {status === "submitting"
            ? "Saving…"
            : status === "complete"
              ? "Saved"
              : experienceId
                ? "Save changes"
                : "Add experience"}
        </button>
        <button
          type="button"
          onClick={() => router.push("/dashboard")}
          disabled={status !== "idle"}
          className="rounded px-2 py-1 text-sm font-medium text-neutral-500 transition-colors hover:text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 disabled:cursor-not-allowed disabled:opacity-70"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
