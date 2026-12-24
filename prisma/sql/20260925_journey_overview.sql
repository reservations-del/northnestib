-- Adds a short overview (max 2,500 characters, enforced in the app) to journeys.
-- Additive only. Applied with: npx prisma db execute --file prisma/sql/20260925_journey_overview.sql
-- (Not via db push: the shared database also holds the public site's
-- enquiries/subscribers tables, which db push would drop.)

-- AlterTable
ALTER TABLE "journeys" ADD COLUMN IF NOT EXISTS "overview" TEXT NOT NULL DEFAULT '';
