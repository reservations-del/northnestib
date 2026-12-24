"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, CircleNotch, Trash } from "@phosphor-icons/react";

type Status = "idle" | "processing" | "complete";

export function DeleteExperienceButton({
  id,
  name,
  resource = "experiences",
}: {
  id: string;
  name: string;
  resource?: "experiences" | "journeys" | "journal" | "escapes";
}) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("idle");

  async function handleDelete() {
    if (!confirm(`Delete "${name}"? This can't be undone.`)) return;
    setStatus("processing");
    const res = await fetch(`/api/${resource}/${id}`, { method: "DELETE" });
    if (res.ok) {
      setStatus("complete");
      await new Promise((resolve) => setTimeout(resolve, 400));
      router.refresh();
    } else {
      alert("Failed to delete. Please try again.");
      setStatus("idle");
    }
  }

  const label =
    status === "processing" ? "Deleting…" : status === "complete" ? "Deleted" : `Delete ${name}`;

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={status !== "idle"}
      aria-label={label}
      title={status === "idle" ? "Delete" : label}
      className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft transition-all hover:bg-red-50 hover:text-red-600 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-not-allowed disabled:opacity-70"
    >
      {status === "processing" && (
        <CircleNotch size={18} weight="bold" className="animate-spin" aria-hidden="true" />
      )}
      {status === "complete" && (
        <Check size={18} weight="bold" className="text-brand-600" aria-hidden="true" />
      )}
      {status === "idle" && <Trash size={18} weight="regular" aria-hidden="true" />}
    </button>
  );
}
