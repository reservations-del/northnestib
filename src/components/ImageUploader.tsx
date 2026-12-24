"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Check, CircleNotch, Image as ImageIcon, Trash, UploadSimple } from "@phosphor-icons/react";
import { MAX_ALT } from "@/lib/images";

// Cloudinary folders the upload route accepts (see src/app/api/upload/route.ts).
export type UploadFolder = "journeys" | "journal" | "escapes";

// image/* alone hides .heic files in some desktop pickers, so list them.
export const IMAGE_ACCEPT = "image/*,.heic,.heif";

// Uploads one image; used by the single-image uploader and the gallery editor.
export async function uploadImage(file: File, folder?: UploadFolder): Promise<{ url: string; publicId: string }> {
  const formData = new FormData();
  formData.append("file", file);
  if (folder) formData.append("folder", folder);
  const res = await fetch("/api/upload", { method: "POST", body: formData });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? "Upload failed");
  }
  const data = await res.json();
  return { url: data.url, publicId: data.publicId };
}

// Alt text input shared by every image field.
export function AltTextInput({ value, onChange, id }: { value: string; onChange: (v: string) => void; id?: string }) {
  return (
    <input
      id={id}
      type="text"
      value={value}
      maxLength={MAX_ALT}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Alt text: describe the photo, e.g. Prayer flags on Sela Pass in snow"
      aria-label="Alt text"
      className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm outline-none transition-colors focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
    />
  );
}

type Status = "idle" | "uploading" | "complete";

export function ImageUploader({
  imageUrl,
  onUploaded,
  label = "Cover image",
  folder,
  hint,
  alt,
  onAltChange,
}: {
  imageUrl: string | null;
  onUploaded: (result: { url: string; publicId: string } | null) => void;
  label?: string;
  folder?: UploadFolder;
  hint?: string;
  // Pass both to show an alt-text field once an image is set.
  alt?: string;
  onAltChange?: (alt: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setStatus("uploading");
    setError(null);
    try {
      onUploaded(await uploadImage(file, folder));
      setStatus("complete");
      setTimeout(() => setStatus("idle"), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setStatus("idle");
    } finally {
      e.target.value = "";
    }
  }

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-neutral-700">{label}</label>
      <div className="flex items-center gap-4">
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={label}
            width={96}
            height={96}
            className="h-24 w-24 rounded-md object-cover"
          />
        ) : (
          <div className="flex h-24 w-24 items-center justify-center rounded-md bg-neutral-100 text-neutral-400">
            <ImageIcon size={28} weight="regular" aria-hidden="true" />
          </div>
        )}
        <div className="flex flex-col items-start gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept={IMAGE_ACCEPT}
            onChange={handleFileChange}
            disabled={status === "uploading"}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={status === "uploading"}
            className="flex items-center gap-1.5 rounded-md border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {status === "uploading" && (
              <CircleNotch size={14} weight="bold" className="animate-spin" aria-hidden="true" />
            )}
            {status === "complete" && <Check size={14} weight="bold" aria-hidden="true" />}
            {status === "idle" && <UploadSimple size={14} weight="regular" aria-hidden="true" />}
            {status === "uploading" ? "Uploading…" : status === "complete" ? "Uploaded" : "Choose image"}
          </button>
          {imageUrl && (
            <button
              type="button"
              onClick={() => onUploaded(null)}
              className="flex items-center gap-1 rounded px-1 py-0.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
            >
              <Trash size={14} weight="regular" aria-hidden="true" />
              Remove image
            </button>
          )}
          {!imageUrl && hint && <p className="text-xs text-ink-soft">{hint}</p>}
          {error && (
            <p role="alert" className="text-xs text-red-600">
              {error}
            </p>
          )}
        </div>
      </div>
      {imageUrl && onAltChange && (
        <div className="mt-2">
          <AltTextInput value={alt ?? ""} onChange={onAltChange} />
          <p className="mt-1 text-xs text-ink-soft">Read aloud by screen readers and used by search engines.</p>
        </div>
      )}
    </div>
  );
}
