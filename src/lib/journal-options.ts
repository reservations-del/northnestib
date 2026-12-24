// Journal categories. `value` is the token stored in journal_posts.category
// and used by the public site's filter chips and .c-{value} card colours;
// `label` is the default display name when a post leaves `label` blank.
// Adding a category here also needs a chip + colour on the public site.
export const JOURNAL_CATEGORIES = [
  { value: "field", label: "Field journal" },
  { value: "dest", label: "Destinations" },
  { value: "food", label: "Food & makers" },
  { value: "resp", label: "Responsible travel" },
  { value: "nature", label: "Species & nature" },
  { value: "guest", label: "Guest reflection" },
] as const;

export type JournalCategory = (typeof JOURNAL_CATEGORIES)[number]["value"];

export const JOURNAL_CATEGORY_VALUES: readonly string[] = JOURNAL_CATEGORIES.map((c) => c.value);

export function journalCategoryLabel(value: string): string {
  return JOURNAL_CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

const WORDS_PER_MINUTE = 200;

// Read time for a Markdown body; 0 when there is no body yet.
export function estimateReadMinutes(body: string): number {
  const words = body
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // images
    .replace(/[#>*_`~\-[\]()]/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return words === 0 ? 0 : Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}
