import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/ssr";
import { requirePageUser } from "@/lib/auth/require-user";
import { AppHeader } from "@/components/AppHeader";
import { ExperienceForm } from "@/components/ExperienceForm";

export const dynamic = "force-dynamic";

export default async function NewExperiencePage() {
  const user = await requirePageUser();

  return (
    <>
      <AppHeader title="Add experience" userLabel={user.email ?? user.name} />
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <Link
          href="/dashboard"
          className="mb-4 flex w-fit items-center gap-1 rounded-md px-1 py-0.5 text-sm text-ink-soft transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <ArrowLeft size={14} weight="bold" aria-hidden="true" />
          Back to experiences
        </Link>
        <div className="rounded-xl border border-line bg-white p-4 sm:p-8">
          <ExperienceForm />
        </div>
      </main>
    </>
  );
}
