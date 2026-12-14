import { getServerSession } from 'next-auth/next'
import { NextResponse } from 'next/server'
import { authOptions } from '@/lib/auth'
import { sql } from '@/lib/neon'

export async function GET() {
  const session = await getServerSession(authOptions)
  const userId = (session?.user as any)?.id
  if (!userId) {
    return NextResponse.json({ error: 'Please login' }, { status: 401 })
  }

  try {
    const rows = (await sql`
      SELECT bp."bookId", bp."maxChapterReached", b.title, b."coverImage", c.number, c.title AS "chapterTitle"
      FROM "ReadingProgress" bp
      JOIN "Book" b ON b.id = bp."bookId"
      JOIN "Chapter" c ON c."bookId" = b.id
      WHERE bp."userId" = ${userId}
        AND bp."maxChapterReached" >= 1
        AND c.number > bp."maxChapterReached"
        AND (
          b."isFree"
          OR c.number <= b."freeChapterCount"
          OR EXISTS (SELECT 1 FROM "Purchase" p WHERE p."userId" = ${userId} AND p."bookId" = b.id)
          OR EXISTS (SELECT 1 FROM "ChapterPurchase" cp WHERE cp."userId" = ${userId} AND cp."chapterId" = c.id)
        )
      ORDER BY b.title, c.number ASC
    `) as any[]

    const byBook = new Map<string, any>()
    for (const r of rows) {
      if (!byBook.has(r.bookId)) {
        byBook.set(r.bookId, {
          bookId: r.bookId,
          title: r.title,
          coverImage: r.coverImage,
          newChapters: [],
          latestNumber: r.number,
          count: 0,
        })
      }
      const entry = byBook.get(r.bookId)
      entry.newChapters.push({ number: r.number, title: r.chapterTitle })
      entry.latestNumber = Math.max(entry.latestNumber, r.number)
      entry.count = entry.newChapters.length
    }

    const notifications = [...byBook.values()]
    const totalNewChapters = notifications.reduce((sum, n) => sum + n.count, 0)
    return NextResponse.json({ notifications, totalNewChapters })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Failed to load notifications' }, { status: 500 })
  }
}
