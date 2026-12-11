-- Geestory schema for Neon (Postgres)
-- Apply with: psql "$DATABASE_URL" -f neon-schema.sql
-- or: node --env-file=.env.local scripts/create-tables.mjs
-- Safe to re-run: creates use IF NOT EXISTS and alters add missing columns.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS "User" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  password TEXT,
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  "walletBalance" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Social-login accounts (Google/Facebook) have no password
ALTER TABLE "User" ALTER COLUMN password DROP NOT NULL;

CREATE TABLE IF NOT EXISTS "Book" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  description TEXT NOT NULL,
  "coverImage" TEXT,
  price DOUBLE PRECISION NOT NULL DEFAULT 100,
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "isFree" BOOLEAN NOT NULL DEFAULT false,
  genre TEXT,
  "freeChapterCount" INTEGER NOT NULL DEFAULT 0,
  tags TEXT[] NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Upgrade path for databases created before genre/freeChapterCount/tags existed
ALTER TABLE "Book" ADD COLUMN IF NOT EXISTS genre TEXT;
ALTER TABLE "Book" ADD COLUMN IF NOT EXISTS "freeChapterCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Book" ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}';
-- Serials: pay-per-chapter books (first freeChapterCount chapters free, then
-- chapterPrice per chapter with a whole-serial spend cap; see
-- docs/suspense-engine.md). Non-serial books keep the one-price Purchase.
ALTER TABLE "Book" ADD COLUMN IF NOT EXISTS "isSerial" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Book" ADD COLUMN IF NOT EXISTS "chapterPrice" DOUBLE PRECISION NOT NULL DEFAULT 100;
ALTER TABLE "Book" ADD COLUMN IF NOT EXISTS "serialCap" DOUBLE PRECISION NOT NULL DEFAULT 800;
CREATE INDEX IF NOT EXISTS "Book_tags_gin_idx" ON "Book" USING GIN (tags);

CREATE TABLE IF NOT EXISTS "Chapter" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "bookId" TEXT NOT NULL REFERENCES "Book"(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Spoiler-safe chapter discussion: one thread per chapter, only readers who
-- can read that chapter can see/post (enforced in the gist API route).
CREATE TABLE IF NOT EXISTS "ChapterComment" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "bookId" TEXT NOT NULL REFERENCES "Book"(id) ON DELETE CASCADE,
  "chapterId" TEXT NOT NULL REFERENCES "Chapter"(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "ChapterComment_chapterId_idx" ON "ChapterComment" ("chapterId");

CREATE TABLE IF NOT EXISTS "Purchase" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "bookId" TEXT NOT NULL REFERENCES "Book"(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("userId", "bookId")
);

-- Per-chapter unlocks for serials: one row per unlocked chapter. pricePaid
-- sums to what the reader actually paid (last row absorbs the serial cap).
CREATE TABLE IF NOT EXISTS "ChapterPurchase" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "bookId" TEXT NOT NULL REFERENCES "Book"(id) ON DELETE CASCADE,
  "chapterId" TEXT NOT NULL REFERENCES "Chapter"(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  "pricePaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("userId", "chapterId")
);
CREATE INDEX IF NOT EXISTS "ChapterPurchase_userId_idx" ON "ChapterPurchase" ("userId");
CREATE INDEX IF NOT EXISTS "ChapterPurchase_bookId_idx" ON "ChapterPurchase" ("bookId");

CREATE TABLE IF NOT EXISTS "WalletTransaction" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  amount DOUBLE PRECISION NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('DEPOSIT', 'PURCHASE', 'REFUND')),
  reference TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'COMPLETED', 'FAILED')),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "PasswordResetToken" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "tokenHash" TEXT NOT NULL UNIQUE,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "usedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "PasswordResetToken_userId_idx" ON "PasswordResetToken" ("userId");

CREATE INDEX IF NOT EXISTS "Chapter_bookId_idx" ON "Chapter" ("bookId");
CREATE INDEX IF NOT EXISTS "Purchase_userId_idx" ON "Purchase" ("userId");
CREATE INDEX IF NOT EXISTS "Purchase_bookId_idx" ON "Purchase" ("bookId");
CREATE INDEX IF NOT EXISTS "WalletTransaction_userId_idx" ON "WalletTransaction" ("userId");

-- Cross-device reading progress + spoiler gating: anchor is a paragraph
-- index within the chapter; maxChapterReached gates gist rooms.
CREATE TABLE IF NOT EXISTS "ReadingProgress" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "bookId" TEXT NOT NULL REFERENCES "Book"(id) ON DELETE CASCADE,
  "chapterNumber" INTEGER NOT NULL,
  anchor INTEGER NOT NULL DEFAULT 0,
  percent DOUBLE PRECISION NOT NULL DEFAULT 0,
  "maxChapterReached" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE ("userId", "bookId")
);
CREATE INDEX IF NOT EXISTS "ReadingProgress_userId_idx" ON "ReadingProgress" ("userId");
ALTER TABLE "ReadingProgress" ADD COLUMN IF NOT EXISTS "maxChapterReached" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ReadingProgress" ADD COLUMN IF NOT EXISTS "readThrough" INTEGER NOT NULL DEFAULT 0;
