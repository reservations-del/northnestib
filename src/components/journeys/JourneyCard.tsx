import Image from "next/image";
import Link from "next/link";
import { CalendarBlank, House, Image as ImageIcon, MapPin, Moon, PencilSimple, Path } from "@phosphor-icons/react/ssr";
import { DeleteExperienceButton } from "@/components/DeleteExperienceButton";

export type JourneyCardData = {
  id: string;
  title: string;
  route: string;
  states: string[];
  days: number;
  nights: number;
  season: string;
  published: boolean;
  featured: boolean;
  coverImageUrl: string | null;
  dayImages: number;
  updatedAt: string;
};

function Chip({ icon, children, tone = "plain" }: { icon: React.ReactNode; children: React.ReactNode; tone?: "plain" | "warn" }) {
  return (
    <span
      className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium ${
        tone === "warn" ? "border-dashed border-amber-400 text-amber-800" : "border-line bg-white text-ink"
      }`}
    >
      <span className={tone === "warn" ? "text-amber-600" : "text-ink-soft"}>{icon}</span>
      {children}
    </span>
  );
}

export function JourneyCard({ journey, orderControls }: { journey: JourneyCardData; orderControls?: React.ReactNode }) {
  const editHref = `/dashboard/journeys/${journey.id}/edit`;
  const updated = new Date(journey.updatedAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const imagesDone = journey.dayImages === journey.days;

  return (
    <article className="group flex gap-3 rounded-xl border border-line bg-white p-3 sm:gap-4 sm:p-3.5 transition-shadow hover:shadow-[0_8px_30px_-18px_rgba(34,51,31,0.35)]">
      <div className="relative h-[84px] w-[84px] flex-none overflow-hidden rounded-lg bg-brand-50 sm:h-[112px] sm:w-[140px]">
        {journey.coverImageUrl ? (
          <Image src={journey.coverImageUrl} alt="" fill sizes="(min-width: 640px) 140px, 84px" className="object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-brand-300">
            <ImageIcon size={28} weight="regular" aria-hidden="true" />
          </div>
        )}
        <span
          className={`absolute left-1.5 top-1.5 rounded-full px-2 py-0.5 sm:left-2 sm:top-2 text-[11px] font-semibold shadow-sm ${
            journey.published ? "bg-brand-600 text-white" : "bg-white/95 text-ink"
          }`}
        >
          {journey.published ? "Published" : "Draft"}
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div className="min-w-0">
          <Link
            href={editHref}
            className="block truncate text-[15px] font-bold text-ink transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:underline"
          >
            {journey.title}
          </Link>
          <p className="mt-1 flex items-center gap-1 truncate text-sm text-ink-soft">
            <Path size={14} weight="regular" className="flex-none" aria-hidden="true" />
            {journey.route || "No route set"}
          </p>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:mt-3 sm:gap-2">
          {journey.featured && (
            <Chip icon={<House size={13} weight="fill" aria-hidden="true" />}>
              {journey.published ? "On homepage" : "Homepage (once published)"}
            </Chip>
          )}
          <Chip icon={<Moon size={13} weight="bold" aria-hidden="true" />}>
            {journey.days} days / {journey.nights} nights
          </Chip>
          {journey.states.length > 0 && (
            <Chip icon={<MapPin size={13} weight="bold" aria-hidden="true" />}>{journey.states.join(", ")}</Chip>
          )}
          <Chip tone={imagesDone ? "plain" : "warn"} icon={<ImageIcon size={13} weight="bold" aria-hidden="true" />}>
            {journey.dayImages}/{journey.days} day images
          </Chip>
          <Chip icon={<CalendarBlank size={13} weight="bold" aria-hidden="true" />}>{updated}</Chip>
        </div>
      </div>

      <div className="flex flex-none flex-col items-center gap-1 self-start">
        <Link
          href={editHref}
          aria-label={`Edit ${journey.title}`}
          title="Edit"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft transition-all hover:bg-brand-50 hover:text-brand-700 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <PencilSimple size={18} weight="regular" aria-hidden="true" />
        </Link>
        <DeleteExperienceButton id={journey.id} name={journey.title} resource="journeys" />
        {orderControls}
      </div>
    </article>
  );
}
