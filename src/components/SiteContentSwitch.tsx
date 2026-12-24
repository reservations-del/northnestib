import Link from "next/link";
import { Image as ImageIcon, TextT } from "@phosphor-icons/react/ssr";

// Images / Text switch at the top of the "Site content" tab.
const VIEWS = [
  { key: "images", label: "Images", href: "/dashboard/site-images", Icon: ImageIcon },
  { key: "text", label: "Text", href: "/dashboard/site-text", Icon: TextT },
] as const;

export function SiteContentSwitch({ active }: { active: (typeof VIEWS)[number]["key"] }) {
  return (
    <nav aria-label="Site content" className="mb-4 inline-flex gap-1 rounded-lg border border-line bg-white p-1">
      {VIEWS.map(({ key, label, href, Icon }) => (
        <Link
          key={key}
          href={href}
          aria-current={active === key ? "page" : undefined}
          className={`flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
            active === key ? "bg-brand-600 text-white" : "text-ink-soft hover:bg-canvas hover:text-ink"
          }`}
        >
          <Icon size={15} weight="bold" aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
