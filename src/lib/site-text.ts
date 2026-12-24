import { callWebsite } from "@/lib/site-images";
import type { SiteTextManifest, TextChange, TextField } from "@/lib/site-text-fields";

// Client for the website's site-text API (uness/dashboard/TEXT_ARCHITECTURE.md
// §8). Same website, token and error type as site images: the website owns
// the `site_text` table and the dashboard writes it only through the API,
// from this server, never the browser.

export function fetchTextManifest(): Promise<SiteTextManifest> {
  return callWebsite<SiteTextManifest>("/api/site-text");
}

// All or nothing: a 400 throws SiteImagesError with `errors` keyed by field.
export async function saveTextChanges(changes: TextChange[], updatedBy: string | null): Promise<TextField[]> {
  const result = await callWebsite<{ ok: true; fields: TextField[] }>("/api/site-text", {
    method: "PUT",
    auth: true,
    body: JSON.stringify({ changes, ...(updatedBy && { updatedBy: updatedBy.slice(0, 200) }) }),
  });
  return result.fields;
}
