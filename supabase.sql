-- Run this in Supabase SQL Editor
-- Enable pgcrypto extension for UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create enum types
DO $$ BEGIN
  CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "TransactionType" AS ENUM ('DEPOSIT', 'PURCHASE', 'REFUND');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "TransactionStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- User table
CREATE TABLE IF NOT EXISTS "User" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  password TEXT NOT NULL,
  "role" "Role" DEFAULT 'USER',
  "walletBalance" REAL DEFAULT 0,
  "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT now(),
  "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Book table
CREATE TABLE IF NOT EXISTS "Book" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  description TEXT NOT NULL,
  "coverImage" TEXT,
  price REAL DEFAULT 100,
  "isPublished" BOOLEAN DEFAULT false,
  "isFree" BOOLEAN DEFAULT false,
  "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT now(),
  "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Chapter table
CREATE TABLE IF NOT EXISTS "Chapter" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "bookId" TEXT NOT NULL REFERENCES "Book"(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT now(),
  "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Purchase table
CREATE TABLE IF NOT EXISTS "Purchase" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "bookId" TEXT NOT NULL REFERENCES "Book"(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE("userId", "bookId")
);

-- WalletTransaction table
CREATE TABLE IF NOT EXISTS "WalletTransaction" (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  amount REAL NOT NULL,
  type "TransactionType" NOT NULL,
  reference TEXT UNIQUE NOT NULL,
  status "TransactionStatus" DEFAULT 'PENDING',
  "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS "Chapter_bookId" ON "Chapter"("bookId");
CREATE INDEX IF NOT EXISTS "Purchase_userId" ON "Purchase"("userId");
CREATE INDEX IF NOT EXISTS "Purchase_bookId" ON "Purchase"("bookId");
CREATE INDEX IF NOT EXISTS "WalletTransaction_userId" ON "WalletTransaction"("userId");
CREATE INDEX IF NOT EXISTS "WalletTransaction_reference" ON "WalletTransaction"(reference);