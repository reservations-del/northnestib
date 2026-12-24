import { requirePageUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { buildWhere, matchesSearch, parseFilters } from "@/lib/experience-filters";
import { AppHeader } from "@/components/AppHeader";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Authorize before touching data — proxy.ts is only the optimistic gate.
  const user = await requirePageUser();

  const filters = parseFilters(await searchParams);

  const [rows, total, typeRows] = await Promise.all([
    prisma.experience.findMany({
      where: buildWhere(filters),
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        state: true,
        district: true,
        duration: true,
        difficulty: true,
        experienceType: true,
        tags: true,
        salesPointers: true,
        description: true,
        coverImageUrl: true,
        updatedAt: true,
      },
    }),
    prisma.experience.count(),
    prisma.experience.findMany({ select: { experienceType: true } }),
  ]);

  const experiences = rows
    .filter((row) => matchesSearch(filters.q, row))
    .map((row) => ({
      id: row.id,
      name: row.name,
      state: row.state,
      district: row.district,
      duration: row.duration,
      difficulty: row.difficulty,
      experienceType: row.experienceType,
      coverImageUrl: row.coverImageUrl,
      updatedAt: row.updatedAt.toISOString(),
    }));

  const typeOptions = Array.from(new Set(typeRows.flatMap((r) => r.experienceType))).sort((a, b) =>
    a.localeCompare(b),
  );

  return (
    <>
      <AppHeader title="Experiences" userLabel={user.email ?? user.name} />
      <main>
        <DashboardShell
          experiences={experiences}
          total={total}
          filters={filters}
          typeOptions={typeOptions}
        />
      </main>
    </>
  );
}
