// How the dashboard lays out the website's image slots: one tab per website
// page, split into that page's sections in the order a visitor scrolls them.
// The slots themselves (and their current images) come from the website's
// manifest, GET /api/site-images (uness/dashboard/ARCHITECTURE.md §6).
//
// A slot can sit in more than one section (the footer scenery is on every
// page). A slot the website adds later and isn't listed here still shows, in
// an "Other images" section of its group's page, so no dashboard change is
// needed for new slots.

export type SiteImageOverride = {
  imageUrl: string;
  publicId: string | null;
  alt: string;
  width: number | null;
  height: number | null;
  updatedBy: string | null;
  updatedAt: string;
};

export type SiteImageSlot = {
  key: string;
  group: string;
  label: string;
  description: string;
  pages: string[];
  default: string | null;
  defaultUrl: string | null;
  alt: string;
  usesAlt: boolean;
  aspect: string;
  minWidth: number;
  renderWidth: number;
  override: SiteImageOverride | null;
  currentUrl: string | null;
};

export type SiteImageSection = { id: string; title: string; note?: string; keys: string[] };

export type SiteImagePage = {
  id: string;
  title: string;
  /** Path on the website, for the "View page" link. */
  path: string | null;
  /** Manifest group whose unlisted slots land on this page. */
  group: string;
  sections: SiteImageSection[];
};

const FOOTER = "site.footer-scenery";

const footerSection = (title: string): SiteImageSection => ({
  id: "closing",
  title,
  note: "This photo is shared by every page. Changing it here changes it everywhere.",
  keys: [FOOTER],
});

const headerSection = (key: string): SiteImageSection => ({ id: "header", title: "Page header", keys: [key] });

export const SITE_IMAGE_PAGES: SiteImagePage[] = [
  {
    id: "home",
    title: "Home",
    path: "/",
    group: "home",
    sections: [
      { id: "hero", title: "Hero", keys: ["home.hero", "home.film-poster"] },
      {
        id: "map",
        title: "Seven-states map",
        keys: [
          "home.map.assam",
          "home.map.meghalaya",
          "home.map.nagaland",
          "home.map.arunachal",
          "home.map.manipur",
          "home.map.mizoram",
          "home.map.tripura",
        ],
      },
      { id: "how-it-works", title: "How it works", keys: ["home.step-1", "home.step-2", "home.step-3"] },
      footerSection("Final call to action & footer"),
    ],
  },
  {
    id: "destinations",
    title: "Destinations",
    path: "/destinations",
    group: "destinations",
    sections: [
      headerSection("destinations.hero"),
      {
        id: "states",
        title: "State sections",
        keys: ["destinations.assam", "destinations.meghalaya", "destinations.nagaland", "destinations.arunachal"],
      },
      footerSection("Closing band & footer"),
    ],
  },
  {
    id: "journeys",
    title: "Journeys",
    path: "/journeys",
    group: "journeys",
    sections: [headerSection("journeys.hero"), footerSection("Footer")],
  },
  {
    id: "short-escapes",
    title: "Short Escapes",
    path: "/short-escapes",
    group: "short-escapes",
    sections: [headerSection("short-escapes.hero"), footerSection("Closing band & footer")],
  },
  {
    id: "how-it-works",
    title: "How It Works",
    path: "/how-it-works",
    group: "how-it-works",
    sections: [headerSection("how-it-works.hero"), footerSection("Closing band & footer")],
  },
  {
    id: "plan",
    title: "Plan Your Trip",
    path: "/plan",
    group: "plan",
    sections: [headerSection("plan.hero"), footerSection("Free guide & footer")],
  },
  {
    id: "about",
    title: "About",
    path: "/about",
    group: "about",
    sections: [
      headerSection("about.hero"),
      { id: "story", title: "Our story", keys: ["about.story"] },
      footerSection("Closing band & footer"),
    ],
  },
  {
    id: "journal",
    title: "Journal",
    path: "/journal",
    group: "journal",
    sections: [headerSection("journal.hero"), footerSection("Subscribe band & footer")],
  },
  {
    id: "site",
    title: "Site-wide",
    path: null,
    group: "site",
    sections: [
      { id: "sharing", title: "Link previews", keys: ["site.og"] },
      { id: "footer", title: "Footer scenery", keys: [FOOTER] },
    ],
  },
  {
    id: "fallbacks",
    title: "Fallback covers",
    path: null,
    group: "fallbacks",
    sections: [
      {
        id: "journeys",
        title: "Journeys & experiences",
        note: "Only shown when a journey or experience has no cover photo of its own.",
        keys: [
          "fallback.journey.assam",
          "fallback.journey.meghalaya",
          "fallback.journey.nagaland",
          "fallback.journey.arunachal",
          "fallback.journey.other",
        ],
      },
      {
        id: "journal",
        title: "Journal articles",
        note: "Only shown when an article has no cover photo of its own.",
        keys: [
          "fallback.journal.field",
          "fallback.journal.dest",
          "fallback.journal.food",
          "fallback.journal.resp",
          "fallback.journal.nature",
          "fallback.journal.guest",
        ],
      },
    ],
  },
];

export type ResolvedSection = SiteImageSection & { slots: SiteImageSlot[] };
export type ResolvedPage = Omit<SiteImagePage, "sections"> & { sections: ResolvedSection[]; customCount: number };

// Pairs the layout above with the manifest: drops keys the website no longer
// has, and adds any slot not placed anywhere to its group's page.
export function resolvePages(slots: SiteImageSlot[]): ResolvedPage[] {
  const byKey = new Map(slots.map((s) => [s.key, s]));
  const placed = new Set(SITE_IMAGE_PAGES.flatMap((p) => p.sections.flatMap((s) => s.keys)));

  return SITE_IMAGE_PAGES.map((page) => {
    const sections: ResolvedSection[] = page.sections
      .map((section) => ({
        ...section,
        slots: section.keys.map((k) => byKey.get(k)).filter((s): s is SiteImageSlot => !!s),
      }))
      .filter((section) => section.slots.length > 0);

    const unplaced = slots.filter((s) => s.group === page.group && !placed.has(s.key));
    if (unplaced.length > 0) {
      sections.push({ id: "other", title: "Other images", keys: unplaced.map((s) => s.key), slots: unplaced });
    }

    const pageSlots = new Map(sections.flatMap((s) => s.slots).map((s) => [s.key, s]));
    const customCount = [...pageSlots.values()].filter((s) => s.override).length;
    return { ...page, sections, customCount };
  }).filter((page) => page.sections.length > 0);
}

// DOM id of a section on the Site images page, shared by the page and its nav.
export const sectionAnchor = (id: string) => `section-${id}`;

// Small preview of a Cloudinary image (the site's own defaults are returned as is).
export function thumbnailUrl(url: string, width = 640): string {
  const marker = "/image/upload/";
  const i = url.indexOf(marker);
  if (i === -1 || !url.startsWith("https://res.cloudinary.com/")) return url;
  const at = i + marker.length;
  return `${url.slice(0, at)}f_auto,q_auto,c_limit,w_${width}/${url.slice(at)}`;
}
