"use client";

import { useState } from "react";
import { CircleNotch, GoogleLogo } from "@phosphor-icons/react";

export default function SignInPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleSignIn() {
    setIsLoading(true);
    setError(null);
    // Deferred to click-time — see the comment in SignOutButton.tsx for why.
    const { authClient } = await import("@/lib/auth/client");
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: "/dashboard",
    });
    if (error) {
      setError(error.message ?? "Sign-in failed. Please try again.");
      setIsLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-6 rounded-2xl border border-line bg-white px-8 py-10 text-center shadow-[0_18px_48px_-24px_rgba(34,51,31,0.35)]">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-lg font-extrabold text-white">
          N
        </span>
        <div>
          <h1 className="text-xl font-bold text-ink">northnest-db</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Sign in to manage the Northeast India experience database.
          </p>
        </div>

      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={isLoading}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink transition-all hover:border-brand-300 hover:bg-brand-50/40 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoading ? (
          <CircleNotch size={18} weight="bold" className="animate-spin" aria-hidden="true" />
        ) : (
          <GoogleLogo size={18} weight="bold" aria-hidden="true" />
        )}
        {isLoading ? "Connecting…" : "Continue with Google"}
      </button>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      </div>
    </main>
  );
}
