"use client";

import Image from "next/image";
import Link from "next/link";
import { CalendarBlank, Clock, Image as ImageIcon, MapPin, PencilSimple, Tag } from "@phosphor-icons/react";
import { DeleteExperienceButton } from "@/components/DeleteExperienceButton";

export type ExperienceCardData = {
  id: string;
  name: string;
  state: string;
  district: string | null;
  duration: string;
  difficulty: string;
  experienceType: string[];
  coverImageUrl: string | null;
  updatedAt: string;
};

const difficultyDot: Record<string, string> = {
  Easy: "bg-brand-500",
  "Easy to Moderate": "bg-brand-500",
  Moderate: "bg-amber-500",
  "Moderate to Challenging": "bg-amber-500",
  Challenging: "bg-red-500",
  Extreme: "bg-red-600",
};

function Chip({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-white px-2 text-xs font-medium text-ink">
      <span className="text-ink-soft">{icon}</span>
      {children}
    </span>
  );
}

export function ExperienceCard({ experience }: { experience: ExperienceCardData }) {
  const types = experience.experienceType;
  const shownTypes = types.slice(0, 2);
  const extraTypes = types.length - shownTypes.length;
  const updated = new Date(experience.updatedAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <article className="group flex gap-3 rounded-xl border border-line bg-white p-3 sm:gap-4 sm:p-3.5 transition-shadow hover:shadow-[0_8px_30px_-18px_rgba(34,51,31,0.35)]">
      <div className="relative h-[84px] w-[84px] flex-none overflow-hidden rounded-lg bg-brand-50 sm:h-[112px] sm:w-[140px]">
        {experience.coverImageUrl ? (
          <Image
            src={experience.coverImageUrl}
            alt=""
            fill
            sizes="(min-width: 640px) 140px, 84px"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-brand-300">
            <ImageIcon size={28} weight="regular" aria-hidden="true" />
          </div>
        )}
        <span className="absolute left-1.5 top-1.5 inline-flex max-w-[calc(100%-0.75rem)] items-center gap-1.5 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-semibold text-ink shadow-sm sm:left-2 sm:top-2">
          <span
            className={`h-1.5 w-1.5 flex-none rounded-full ${difficultyDot[experience.difficulty] ?? "bg-neutral-400"}`}
            aria-hidden="true"
          />
          <span className="truncate">{experience.difficulty}</span>
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div className="min-w-0">
          <Link
            href={`/dashboard/${experience.id}/edit`}
            className="block truncate text-[15px] font-bold text-ink transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:underline"
          >
            {experience.name}
          </Link>
          <p className="mt-1 flex items-center gap-1 truncate text-sm text-ink-soft">
            <MapPin size={14} weight="regular" className="flex-none" aria-hidden="true" />
            {[experience.district, experience.state].filter(Boolean).join(", ")}
          </p>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:mt-3 sm:gap-2">
          <Chip icon={<Clock size={13} weight="bold" aria-hidden="true" />}>{experience.duration}</Chip>
          {shownTypes.map((type) => (
            <Chip key={type} icon={<Tag size={13} weight="bold" aria-hidden="true" />}>
              {type}
            </Chip>
          ))}
          {extraTypes > 0 && (
            <span className="inline-flex h-7 items-center rounded-md border border-dashed border-line px-2 text-xs font-medium text-ink-soft">
              +{extraTypes}
            </span>
          )}
          <Chip icon={<CalendarBlank size={13} weight="bold" aria-hidden="true" />}>{updated}</Chip>
        </div>
      </div>

      <div className="flex flex-none flex-col items-center gap-1 self-start">
        <Link
          href={`/dashboard/${experience.id}/edit`}
          aria-label={`Edit ${experience.name}`}
          title="Edit"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft transition-all hover:bg-brand-50 hover:text-brand-700 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <PencilSimple size={18} weight="regular" aria-hidden="true" />
        </Link>
        <DeleteExperienceButton id={experience.id} name={experience.name} />
      </div>
    </article>
  );
}
