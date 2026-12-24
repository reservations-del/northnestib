import { Prohibit } from "@phosphor-icons/react/ssr";
import { SignOutButton } from "@/components/SignOutButton";

export default function BlockedPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
        <Prohibit size={24} weight="regular" aria-hidden="true" />
      </div>
      <h1 className="text-xl font-semibold">Not authorized</h1>
      <p className="text-sm text-neutral-500">
        This Google account isn&apos;t on the allowlist for northnest-db.
        Contact the project owner if you think this is a mistake.
      </p>
      <SignOutButton />
    </main>
  );
}
