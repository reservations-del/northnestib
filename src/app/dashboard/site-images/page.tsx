import { ArrowSquareOut, WarningCircle } from "@phosphor-icons/react/ssr";
import { requirePageUser } from "@/lib/auth/require-user";
import { resolvePages, sectionAnchor } from "@/lib/site-image-sections";
import { fetchManifest, SiteImagesError } from "@/lib/site-images";
import { AppHeader } from "@/components/AppHeader";
import { SiteImageCard } from "@/components/site-images/SiteImageCard";
import { SiteImagesNav } from "@/components/site-images/SiteImagesNav";
import { SiteContentSwitch } from "@/components/SiteContentSwitch";

export const dynamic = "force-dynamic";

export default async function SiteImagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Authorize before touching data — proxy.ts is only the optimistic gate.
  const user = await requirePageUser();
  const header = <AppHeader title="Site content" section="site-content" userLabel={user.email ?? user.name} />;

  let pages;
  try {
    pages = resolvePages((await fetchManifest()).slots);
  } catch (err) {
    if (!(err instanceof SiteImagesError)) throw err;
    return (
      <>
        {header}
        <main className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6">
          <SiteContentSwitch active="images" />
          <div className="flex flex-col items-center rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-14 text-center">
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
              <WarningCircle size={20} weight="bold" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold text-ink">Couldn&apos;t load the website&apos;s images</p>
            <p className="mt-1 max-w-md text-sm text-ink-soft">{err.message}</p>
          </div>
        </main>
      </>
    );
  }

  const requested = (await searchParams).page;
  const page = pages.find((p) => p.id === requested) ?? pages[0];
  const website = process.env.WEBSITE_URL?.trim().replace(/\/+$/, "");

  const navPages = pages.map((p) => ({
    id: p.id,
    title: p.title,
    customCount: p.customCount,
    sections: p.sections.map((s) => ({ id: s.id, title: s.title, count: s.slots.length })),
  }));

  return (
    <>
      {header}
      <main className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6">
        <SiteContentSwitch active="images" />
        <p className="mb-5 max-w-2xl text-sm text-ink-soft">
          Every fixed photo on the website, page by page. Pick a page, jump to a section, and replace any photo. Changes
          go live on the website&apos;s next page load. Journey, escape and article photos are edited on those items instead.
        </p>

        {/* Block on phones so the section chips can stick for the whole page. */}
        <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-6">
          <SiteImagesNav key={page.id} pages={navPages} activePage={page.id} />

          <div className="mt-5 min-w-0 lg:mt-0">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold text-ink">{page.title}</h2>
              {website && page.path && (
                <a
                  href={`${website}${page.path}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800 focus-visible:outline-none focus-visible:underline"
                >
                  View page on website
                  <ArrowSquareOut size={14} weight="bold" aria-hidden="true" />
                </a>
              )}
            </div>

            <div className="space-y-10">
              {page.sections.map((section) => (
                <section
                  key={section.id}
                  id={sectionAnchor(section.id)}
                  aria-labelledby={`${sectionAnchor(section.id)}-title`}
                  className="scroll-mt-40 sm:scroll-mt-32 lg:scroll-mt-24"
                >
                  <div className="mb-3 border-b border-line pb-2">
                    <h3 id={`${sectionAnchor(section.id)}-title`} className="text-base font-bold text-ink">
                      {section.title}
                    </h3>
                    {section.note && <p className="mt-0.5 text-sm text-ink-soft">{section.note}</p>}
                  </div>
                  <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {section.slots.map((slot) => (
                      <li key={slot.key} className="flex">
                        <SiteImageCard slot={slot} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
