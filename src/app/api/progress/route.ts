import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { sql } from '@/lib/neon'

async function requireUserId() {
  const session = await getServerSession(authOptions)
  return (session?.user as any)?.id as string | undefined
}

export async function GET() {
  const userId = await requireUserId()
  if (!userId) {
    return NextResponse.json({ error: 'Please login' }, { status: 401 })
  }
  const rows = await sql`
    SELECT * FROM "ReadingProgress"
    WHERE "userId" = ${userId}
    ORDER BY "updatedAt" DESC
  `
  return NextResponse.json({ progress: rows })
}

export async function PUT(request: Request) {
  const userId = await requireUserId()
  if (!userId) {
    return NextResponse.json({ error: 'Please login' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  const bookId = body?.bookId
  const chapterNumber = Number(body?.chapterNumber)
  const anchor = Number(body?.anchor ?? 0)
  const percent = Number(body?.percent ?? 0)

  if (
    typeof bookId !== 'string' ||
    !bookId ||
    !Number.isInteger(chapterNumber) ||
    chapterNumber < 1 ||
    !Number.isFinite(anchor) ||
    anchor < 0 ||
    !Number.isFinite(percent) ||
    percent < 0 ||
    percent > 100
  ) {
    return NextResponse.json({ error: 'Invalid progress data' }, { status: 400 })
  }

  const books = await sql`SELECT id FROM "Book" WHERE id = ${bookId}`
  if (books.length === 0) {
    return NextResponse.json({ error: 'Book not found' }, { status: 404 })
  }

  const rows = await sql`
    INSERT INTO "ReadingProgress" ("userId", "bookId", "chapterNumber", anchor, percent, "maxChapterReached")
    VALUES (${userId}, ${bookId}, ${chapterNumber}, ${Math.floor(anchor)}, ${percent}, ${chapterNumber})
    ON CONFLICT ("userId", "bookId") DO UPDATE SET
      "chapterNumber" = EXCLUDED."chapterNumber",
      anchor = EXCLUDED.anchor,
      percent = EXCLUDED.percent,
      "maxChapterReached" = GREATEST("ReadingProgress"."maxChapterReached", EXCLUDED."maxChapterReached"),
      "updatedAt" = now()
    RETURNING *
  `

  return NextResponse.json({ progress: rows[0] })
}
