import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "@phosphor-icons/react/ssr";
import { requirePageUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/prisma";
import { toExperiencePayload } from "@/lib/experience-payload";
import { AppHeader } from "@/components/AppHeader";
import { ExperienceForm } from "@/components/ExperienceForm";

export const dynamic = "force-dynamic";

export default async function EditExperiencePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Authorize before touching data — proxy.ts is only the optimistic gate.
  const user = await requirePageUser();
  const { id } = await params;
  const experience = await prisma.experience.findUnique({ where: { id } });
  if (!experience) notFound();

  return (
    <>
      <AppHeader title="Edit experience" userLabel={user.email ?? user.name} />
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <Link
          href="/dashboard"
          className="mb-4 flex w-fit items-center gap-1 rounded-md px-1 py-0.5 text-sm text-ink-soft transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <ArrowLeft size={14} weight="bold" aria-hidden="true" />
          Back to experiences
        </Link>
        <div className="rounded-xl border border-line bg-white p-4 sm:p-8">
          <ExperienceForm experienceId={experience.id} initialValue={toExperiencePayload(experience)} />
        </div>
      </main>
    </>
  );
}
