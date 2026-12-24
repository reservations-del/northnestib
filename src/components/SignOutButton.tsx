"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, CircleNotch, SignOut } from "@phosphor-icons/react";

type Status = "idle" | "processing" | "complete";

export function SignOutButton() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("idle");

  async function handleSignOut() {
    setStatus("processing");
    // Deferred to click-time (rather than a static top-level import) so this
    // module — which Turbopack's dev server has repeatedly hit a "module
    // factory not available" race on when it's part of the initial page's
    // module graph — loads only after hydration has fully settled.
    const { authClient } = await import("@/lib/auth/client");
    await authClient.signOut();
    setStatus("complete");
    await new Promise((resolve) => setTimeout(resolve, 400));
    router.push("/auth/sign-in");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={status !== "idle"}
      aria-label="Sign out"
      className="flex h-9 items-center gap-1.5 rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-70"
    >
      {status === "processing" && (
        <CircleNotch size={16} weight="bold" className="animate-spin" aria-hidden="true" />
      )}
      {status === "complete" && <Check size={16} weight="bold" aria-hidden="true" />}
      {status === "idle" && <SignOut size={16} weight="regular" aria-hidden="true" />}
      {/* Icon-only on phones, where the header is tight. */}
      <span className="hidden sm:inline">
        {status === "processing" ? "Signing out…" : status === "complete" ? "Signed out" : "Sign out"}
      </span>
    </button>
  );
}
