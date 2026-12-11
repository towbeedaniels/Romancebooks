import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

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
    const { chapters: rawChapters } = await request.json()

    if (typeof rawChapters !== 'string' || !rawChapters.trim()) {
      return NextResponse.json({ error: 'No chapter text provided' }, { status: 400 })
    }

    const books = await sql`SELECT id FROM "Book" WHERE id = ${bookId}`
    if (books.length === 0) {
      return NextResponse.json({ error: 'Book not found' }, { status: 404 })
    }

    const last = await sql`
      SELECT number FROM "Chapter" WHERE "bookId" = ${bookId}
      ORDER BY number DESC LIMIT 1
    `
    let startNumber = last.length ? last[0].number + 1 : 1

    const chapters: { title: string; content: string; number: number }[] = []

    const chapterPattern = /^Chapter\s+(\d+)[:\s]*(.+)$/i
    const lines = rawChapters.split('\n')

    let currentChapter: { title: string; content: string; number: number } | null = null

    for (const line of lines) {
      const match = line.match(chapterPattern)
      if (match) {
        if (currentChapter) {
          chapters.push(currentChapter)
        }
        currentChapter = {
          title: `Chapter ${match[1]}: ${match[2].trim()}`,
          content: '',
          number: startNumber++,
        }
      } else if (currentChapter) {
        currentChapter.content += (currentChapter.content ? '\n' : '') + line
      }
    }

    if (currentChapter) {
      chapters.push(currentChapter)
    }

    if (chapters.length === 0) {
      chapters.push({
        title: 'Full Book',
        content: rawChapters,
        number: startNumber,
      })
    }

    const inserts = chapters.map(
      (ch) => sql`
        INSERT INTO "Chapter" ("bookId", title, content, number)
        VALUES (${bookId}, ${ch.title}, ${ch.content}, ${ch.number})
        RETURNING *
      `
    )
    const created = (await sql.transaction(inserts as any)).flat()

    return NextResponse.json(created)
  } catch (error: any) {
    console.error('Bulk import chapters error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
