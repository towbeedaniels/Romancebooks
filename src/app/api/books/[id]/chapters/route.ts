import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const books = await sql`
      SELECT * FROM "Book" WHERE id = ${id}
    `
    if (books.length === 0) {
      return NextResponse.json({ error: 'Book not found' }, { status: 404 })
    }
    const book = books[0]

    const session = await getServerSession(authOptions)
    const userId = session ? (session.user as any).id : null

    let hasPurchased = false
    const ownedChapterIds = new Set<string>()
    if (userId) {
      const purchase = await sql`
        SELECT id FROM "Purchase" WHERE "userId" = ${userId} AND "bookId" = ${id}
      `
      hasPurchased = purchase.length > 0
      const owned = await sql`
        SELECT "chapterId" FROM "ChapterPurchase" WHERE "userId" = ${userId} AND "bookId" = ${id}
      `
      for (const o of owned as any[]) ownedChapterIds.add(o.chapterId)
    }

    const chapters = await sql`
      SELECT * FROM "Chapter" WHERE "bookId" = ${id} ORDER BY number ASC
    `

    const freeCount = book.freeChapterCount ?? 0
    const result = chapters.map((ch: any) => {
      const canRead = !!userId && (hasPurchased || book.isFree || ch.number <= freeCount || ownedChapterIds.has(ch.id))
      if (!canRead) {
        return {
          id: ch.id,
          bookId: ch.bookId,
          number: ch.number,
          title: ch.title,
          content: null,
          locked: true,
          createdAt: ch.createdAt,
          updatedAt: ch.updatedAt,
        }
      }
      return ch
    })

    return NextResponse.json(result)
  } catch (error: any) {
    console.error('Get chapters error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: bookId } = await params
    const { title, content, number } = await request.json()

    if (!title || !content) {
      return NextResponse.json(
        { error: 'Title and content are required' },
        { status: 400 }
      )
    }

    const books = await sql`SELECT id FROM "Book" WHERE id = ${bookId}`
    if (books.length === 0) {
      return NextResponse.json({ error: 'Book not found' }, { status: 404 })
    }

    const last = await sql`
      SELECT number FROM "Chapter" WHERE "bookId" = ${bookId}
      ORDER BY number DESC LIMIT 1
    `
    const chapterNumber =
      number != null ? parseInt(number, 10) : last.length ? last[0].number + 1 : 1

    const rows = await sql`
      INSERT INTO "Chapter" ("bookId", title, content, number)
      VALUES (${bookId}, ${title}, ${content}, ${chapterNumber})
      RETURNING *
    `

    return NextResponse.json(rows[0])
  } catch (error: any) {
    console.error('Create chapter error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
