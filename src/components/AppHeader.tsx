import Link from "next/link";
import { UserCircle } from "@phosphor-icons/react/ssr";
import { SignOutButton } from "@/components/SignOutButton";

const SECTIONS = [
  { key: "experiences", label: "Experiences", href: "/dashboard" },
  { key: "journeys", label: "Journeys", href: "/dashboard/journeys" },
  { key: "escapes", label: "Escapes", href: "/dashboard/escapes" },
  { key: "journal", label: "Journal", href: "/dashboard/journal" },
  { key: "site-content", label: "Site content", href: "/dashboard/site-images" },
] as const;

export function AppHeader({
  title,
  userLabel,
  section = "experiences",
}: {
  title: string;
  userLabel: string;
  section?: (typeof SECTIONS)[number]["key"];
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur">
      {/* Phones: logo + account on the first row, section tabs full-width below. */}
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:h-16 sm:flex-nowrap sm:py-0 sm:px-6">
        <div className="contents min-w-0 items-center gap-3 sm:flex">
          <Link
            href="/dashboard"
            className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-brand-600 text-[13px] font-extrabold tracking-tight text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            aria-label="northnest-db home"
          >
            N
          </Link>
          <nav
            aria-label="Sections"
            className="order-last flex w-full items-center gap-1 overflow-x-auto rounded-lg bg-canvas p-1 sm:order-none sm:w-auto"
          >
            {SECTIONS.map((s) => (
              <Link
                key={s.key}
                href={s.href}
                aria-current={section === s.key ? "page" : undefined}
                className={`flex-1 whitespace-nowrap rounded-md px-2 py-1.5 text-center text-[13px] font-semibold sm:flex-none sm:px-3 sm:text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  section === s.key ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:text-ink"
                }`}
              >
                {s.label}
              </Link>
            ))}
          </nav>
          <h1 className="hidden truncate text-base font-bold text-ink lg:block">{title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm text-ink lg:inline-flex">
            <UserCircle size={18} weight="regular" className="text-ink-soft" aria-hidden="true" />
            <span className="max-w-[220px] truncate">{userLabel}</span>
          </span>
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
