-- Adds the Journeys itinerary builder tables (journeys, journey_days).
-- Additive only. Applied with: npx prisma db execute --file prisma/sql/20260923_journeys.sql
-- (Not via db push: the shared database also holds the public site's
-- enquiries/subscribers tables, which db push would drop.)

-- CreateTable
CREATE TABLE "journeys" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "states" TEXT[],
    "route" TEXT NOT NULL DEFAULT '',
    "days" INTEGER NOT NULL,
    "nights" INTEGER NOT NULL,
    "season" TEXT NOT NULL DEFAULT '',
    "start_point" TEXT NOT NULL DEFAULT '',
    "end_point" TEXT NOT NULL DEFAULT '',
    "summary" TEXT NOT NULL DEFAULT '',
    "difficulty" TEXT NOT NULL DEFAULT '',
    "price_label" TEXT NOT NULL DEFAULT '',
    "tags" TEXT[],
    "notes" TEXT NOT NULL DEFAULT '',
    "published" BOOLEAN NOT NULL DEFAULT false,
    "cover_image_url" TEXT,
    "cover_image_public_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "journeys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journey_days" (
    "id" TEXT NOT NULL,
    "journey_id" TEXT NOT NULL,
    "day_number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "drive" TEXT NOT NULL DEFAULT '',
    "experiences" TEXT[],
    "inclusions" TEXT[],
    "exclusions" TEXT[],
    "image_url" TEXT,
    "image_public_id" TEXT,

    CONSTRAINT "journey_days_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "journeys_slug_key" ON "journeys"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "journey_days_journey_id_day_number_key" ON "journey_days"("journey_id", "day_number");

-- AddForeignKey
ALTER TABLE "journey_days" ADD CONSTRAINT "journey_days_journey_id_fkey" FOREIGN KEY ("journey_id") REFERENCES "journeys"("id") ON DELETE CASCADE ON UPDATE CASCADE;

