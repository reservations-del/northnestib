"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, CircleNotch, Plus, Trash } from "@phosphor-icons/react";
import { MAX_GALLERY, type GalleryImage } from "@/lib/images";
import { AltTextInput, IMAGE_ACCEPT, uploadImage, type UploadFolder } from "@/components/ImageUploader";

const iconButton =
  "flex h-8 w-8 items-center justify-center rounded-md text-ink-soft transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

// An ordered photo gallery. Several files can be picked at once; they upload
// one after another (the upload route is rate-limited) and are appended in
// the order picked.
export function GalleryEditor({
  label = "Photo gallery",
  hint,
  images,
  onChange,
  folder,
}: {
  label?: string;
  hint?: string;
  images: GalleryImage[];
  onChange: (images: GalleryImage[]) => void;
  folder: UploadFolder;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const room = MAX_GALLERY - images.length;

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, room);
    e.target.value = "";
    if (files.length === 0) return;
    setError(null);
    setProgress({ done: 0, total: files.length });
    // Uploads land in a local list so each append sees the previous ones.
    let next = images;
    for (const [i, file] of files.entries()) {
      try {
        const uploaded = await uploadImage(file, folder);
        next = [...next, { ...uploaded, alt: "" }];
        onChange(next);
      } catch (err) {
        setError(`${file.name}: ${err instanceof Error ? err.message : "Upload failed"}`);
        break;
      }
      setProgress({ done: i + 1, total: files.length });
    }
    setProgress(null);
  }

  function move(index: number, delta: -1 | 1) {
    const next = [...images];
    const [image] = next.splice(index, 1);
    next.splice(index + delta, 0, image);
    onChange(next);
  }

  const missingAlt = images.filter((img) => !img.alt.trim()).length;

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-neutral-700">{label}</span>
        <span className="text-xs text-ink-soft">
          {images.length}/{MAX_GALLERY} photos
          {missingAlt > 0 && ` · ${missingAlt} without alt text`}
        </span>
      </div>
      {hint && <p className="mb-2 text-xs text-ink-soft">{hint}</p>}

      {images.length > 0 && (
        <ol className="mb-3 space-y-2">
          {images.map((img, i) => (
            <li key={img.publicId} className="flex gap-3 rounded-lg border border-line p-2">
              <Image
                src={img.url}
                alt={img.alt}
                width={72}
                height={72}
                className="h-[72px] w-[72px] flex-none rounded-md object-cover"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <AltTextInput value={img.alt} onChange={(alt) => onChange(images.map((x, j) => (j === i ? { ...x, alt } : x)))} />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-ink-soft">Photo {i + 1}</span>
                  <div className="flex items-center">
                    <button type="button" className={iconButton} onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move photo ${i + 1} up`} title="Move up">
                      <ArrowUp size={15} weight="bold" aria-hidden="true" />
                    </button>
                    <button type="button" className={iconButton} onClick={() => move(i, 1)} disabled={i === images.length - 1} aria-label={`Move photo ${i + 1} down`} title="Move down">
                      <ArrowDown size={15} weight="bold" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={`${iconButton} hover:bg-red-50 hover:text-red-600`}
                      onClick={() => onChange(images.filter((_, j) => j !== i))}
                      aria-label={`Remove photo ${i + 1}`}
                      title="Remove"
                    >
                      <Trash size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <input ref={fileInputRef} type="file" accept={IMAGE_ACCEPT} multiple onChange={handleFiles} className="hidden" />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={progress !== null || room <= 0}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-300 py-2.5 text-sm font-semibold text-ink-soft transition-colors hover:border-brand-400 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {progress ? (
          <>
            <CircleNotch size={16} weight="bold" className="animate-spin" aria-hidden="true" />
            Uploading {Math.min(progress.done + 1, progress.total)} of {progress.total}…
          </>
        ) : (
          <>
            <Plus size={16} weight="bold" aria-hidden="true" />
            {room > 0 ? "Add photos" : "Gallery is full"}
          </>
        )}
      </button>
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
