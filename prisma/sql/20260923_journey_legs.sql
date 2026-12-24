-- Adds per-day route legs to the Journeys builder (journey_days.legs).
-- Additive only. Applied with: npx prisma db execute --file prisma/sql/20260923_journey_legs.sql
-- (Not via db push: the shared database also holds the public site's
-- enquiries/subscribers tables, which db push would drop.)

ALTER TABLE "journey_days" ADD COLUMN IF NOT EXISTS "legs" JSONB NOT NULL DEFAULT '[]';
