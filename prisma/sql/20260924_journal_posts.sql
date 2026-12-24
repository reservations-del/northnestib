-- Adds the Journal tables (journal_posts).
-- Additive only. Applied with: npx prisma db execute --file prisma/sql/20260924_journal_posts.sql
-- (Not via db push: the shared database also holds the public site's
-- enquiries/subscribers tables, which db push would drop.)

-- CreateTable
CREATE TABLE IF NOT EXISTS "journal_posts" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "excerpt" TEXT NOT NULL DEFAULT '',
    "body" TEXT NOT NULL DEFAULT '',
    "author" TEXT NOT NULL DEFAULT 'Northnest',
    "read_minutes" INTEGER NOT NULL DEFAULT 0,
    "published_at" TIMESTAMP(3),
    "published" BOOLEAN NOT NULL DEFAULT false,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT[],
    "notes" TEXT NOT NULL DEFAULT '',
    "cover_image_url" TEXT,
    "cover_image_public_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "journal_posts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "journal_posts_slug_key" ON "journal_posts"("slug");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "journal_posts_published_published_at_idx" ON "journal_posts"("published", "published_at");
