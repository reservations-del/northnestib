import Link from "next/link";
import { DownloadSimple, Notebook, Plus } from "@phosphor-icons/react/ssr";
import { requirePageUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { journalCategoryLabel } from "@/lib/journal-options";
import { AppHeader } from "@/components/AppHeader";
import { JournalCard } from "@/components/journal/JournalCard";

export const dynamic = "force-dynamic";

export default async function JournalPage() {
  // Authorize before touching data — proxy.ts is only the optimistic gate.
  const user = await requirePageUser();

  const rows = await prisma.journalPost.findMany({
    // Undated drafts first, then newest byline first — the order the site lists them.
    orderBy: [{ publishedAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      category: true,
      label: true,
      excerpt: true,
      body: true,
      author: true,
      readMinutes: true,
      publishedAt: true,
      published: true,
      featured: true,
      coverImageUrl: true,
    },
  });

  const posts = rows.map(({ body, category, label, publishedAt, ...row }) => ({
    ...row,
    categoryLabel: label || journalCategoryLabel(category),
    hasBody: body.trim().length > 0,
    publishedAt: publishedAt?.toISOString() ?? null,
  }));
  const publishedCount = posts.filter((p) => p.published).length;

  return (
    <>
      <AppHeader title="Journal" section="journal" userLabel={user.email ?? user.name} />
      <main className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-soft">
            <span className="font-semibold text-ink">{posts.length}</span>{" "}
            {posts.length === 1 ? "article" : "articles"}, {publishedCount} published
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {posts.length > 0 && (
              // Plain <a>: a file download, not a client-side navigation.
              <a
                href="/api/journal/export"
                download
                className="flex h-11 items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink transition-all hover:bg-canvas active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1"
              >
                <DownloadSimple size={16} weight="bold" aria-hidden="true" />
                Export CSV
              </a>
            )}
            <Link
              href="/dashboard/journal/new"
              className="flex h-11 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white transition-all hover:bg-brand-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1"
            >
              <Plus size={16} weight="bold" aria-hidden="true" />
              Add article
            </Link>
          </div>
        </div>

        {posts.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-14 text-center">
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <Notebook size={20} weight="bold" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold text-ink">No articles yet</p>
            <p className="mt-1 max-w-sm text-sm text-ink-soft">
              Write one, or import the site&apos;s existing nine (npm run db:import-journal).
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {posts.map((post) => (
              <li key={post.id}>
                <JournalCard post={post} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
