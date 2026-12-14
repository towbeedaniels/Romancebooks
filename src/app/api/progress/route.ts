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
    SELECT rp.*, b.title AS "bookTitle", c.title AS "chapterTitle"
    FROM "ReadingProgress" rp
    JOIN "Book" b ON b.id = rp."bookId"
    LEFT JOIN "Chapter" c ON c."bookId" = rp."bookId" AND c.number = rp."chapterNumber"
    WHERE rp."userId" = ${userId}
    ORDER BY rp."updatedAt" DESC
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
  const readThroughRaw = Number(body?.readThrough ?? 0)
  const readThrough = Number.isFinite(readThroughRaw) ? Math.max(0, Math.floor(readThroughRaw)) : 0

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
    INSERT INTO "ReadingProgress" ("userId", "bookId", "chapterNumber", anchor, percent, "maxChapterReached", "readThrough")
    VALUES (${userId}, ${bookId}, ${chapterNumber}, ${Math.floor(anchor)}, ${percent}, ${chapterNumber}, ${readThrough})
    ON CONFLICT ("userId", "bookId") DO UPDATE SET
      "chapterNumber" = EXCLUDED."chapterNumber",
      anchor = EXCLUDED.anchor,
      percent = EXCLUDED.percent,
      "maxChapterReached" = GREATEST("ReadingProgress"."maxChapterReached", EXCLUDED."maxChapterReached"),
      "readThrough" = GREATEST("ReadingProgress"."readThrough", EXCLUDED."readThrough"),
      "updatedAt" = now()
    RETURNING *
  `

  return NextResponse.json({ progress: rows[0] })
}
