import { ArrowSquareOut, WarningCircle } from "@phosphor-icons/react/ssr";
import { requirePageUser } from "@/lib/auth/require-user";
import { SiteImagesError } from "@/lib/site-images";
import { fetchTextManifest } from "@/lib/site-text";
import { groupSections, shortGroupTitle } from "@/lib/site-text-fields";
import { AppHeader } from "@/components/AppHeader";
import { SiteContentSwitch } from "@/components/SiteContentSwitch";
import { SiteImagesNav } from "@/components/site-images/SiteImagesNav";
import { SiteTextEditor } from "@/components/site-text/SiteTextEditor";

export const dynamic = "force-dynamic";

export default async function SiteTextPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Authorize before touching data — proxy.ts is only the optimistic gate.
  const user = await requirePageUser();
  const header = <AppHeader title="Site content" section="site-content" userLabel={user.email ?? user.name} />;

  let manifest;
  try {
    manifest = await fetchTextManifest();
  } catch (err) {
    if (!(err instanceof SiteImagesError)) throw err;
    return (
      <>
        {header}
        <main className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6">
          <SiteContentSwitch active="text" />
          <div className="flex flex-col items-center rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-14 text-center">
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
              <WarningCircle size={20} weight="bold" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold text-ink">Couldn&apos;t load the website&apos;s text</p>
            <p className="mt-1 max-w-md text-sm text-ink-soft">{err.message}</p>
          </div>
        </main>
      </>
    );
  }

  // The whole manifest is fetched once for the per-page counts; only the open
  // page's fields are sent to the browser.
  const groups = manifest.groups
    .map((g) => {
      const fields = manifest.fields.filter((f) => f.group === g.id);
      return { ...g, fields, sections: groupSections(fields) };
    })
    .filter((g) => g.fields.length > 0);

  if (groups.length === 0) {
    return (
      <>
        {header}
        <main className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6">
          <SiteContentSwitch active="text" />
          <p className="text-sm text-ink-soft">The website doesn&apos;t list any editable text yet.</p>
        </main>
      </>
    );
  }

  const requested = (await searchParams).page;
  const group = groups.find((g) => g.id === requested) ?? groups[0];
  const website = process.env.WEBSITE_URL?.trim().replace(/\/+$/, "");
  // "*" means every page (§9.5); link to the home page for those.
  const path = group.pages.map((p) => (p === "*" ? "/" : p)).find((p) => !p.includes("["));

  const navPages = groups.map((g) => ({
    id: g.id,
    title: shortGroupTitle(g.title),
    customCount: g.fields.filter((f) => f.override).length,
    sections: g.sections.map((s) => ({ id: s.id, title: s.title, count: s.count })),
  }));

  return (
    <>
      {header}
      <main className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6">
        <SiteContentSwitch active="text" />
        <p className="mb-5 max-w-2xl text-sm text-ink-soft">
          Every fixed piece of copy on the website, page by page. Edit any field, then save. Changes go live on the
          website&apos;s next page load. Journey, escape and article text is edited on those items instead.
        </p>

        <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-6">
          <SiteImagesNav key={group.id} pages={navPages} activePage={group.id} unit="field" />

          <div className="mt-5 min-w-0 lg:mt-0">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold text-ink">{group.title}</h2>
              {website && path && (
                <a
                  href={`${website}${path}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800 focus-visible:outline-none focus-visible:underline"
                >
                  View page on website
                  <ArrowSquareOut size={14} weight="bold" aria-hidden="true" />
                </a>
              )}
            </div>

            <SiteTextEditor key={group.id} fields={group.fields} />
          </div>
        </div>
      </main>
    </>
  );
}
