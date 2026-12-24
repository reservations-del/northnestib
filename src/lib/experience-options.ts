// Fixed option lists recovered from the legacy tool (see
// /experience-database-architecture.md). Fields not listed here
// (experience_type, ideal_season, challenges, stay_option, ideal_for, tags)
// didn't have their full option sets captured, so they're free-form tag
// inputs in the form instead of fixed checkboxes.

export const STATES = [
  "Arunachal Pradesh",
  "Assam",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Sikkim",
  "Tripura",
] as const;

export const DURATIONS = [
  "Under 2 hours",
  "Half day (2-4 hours)",
  "Full day (5-8 hours)",
  "1 night / 2 days",
  "2 nights / 3 days",
  "3-5 days",
  "6-9 days",
  "10+ days",
] as const;

export const DIFFICULTIES = [
  "Easy",
  "Easy to Moderate",
  "Moderate",
  "Moderate to Challenging",
  "Challenging",
  "Extreme",
] as const;

export const AGE_GROUPS = [
  "Kids (5-12)",
  "Teens (13-17)",
  "Young adults (18-30)",
  "Adults (31-50)",
  "Mature (51-65)",
  "Seniors (65+)",
  "All ages",
] as const;

export const TRANSPORT_OPTIONS = [
  "Shared sumo / jeep",
  "Private cab (sedan)",
  "Private cab (SUV)",
  "Tempo traveller",
  "Self-drive",
  "Motorbike",
  "Ferry / boat",
  "Train + road transfer",
  "Flight + road transfer",
  "Helicopter",
  "On foot",
] as const;

export const FOOD_OPTIONS = [
  "Home-cooked local meals",
  "Tribal cuisine",
  "Assamese thali",
  "Vegetarian available",
  "Vegan available",
  "Jain / no onion-garlic",
  "Continental available",
  "Packed meals",
  "Self-arranged",
] as const;

export type ContactEntry = {
  name: string;
  phone: string;
  note: string;
};

export const emptyContact = (): ContactEntry => ({ name: "", phone: "", note: "" });

export const dropBlankContacts = (contacts: ContactEntry[]) =>
  contacts.filter((c) => c.name.trim() || c.phone.trim() || c.note.trim());

// Journey fitness levels (public "Fitness level" on a journey page).
export const FITNESS_LEVELS = [
  "Basic: short, easy walks",
  "Moderate: a few hours on foot most days",
  "Good: long walks, some steep ground",
  "High: full-day treks at altitude",
] as const;

// Search-result lengths Google shows before truncating; the form counts
// against these but doesn't enforce them.
export const SEO_TITLE_TARGET = 60;
export const SEO_DESCRIPTION_TARGET = 160;
