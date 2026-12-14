import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const published = searchParams.get('published')
    const limitParam = searchParams.get('limit')
    const limit = limitParam ? Math.min(Math.max(parseInt(limitParam, 10) || 0, 1), 100) : null

    const chapterSelect = `COALESCE((
      SELECT jsonb_agg(c ORDER BY c.number)
      FROM (SELECT id, number, title FROM "Chapter" WHERE "bookId" = b.id) c
    ), '[]'::jsonb) AS chapters`

    let books: any[]
    if (published !== null && published !== 'all') {
      const publishedBool = published === 'true'
      books = limit
        ? await sql.query(
            `SELECT b.*, ${chapterSelect} FROM "Book" b WHERE b."isPublished" = $1 ORDER BY b."createdAt" DESC LIMIT $2`,
            [publishedBool, limit]
          )
        : await sql.query(
            `SELECT b.*, ${chapterSelect} FROM "Book" b WHERE b."isPublished" = $1 ORDER BY b."createdAt" DESC`,
            [publishedBool]
          )
    } else {
      books = limit
        ? await sql.query(
            `SELECT b.*, ${chapterSelect} FROM "Book" b ORDER BY b."createdAt" DESC LIMIT $1`,
            [limit]
          )
        : await sql.query(`SELECT b.*, ${chapterSelect} FROM "Book" b ORDER BY b."createdAt" DESC`)
    }

    return NextResponse.json(books || [])
  } catch (error: any) {
    console.error('Get books error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const title = body.title
    const author = body.author
    const description = body.description
    const coverImage = body.coverImage ?? body.cover_image ?? null
    const price = body.price ?? 100
    const isFree = body.isFree ?? body.is_free ?? false
    const genre = body.genre ?? null
    const freeChapterCount = Math.max(parseInt(body.freeChapterCount ?? body.free_chapter_count ?? 0, 10) || 0, 0)
    const tags: string[] = (Array.isArray(body.tags)
      ? body.tags
      : typeof body.tags === 'string'
        ? body.tags.split(',')
        : []
    ).map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 20)
    const isSerial = !!(body.isSerial ?? body.is_serial ?? false)
    const chapterPriceNum = Number(body.chapterPrice ?? body.chapter_price ?? 100)
    const chapterPrice = Number.isFinite(chapterPriceNum) && chapterPriceNum >= 0 ? chapterPriceNum : 100
    const serialCapNum = Number(body.serialCap ?? body.serial_cap ?? 800)
    const serialCap = Number.isFinite(serialCapNum) && serialCapNum >= 0 ? serialCapNum : 800
    const priceNum = Number(price)
    const safePrice = Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : 100

    if (!title || !author || !description) {
      return NextResponse.json(
        { error: 'Title, author, and description are required' },
        { status: 400 }
      )
    }

    const rows = await sql`
      INSERT INTO "Book" (title, author, description, "coverImage", price, "isFree", "isPublished", genre, "freeChapterCount", tags, "isSerial", "chapterPrice", "serialCap")
      VALUES (${title}, ${author}, ${description}, ${coverImage}, ${safePrice}, ${isFree || false}, false, ${genre}, ${freeChapterCount}, ${tags}, ${isSerial}, ${chapterPrice}, ${serialCap})
      RETURNING *`
    const book = rows[0]

    return NextResponse.json(book)
  } catch (error: any) {
    console.error('Create book error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}
