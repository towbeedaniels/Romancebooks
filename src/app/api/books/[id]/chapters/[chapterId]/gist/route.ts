import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { sql } from '@/lib/neon'

async function loadChapter(bookId: string, chapterId: string) {
  const books = await sql`SELECT * FROM "Book" WHERE id = ${bookId}`
  const book = books[0]
  if (!book) return { error: NextResponse.json({ error: 'Book not found' }, { status: 404 }) }
  const chapters = await sql`SELECT * FROM "Chapter" WHERE id = ${chapterId} AND "bookId" = ${bookId}`
  const chapter = chapters[0]
  if (!chapter) return { error: NextResponse.json({ error: 'Chapter not found' }, { status: 404 }) }
  return { book, chapter }
}

async function canRead(book: any, chapter: any, userId?: string) {
  if (!userId) return false
  if (Boolean(book.isFree) || chapter.number <= (book.freeChapterCount || 0)) return true
  if (!userId) return false
  const purchases = await sql`SELECT id FROM "Purchase" WHERE "userId" = ${userId} AND "bookId" = ${book.id}`
  if (purchases.length === 0) {
    const chapterPurchases = await sql`SELECT id FROM "ChapterPurchase" WHERE "userId" = ${userId} AND "chapterId" = ${chapter.id}`
    if (chapterPurchases.length === 0) return false
  }
  const progress = await sql`SELECT "maxChapterReached" FROM "ReadingProgress" WHERE "userId" = ${userId} AND "bookId" = ${book.id}`
  const maxReached = progress[0]?.maxChapterReached || 0
  return chapter.number <= Math.max(maxReached, 1)
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; chapterId: string }> }
) {
  const { id, chapterId } = await params
  const session = await getServerSession(authOptions)
  const userId = (session?.user as any)?.id as string | undefined

  const loaded = await loadChapter(id, chapterId)
  if (loaded.error) return loaded.error
  if (!(await canRead(loaded.book, loaded.chapter, userId))) {
    return NextResponse.json(
      { error: 'Finish this chapter by unlocking the book to join its gist room', requiresPurchase: true },
      { status: 403 }
    )
  }

  const comments = await sql`
    SELECT c.*, u.name AS "userName"
    FROM "ChapterComment" c
    JOIN "User" u ON u.id = c."userId"
    WHERE c."chapterId" = ${chapterId}
    ORDER BY c."createdAt" DESC
    LIMIT 100
  `
  return NextResponse.json({ comments })
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; chapterId: string }> }
) {
  const { id, chapterId } = await params
  const session = await getServerSession(authOptions)
  const userId = (session?.user as any)?.id as string | undefined
  if (!userId) {
    return NextResponse.json({ error: 'Please login to join the gist' }, { status: 401 })
  }

  const loaded = await loadChapter(id, chapterId)
  if (loaded.error) return loaded.error
  if (!(await canRead(loaded.book, loaded.chapter, userId))) {
    return NextResponse.json(
      { error: 'Unlock this book to join the gist room', requiresPurchase: true },
      { status: 403 }
    )
  }

  const { body } = await req.json().catch(() => ({}))
  const text = typeof body === 'string' ? body.trim() : ''
  if (!text || text.length > 500) {
    return NextResponse.json({ error: 'Gist must be between 1 and 500 characters' }, { status: 400 })
  }

  const rows = await sql`
    INSERT INTO "ChapterComment" ("userId", "bookId", "chapterId", body)
    VALUES (${userId}, ${id}, ${chapterId}, ${text})
    RETURNING *
  `
  return NextResponse.json(
    { comment: { ...rows[0], userName: session?.user?.name || 'Reader' } },
    { status: 201 }
  )
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; chapterId: string }> }
) {
  const { chapterId } = await params
  const session = await getServerSession(authOptions)
  const userId = (session?.user as any)?.id as string | undefined
  if (!userId) {
    return NextResponse.json({ error: 'Please login' }, { status: 401 })
  }

  const commentId = req.nextUrl.searchParams.get('commentId')
  if (!commentId) {
    return NextResponse.json({ error: 'commentId is required' }, { status: 400 })
  }

  const deleted = await sql`
    DELETE FROM "ChapterComment"
    WHERE id = ${commentId} AND "chapterId" = ${chapterId} AND "userId" = ${userId}
    RETURNING id
  `
  if (!deleted.length) {
    return NextResponse.json({ error: 'Comment not found' }, { status: 404 })
  }
  return NextResponse.json({ success: true })
}
