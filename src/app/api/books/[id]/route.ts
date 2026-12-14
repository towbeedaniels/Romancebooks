import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

const PUT_COLUMNS: Record<string, string> = {
  title: 'title',
  author: 'author',
  description: 'description',
  coverImage: 'coverImage',
  cover_image: 'coverImage',
  price: 'price',
  isFree: 'isFree',
  is_free: 'isFree',
  isPublished: 'isPublished',
  is_published: 'isPublished',
  genre: 'genre',
  freeChapterCount: 'freeChapterCount',
  free_chapter_count: 'freeChapterCount',
  tags: 'tags',
  isSerial: 'isSerial',
  is_serial: 'isSerial',
  chapterPrice: 'chapterPrice',
  chapter_price: 'chapterPrice',
  serialCap: 'serialCap',
  serial_cap: 'serialCap'
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params

    const bookRows = await sql`SELECT * FROM "Book" WHERE id = ${id} LIMIT 1`
    const book = bookRows[0]

    if (!book) {
      return NextResponse.json({ error: 'Book not found' }, { status: 404 })
    }

    const session = await getServerSession(authOptions)
    const userId = session ? (session.user as any).id : null
    const requiresLogin = !userId
    let hasPurchased = false
    let ownedChapterNumbers: number[] = []
    let paidForSerial = 0

    if (userId) {
      const purchase = await sql`SELECT id FROM "Purchase" WHERE "userId" = ${userId} AND "bookId" = ${id} LIMIT 1`
      hasPurchased = purchase.length > 0

      if (book.isSerial) {
        const owned = await sql`SELECT number, "pricePaid" FROM "ChapterPurchase" WHERE "userId" = ${userId} AND "bookId" = ${id}`
        ownedChapterNumbers = owned.map((o: any) => o.number)
        paidForSerial = owned.reduce((sum: number, o: any) => sum + (Number(o.pricePaid) || 0), 0)
      }
    }
    const ownedSet = new Set(ownedChapterNumbers)

    const allChapters = await sql`SELECT * FROM "Chapter" WHERE "bookId" = ${id} ORDER BY number ASC`

    // Login-to-read: anonymous callers never receive chapter content (not
    // even free previews) so reading is tied to an account and progress can
    // be monitored. Metadata (titles, word counts, reading times) stays
    // public. Signed-in callers get content only for chapters they may read
    // (purchased book, free book, or within the free preview count);
    // locked chapters are stubs with content: null.
    const freeCount = book.freeChapterCount || 0
    const chapters = allChapters.map((ch: any) => {
      const canRead = !!userId && (hasPurchased || book.isFree || ch.number <= freeCount || ownedSet.has(ch.number))
      // Reading-time metadata is safe to expose even for locked chapters
      // (word counts only, never content).
      const wordCount = typeof ch.content === 'string' && ch.content.trim()
        ? ch.content.trim().split(/\s+/).length
        : 0
      const readMinutes = wordCount > 0 ? Math.max(1, Math.round(wordCount / 200)) : 0
      return canRead
        ? { ...ch, wordCount, readMinutes }
        : { id: ch.id, bookId: ch.bookId, number: ch.number, title: ch.title, content: null, locked: true, ...(requiresLogin ? { requiresLogin: true } : {}), wordCount, readMinutes, createdAt: ch.createdAt, updatedAt: ch.updatedAt }
    })

    return NextResponse.json({
      id: book.id,
      title: book.title,
      author: book.author,
      description: book.description,
      price: book.price,
      coverImage: book.coverImage,
      isFree: book.isFree,
      isPublished: book.isPublished,
      genre: book.genre,
      freeChapterCount: freeCount,
      isSerial: !!book.isSerial,
      chapterPrice: book.chapterPrice == null ? 100 : Number(book.chapterPrice),
      serialCap: book.serialCap == null ? 800 : Number(book.serialCap),
      ownedChapterNumbers,
      paidForSerial,
      tags: book.tags || [],
      chapters,
      hasPurchased,
      requiresLogin,
      canReadFree: book.isFree || freeCount > 0
    })
  } catch (error: any) {
    console.error('Get book error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const data = await request.json()

    if (data.tags !== undefined) {
      data.tags = (Array.isArray(data.tags)
        ? data.tags
        : typeof data.tags === 'string'
          ? data.tags.split(',')
          : []
      ).map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 20)
    }

    const sets: string[] = []
    const values: unknown[] = []
    const seen = new Set<string>()
    for (const [key, value] of Object.entries(data)) {
      const col = PUT_COLUMNS[key]
      if (!col || seen.has(col) || value === undefined) continue
      seen.add(col)
      values.push(value)
      sets.push(`"${col}" = $${values.length}`)
    }

    if (sets.length === 0) {
      return NextResponse.json({ error: 'No updatable fields provided' }, { status: 400 })
    }

    values.push(id)
    const rows = await sql.query(
      `UPDATE "Book" SET ${sets.join(', ')}, "updatedAt" = now() WHERE id = $${values.length} RETURNING *`,
      values as never[]
    )

    return NextResponse.json(rows[0])
  } catch (error: any) {
    console.error('Update book error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    await sql`DELETE FROM "Book" WHERE id = ${id}`

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Delete book error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}
