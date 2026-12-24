-- Journey safety/permit/SEO/gallery/homepage fields, alt text on every image,
-- readable experience URLs, and the Short Escapes table.
-- Additive only (plus backfills), in one transaction.
-- Applied with: npx prisma db execute --file prisma/sql/20260924_journey_details_escapes.sql
-- (Not via db push: the shared database also holds the public site's
-- enquiries/subscribers tables, which db push would drop.)

BEGIN;

-- ── Journeys ────────────────────────────────────────────────────────────
ALTER TABLE "journeys" ADD COLUMN "activity_hours" TEXT NOT NULL DEFAULT '',
ADD COLUMN "cover_image_alt" TEXT NOT NULL DEFAULT '',
ADD COLUMN "featured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "fitness_level" TEXT NOT NULL DEFAULT '',
ADD COLUMN "gallery" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "max_altitude" TEXT NOT NULL DEFAULT '',
ADD COLUMN "not_suitable_for" TEXT[],
ADD COLUMN "permits_foreign" TEXT NOT NULL DEFAULT '',
ADD COLUMN "permits_indian" TEXT NOT NULL DEFAULT '',
ADD COLUMN "road_conditions" TEXT NOT NULL DEFAULT '',
ADD COLUMN "seo_description" TEXT NOT NULL DEFAULT '',
ADD COLUMN "seo_title" TEXT NOT NULL DEFAULT '',
ADD COLUMN "sort_order" INTEGER NOT NULL DEFAULT 0;

-- Existing rows: an empty list rather than NULL, and a display order that
-- keeps today's public order (oldest first).
UPDATE "journeys" SET "not_suitable_for" = '{}' WHERE "not_suitable_for" IS NULL;
UPDATE "journeys" j SET "sort_order" = o.rn
FROM (SELECT "id", row_number() OVER (ORDER BY "created_at", "id") AS rn FROM "journeys") o
WHERE j."id" = o."id";

ALTER TABLE "journey_days" ADD COLUMN "image_alt" TEXT NOT NULL DEFAULT '';

-- ── Experiences ─────────────────────────────────────────────────────────
ALTER TABLE "experiences" ADD COLUMN "cover_image_alt" TEXT NOT NULL DEFAULT '',
ADD COLUMN "slug" TEXT;

-- Same rule as slugify() in src/lib/journey-payload.ts: lowercase, runs of
-- anything but a-z0-9 become "-", trimmed, 80 chars. Duplicates get -2, -3…
UPDATE "experiences" e SET "slug" = s.slug
FROM (
  SELECT "id", base || CASE WHEN rn > 1 THEN '-' || rn ELSE '' END AS slug
  FROM (
    SELECT "id", base, row_number() OVER (PARTITION BY base ORDER BY "created_at", "id") AS rn
    FROM (
      SELECT "id", "created_at",
        COALESCE(NULLIF(left(trim(both '-' from regexp_replace(lower("name"), '[^a-z0-9]+', '-', 'g')), 80), ''), 'experience') AS base
      FROM "experiences"
    ) b
  ) r
) s
WHERE e."id" = s."id" AND e."slug" IS NULL;

ALTER TABLE "experiences" ALTER COLUMN "slug" SET NOT NULL;
CREATE UNIQUE INDEX "experiences_slug_key" ON "experiences"("slug");

-- ── Journal ─────────────────────────────────────────────────────────────
ALTER TABLE "journal_posts" ADD COLUMN "cover_image_alt" TEXT NOT NULL DEFAULT '';

-- ── Short Escapes ───────────────────────────────────────────────────────
CREATE TABLE "short_escapes" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "district" TEXT,
    "location_name" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "activities" TEXT[],
    "description" TEXT NOT NULL DEFAULT '',
    "duration_label" TEXT,
    "price_label" TEXT,
    "cover_image_url" TEXT,
    "cover_image_public_id" TEXT,
    "cover_image_alt" TEXT NOT NULL DEFAULT '',
    "gallery" JSONB NOT NULL DEFAULT '[]',
    "images" TEXT[],
    "published" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "short_escapes_pkey" PRIMARY KEY ("id")
);

COMMIT;
