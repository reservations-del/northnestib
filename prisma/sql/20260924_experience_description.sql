-- Adds a free-text description to experiences.
-- Additive only. Applied with: npx prisma db execute --file prisma/sql/20260924_experience_description.sql
-- (Not via db push: the shared database also holds the public site's
-- enquiries/subscribers tables, which db push would drop.)

-- AlterTable
ALTER TABLE "experiences" ADD COLUMN IF NOT EXISTS "description" TEXT NOT NULL DEFAULT '';
