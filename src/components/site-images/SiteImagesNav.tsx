"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { sectionAnchor } from "@/lib/site-image-sections";

export type NavPage = {
  id: string;
  title: string;
  customCount: number;
  sections: { id: string; title: string; count: number }[];
};

// Highlights the section nearest the top of the screen as the admin scrolls.
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0] ?? null);
  const key = ids.join(",");

  useEffect(() => {
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting);
        const first = key.split(",").find((id) => visible.get(sectionAnchor(id)));
        if (first) setActive(first);
      },
      // A band across the upper part of the screen, below the sticky header.
      { rootMargin: "-140px 0px -55% 0px" },
    );
    for (const id of key.split(",")) {
      const el = document.getElementById(sectionAnchor(id));
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [key]);

  return [active, setActive] as const;
}

function CustomBadge({ count, unit }: { count: number; unit: string }) {
  if (count === 0) return null;
  return (
    <span
      title={`${count} custom ${count === 1 ? unit : `${unit}s`}`}
      className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-100 px-1.5 text-[11px] font-bold text-brand-800"
    >
      {count}
    </span>
  );
}

// Also used by Site text, where `unit` is "field".
export function SiteImagesNav({
  pages,
  activePage,
  unit = "photo",
}: {
  pages: NavPage[];
  activePage: string;
  unit?: string;
}) {
  const current = pages.find((p) => p.id === activePage) ?? pages[0];
  const [activeSection, setActiveSection] = useActiveSection(current.sections.map((s) => s.id));

  return (
    <>
      {/* Desktop: website pages, with the open page's sections nested under it. */}
      <nav aria-label="Website pages" className="sticky top-[84px] hidden self-start lg:block">
        <ul className="space-y-0.5">
          {pages.map((page) => {
            const open = page.id === current.id;
            return (
              <li key={page.id}>
                <Link
                  href={`?page=${page.id}`}
                  aria-current={open ? "page" : undefined}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                    open ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:bg-white/60 hover:text-ink"
                  }`}
                >
                  {page.title}
                  <CustomBadge count={page.customCount} unit={unit} />
                </Link>
                {open && (
                  <ul className="my-1 ml-3 border-l border-line pl-2">
                    {page.sections.map((section) => (
                      <li key={section.id}>
                        <a
                          href={`#${sectionAnchor(section.id)}`}
                          onClick={() => setActiveSection(section.id)}
                          aria-current={activeSection === section.id ? "location" : undefined}
                          className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                            activeSection === section.id
                              ? "font-semibold text-brand-800"
                              : "text-ink-soft hover:text-ink"
                          }`}
                        >
                          {section.title}
                          <span className="text-[11px] font-normal text-ink-soft">{section.count}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Phones and tablets: page pills, then section chips that stay in view. */}
      {/* `contents`: no box of its own, so the sticky chips stay pinned past it. */}
      <div className="contents lg:hidden">
        <nav aria-label="Website pages" className="-mx-4 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
          <ul className="flex gap-1.5">
            {pages.map((page) => (
              <li key={page.id}>
                <Link
                  href={`?page=${page.id}`}
                  aria-current={page.id === current.id ? "page" : undefined}
                  className={`flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                    page.id === current.id
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-line bg-white text-ink hover:border-brand-300"
                  }`}
                >
                  {page.title}
                  {page.customCount > 0 && page.id !== current.id && (
                    <span className="text-[11px] font-bold text-brand-700">{page.customCount}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {current.sections.length > 1 && (
          <nav
            aria-label="Sections on this page"
            className="sticky top-[100px] z-10 -mx-4 mt-2 overflow-x-auto border-b border-line bg-canvas/95 px-4 py-2 backdrop-blur sm:top-16 sm:-mx-6 sm:px-6"
          >
            <ul className="flex gap-1">
              {current.sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${sectionAnchor(section.id)}`}
                    onClick={() => setActiveSection(section.id)}
                    aria-current={activeSection === section.id ? "location" : undefined}
                    className={`flex h-8 items-center whitespace-nowrap rounded-md px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                      activeSection === section.id ? "bg-white text-ink shadow-sm" : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </>
  );
}
