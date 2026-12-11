import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

const CHAPTER_COLUMNS = ['title', 'content', 'number'] as const

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    const { chapterId } = await params

    const chapters = await sql`
      SELECT * FROM "Chapter" WHERE id = ${chapterId}
    `
    if (chapters.length === 0) {
      return NextResponse.json({ error: 'Chapter not found' }, { status: 404 })
    }
    const chapter = chapters[0]

    const books = await sql`
      SELECT "isFree", "freeChapterCount", "isSerial" FROM "Book" WHERE id = ${chapter.bookId}
    `
    const book = books[0]
    const freeCount = book?.freeChapterCount ?? 0
    const isPreview = !!book?.isFree || chapter.number <= freeCount

    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json(
        { error: 'Please login to read', requiresAuth: true, requiresLogin: true },
        { status: 401 }
      )
    }

    const userId = (session.user as any).id
    const purchase = await sql`
      SELECT id FROM "Purchase" WHERE "userId" = ${userId} AND "bookId" = ${chapter.bookId}
    `

    let chapterOwned = false
    if (purchase.length === 0 && !isPreview) {
      const chapterPurchases = await sql`
        SELECT id FROM "ChapterPurchase" WHERE "userId" = ${userId} AND "chapterId" = ${chapterId}
      `
      chapterOwned = chapterPurchases.length > 0
    }

    if (purchase.length === 0 && !chapterOwned && !isPreview) {
      return NextResponse.json(
        {
          error: book?.isSerial ? 'Unlock this chapter to keep reading' : 'Please purchase this book to read',
          requiresPurchase: true,
        },
        { status: 403 }
      )
    }

    return NextResponse.json(chapter)
  } catch (error: any) {
    console.error('Get chapter error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { chapterId } = await params
    const data = await request.json()

    const sets: string[] = []
    const values: any[] = []
    for (const col of CHAPTER_COLUMNS) {
      if (data[col] !== undefined) {
        values.push(data[col])
        sets.push(`"${col}" = $${values.length}`)
      }
    }
    if (sets.length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 })
    }
    values.push(chapterId)

    const rows = await sql.query(
      `UPDATE "Chapter" SET ${sets.join(', ')}, "updatedAt" = now() WHERE id = $${values.length} RETURNING *`,
      values
    )

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Chapter not found' }, { status: 404 })
    }
    return NextResponse.json(rows[0])
  } catch (error: any) {
    console.error('Update chapter error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { chapterId } = await params

    await sql`DELETE FROM "Chapter" WHERE id = ${chapterId}`

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Delete chapter error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
