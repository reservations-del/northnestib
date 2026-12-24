import Image from "next/image";
import Link from "next/link";
import { Clock, CurrencyInr, Image as ImageIcon, MapPin, MapPinSimpleArea, PencilSimple, Tag } from "@phosphor-icons/react/ssr";
import { DeleteExperienceButton } from "@/components/DeleteExperienceButton";

export type EscapeCardData = {
  id: string;
  name: string;
  state: string;
  district: string | null;
  activities: string[];
  durationLabel: string | null;
  priceLabel: string | null;
  hasPin: boolean;
  photoCount: number;
  published: boolean;
  coverImageUrl: string | null;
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

export function EscapeCard({ escape }: { escape: EscapeCardData }) {
  const editHref = `/dashboard/escapes/${escape.id}/edit`;
  const shownActivities = escape.activities.slice(0, 2);

  return (
    <article className="group flex gap-3 rounded-xl border border-line bg-white p-3 transition-shadow hover:shadow-[0_8px_30px_-18px_rgba(34,51,31,0.35)] sm:gap-4 sm:p-3.5">
      <div className="relative h-[84px] w-[84px] flex-none overflow-hidden rounded-lg bg-brand-50 sm:h-[112px] sm:w-[140px]">
        {escape.coverImageUrl ? (
          <Image src={escape.coverImageUrl} alt="" fill sizes="(min-width: 640px) 140px, 84px" className="object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-brand-300">
            <ImageIcon size={28} weight="regular" aria-hidden="true" />
          </div>
        )}
        <span
          className={`absolute left-1.5 top-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold shadow-sm sm:left-2 sm:top-2 ${
            escape.published ? "bg-brand-600 text-white" : "bg-white/95 text-ink"
          }`}
        >
          {escape.published ? "Published" : "Draft"}
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div className="min-w-0">
          <Link
            href={editHref}
            className="block truncate text-[15px] font-bold text-ink transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:underline"
          >
            {escape.name}
          </Link>
          <p className="mt-1 flex items-center gap-1 truncate text-sm text-ink-soft">
            <MapPin size={14} weight="regular" className="flex-none" aria-hidden="true" />
            {[escape.district, escape.state].filter(Boolean).join(", ")}
          </p>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:mt-3 sm:gap-2">
          {escape.hasPin ? (
            <Chip icon={<MapPinSimpleArea size={13} weight="bold" aria-hidden="true" />}>On the map</Chip>
          ) : (
            <Chip tone="warn" icon={<MapPinSimpleArea size={13} weight="bold" aria-hidden="true" />}>
              No pin
            </Chip>
          )}
          {escape.durationLabel && (
            <Chip icon={<Clock size={13} weight="bold" aria-hidden="true" />}>{escape.durationLabel}</Chip>
          )}
          {escape.priceLabel && (
            <Chip icon={<CurrencyInr size={13} weight="bold" aria-hidden="true" />}>{escape.priceLabel}</Chip>
          )}
          {shownActivities.map((a) => (
            <Chip key={a} icon={<Tag size={13} weight="bold" aria-hidden="true" />}>
              {a}
            </Chip>
          ))}
          {escape.photoCount > 0 && (
            <Chip icon={<ImageIcon size={13} weight="bold" aria-hidden="true" />}>{escape.photoCount} photos</Chip>
          )}
        </div>
      </div>

      <div className="flex flex-none flex-col items-center gap-1 self-start">
        <Link
          href={editHref}
          aria-label={`Edit ${escape.name}`}
          title="Edit"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft transition-all hover:bg-brand-50 hover:text-brand-700 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <PencilSimple size={18} weight="regular" aria-hidden="true" />
        </Link>
        <DeleteExperienceButton id={escape.id} name={escape.name} resource="escapes" />
      </div>
    </article>
  );
}
