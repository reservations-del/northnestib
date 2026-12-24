// The website's editable copy, as its manifest describes it
// (uness/dashboard/TEXT_ARCHITECTURE.md §4–6). The website owns the field
// list; nothing here names a field. Pure functions only, so the editor can
// run the same normalisation and checks as the website's API for instant
// feedback. The API stays the authority.

export type TextKind = "line" | "text" | "rich" | "list" | "markdown" | "toggle";

export type TextOverride = { value: string; updatedBy: string | null; updatedAt: string };

export type TextField = {
  key: string;
  group: string;
  section: string;
  item?: string;
  label: string;
  kind: TextKind;
  max: number;
  optional?: boolean;
  count?: number;
  vars?: string[];
  format?: "email";
  help?: string;
  default: string;
  value: string;
  override: TextOverride | null;
};

export type TextGroup = { id: string; title: string; pages: string[] };

export type SiteTextManifest = { groups: TextGroup[]; fields: TextField[] };

// One entry of the bulk save (§8.5).
export type TextChange = { key: string; value: string } | { key: string; reset: true };

// Keys contain only a–z 0–9 . - (§8).
export const TEXT_KEY = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;

// A saved value that no longer passes the field's rules renders the default (§4).
export const isStale = (f: TextField) => f.override !== null && f.value !== f.override.value;

// ── Markup (a port of the website's src/lib/site-text/markup.ts) ─────────────

export type RichSpan = { text: string; accent?: boolean; strong?: boolean; href?: string };
export type RichLine = RichSpan[];

const ESCAPABLE = "*[]\\";
const LINK = /^\[((?:\\[*[\]\\]|[^\]\n\\]|\\(?![*[\]\\]))+)\]\(([^()\s]+)\)/;

const unescape = (s: string) => s.replace(/\\([*[\]\\])/g, "$1");

function findClose(s: string, marker: string, from: number): number {
  for (let i = from; i < s.length; i++) {
    if (s[i] === "\\" && ESCAPABLE.includes(s[i + 1] ?? "")) {
      i++;
      continue;
    }
    if (s.startsWith(marker, i)) return i;
  }
  return -1;
}

function parseLine(s: string): RichLine {
  const out: RichSpan[] = [];
  let buf = "";
  const flush = () => {
    if (buf) out.push({ text: buf });
    buf = "";
  };
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === "\\" && i + 1 < s.length && ESCAPABLE.includes(s[i + 1])) {
      buf += s[i + 1];
      i += 2;
      continue;
    }
    if (s.startsWith("**", i)) {
      const end = findClose(s, "**", i + 2);
      if (end > i + 2) {
        flush();
        out.push({ text: unescape(s.slice(i + 2, end)), strong: true });
        i = end + 2;
        continue;
      }
    } else if (c === "*") {
      const end = findClose(s, "*", i + 1);
      if (end > i + 1) {
        flush();
        out.push({ text: unescape(s.slice(i + 1, end)), accent: true });
        i = end + 1;
        continue;
      }
    } else if (c === "[") {
      const m = LINK.exec(s.slice(i));
      if (m) {
        flush();
        out.push({ text: unescape(m[1]), href: m[2] });
        i += m[0].length;
        continue;
      }
    }
    buf += c;
    i++;
  }
  flush();
  return out;
}

export function parseRich(src: string): RichLine[] {
  return src.split("\n").map(parseLine);
}

export function isAllowedHref(href: string): boolean {
  return (
    href === "whatsapp" ||
    /^\/(?!\/)[^\s]*$/.test(href) ||
    /^#[\w-]*$/.test(href) ||
    /^https:\/\/[^\s]+$/.test(href) ||
    /^mailto:[^\s@]+@[^\s@]+$/.test(href) ||
    /^tel:\+?[\d\s-]+$/.test(href)
  );
}

export function listItems(value: string): string[] {
  return value
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

// ── Normalisation and validation (§6) ────────────────────────────────────────

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeValue(field: Pick<TextField, "kind">, value: string): string {
  const v = value.replace(/\r\n?/g, "\n");
  if (field.kind === "list") return listItems(v).join("\n");
  return v
    .split("\n")
    .map((l) => l.trimEnd())
    .join("\n")
    .trim();
}

/** Why a normalised value can't be saved, or null if it can. */
export function validateValue(field: TextField, value: string): string | null {
  if (!value && !field.optional) return "This field can't be empty. Reset it to restore the default.";
  if (value.length > field.max) return `Too long: ${value.length} characters, the limit is ${field.max}.`;
  if ((field.kind === "line" || field.kind === "text") && value.includes("\n")) {
    return "Line breaks aren't allowed in this field.";
  }
  if (field.kind === "list" && field.count && value && listItems(value).length !== field.count) {
    return `Needs exactly ${field.count} lines, one item per line (found ${listItems(value).length}).`;
  }
  if (field.format === "email" && value && !EMAIL_RE.test(value)) return "Must be an email address.";
  if (field.kind === "toggle" && value !== "show" && value !== "hide") return 'Must be "show" or "hide".';
  if (field.kind === "rich") {
    const bad = parseRich(value)
      .flat()
      .find((s) => s.href && !isAllowedHref(s.href));
    if (bad) {
      return `Link target "${bad.href}" isn't allowed. Use /path, #anchor, https://…, mailto:…, tel:… or whatsapp.`;
    }
  }
  if (field.kind === "markdown" && /<\s*\/?\s*[a-z!]/i.test(value)) return "HTML isn't allowed; use Markdown.";
  return null;
}

// ── Layout (§9.2) ────────────────────────────────────────────────────────────

export type TextBlock = { item: string | null; fields: TextField[] };
export type TextSection = { id: string; title: string; blocks: TextBlock[]; count: number };

// Fields arrive in page order: a new section whenever `section` changes, and
// consecutive fields sharing an `item` become one card.
export function groupSections(fields: TextField[]): TextSection[] {
  const sections: TextSection[] = [];
  const ids = new Set<string>();
  for (const field of fields) {
    let section = sections.at(-1);
    if (!section || section.title !== field.section) {
      const base = field.section.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
      let id = base;
      for (let n = 2; ids.has(id); n++) id = `${base}-${n}`;
      ids.add(id);
      section = { id, title: field.section, blocks: [], count: 0 };
      sections.push(section);
    }
    const item = field.item ?? null;
    const block = section.blocks.at(-1);
    if (block && item !== null && block.item === item) block.fields.push(field);
    else section.blocks.push({ item, fields: [field] });
    section.count++;
  }
  return sections;
}

// "Site-wide (header, footer, …)" → "Site-wide", for the narrow page list.
export const shortGroupTitle = (title: string) => title.replace(/\s*\(.*\)\s*$/, "");
