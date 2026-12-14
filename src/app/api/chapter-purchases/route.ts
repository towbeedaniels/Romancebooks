import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { sendPaymentConfirmationEmail } from '@/lib/mailer'

// Per-chapter unlocks for serials (see docs/suspense-engine.md).
// mode 'next' unlocks the next locked chapter, 'bundle' the next 5,
// 'full' everything remaining. The total a reader can ever pay for one
// serial is capped at the book's serialCap — once the cap is reached,
// further unlocks are free.
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: 'Please login' }, { status: 401 })
    }

    const userId = (session.user as any).id
    const { bookId, mode } = await request.json()

    if (!bookId) {
      return NextResponse.json({ error: 'Book ID is required' }, { status: 400 })
    }

    const unlockMode = mode === 'bundle' || mode === 'full' ? mode : 'next'

    const books = await sql`SELECT * FROM "Book" WHERE id = ${bookId}`
    if (books.length === 0) {
      return NextResponse.json({ error: 'Book not found' }, { status: 404 })
    }
    const book = books[0]

    if (!book.isSerial) {
      return NextResponse.json({ error: 'Not a serial' }, { status: 400 })
    }
    if (book.isFree) {
      return NextResponse.json({ error: 'This book is free' }, { status: 400 })
    }

    const wholeBook = await sql`
      SELECT id FROM "Purchase" WHERE "userId" = ${userId} AND "bookId" = ${bookId}
    `
    if (wholeBook.length > 0) {
      return NextResponse.json({ error: 'Already purchased' }, { status: 400 })
    }

    const chapters = await sql`
      SELECT id, number FROM "Chapter" WHERE "bookId" = ${bookId} ORDER BY number ASC
    `
    const owned = await sql`
      SELECT "chapterId", number, "pricePaid" FROM "ChapterPurchase"
      WHERE "userId" = ${userId} AND "bookId" = ${bookId}
    `
    const ownedIds = new Set(owned.map((o: any) => o.chapterId))
    const alreadyPaid = owned.reduce((sum: number, o: any) => sum + (Number(o.pricePaid) || 0), 0)

    const freeCount = Number(book.freeChapterCount) || 0
    const candidates = chapters.filter(
      (ch: any) => ch.number > freeCount && !ownedIds.has(ch.id)
    )

    if (candidates.length === 0) {
      return NextResponse.json(
        { error: 'Nothing to unlock', paidForSerial: alreadyPaid },
        { status: 400 }
      )
    }

    const selected =
      unlockMode === 'full'
        ? candidates
        : unlockMode === 'bundle'
          ? candidates.slice(0, 5)
          : candidates.slice(0, 1)

    const chapterPrice = Number(book.chapterPrice) || 100
    const serialCap = Number(book.serialCap) || 0
    const capped =
      serialCap > 0 ? Math.max(serialCap - alreadyPaid, 0) : selected.length * chapterPrice
    const charge = Math.min(selected.length * chapterPrice, capped)

    const users = await sql`
      SELECT "walletBalance", email, name FROM "User" WHERE id = ${userId}
    `
    if (users.length === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }
    const balance = Number(users[0].walletBalance) || 0

    if (balance < charge) {
      return NextResponse.json(
        { error: 'Insufficient balance', balance, required: charge },
        { status: 400 }
      )
    }

    // Spread the charge across the rows so pricePaid always sums to what was
    // actually charged (the last rows absorb any cap remainder).
    let remaining = charge
    const rows = selected.map((ch: any) => {
      const pricePaid = Math.min(chapterPrice, remaining)
      remaining -= pricePaid
      return { chapterId: ch.id, number: ch.number, pricePaid }
    })

    const statements: any[] = [
      sql`UPDATE "User" SET "walletBalance" = "walletBalance" - ${charge}, "updatedAt" = now() WHERE id = ${userId} RETURNING *`,
    ]
    for (const r of rows) {
      statements.push(
        sql`INSERT INTO "ChapterPurchase" ("userId", "bookId", "chapterId", number, "pricePaid") VALUES (${userId}, ${bookId}, ${r.chapterId}, ${r.number}, ${r.pricePaid}) RETURNING *`
      )
    }
    if (charge > 0) {
      const reference = `chapterunlock_${bookId}_${Date.now()}`
      statements.push(
        sql`INSERT INTO "WalletTransaction" ("userId", amount, type, reference, status) VALUES (${userId}, ${charge}, 'PURCHASE', ${reference}, 'COMPLETED') RETURNING *`
      )
    }

    // Deduction, unlock rows and ledger entry commit together or not at all.
    await sql.transaction(statements as any)

    // Payment confirmation email (non-fatal: unlocks already committed).
    if (charge > 0 && users[0].email) {
      const unlockedNums = rows.map((r: any) => r.number)
      await sendPaymentConfirmationEmail(users[0].email, {
        userName: users[0].name,
        description: `You unlocked chapter${unlockedNums.length === 1 ? '' : 's'} ${unlockedNums.join(', ')} of "${book.title}".`,
        amount: -charge,
        balanceAfter: balance - charge,
        reference: `chapterunlock_${bookId}`,
      })
    }

    return NextResponse.json({
      success: true,
      charge,
      unlocked: rows.map((r: any) => r.number),
      paidForSerial: alreadyPaid + charge,
    })
  } catch (error: any) {
    console.error('Chapter purchase error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: 'Please login' }, { status: 401 })
    }

    const userId = (session.user as any).id

    const purchases = await sql`
      SELECT cp.*, to_jsonb(b) AS book
      FROM "ChapterPurchase" cp
      LEFT JOIN "Book" b ON b.id = cp."bookId"
      WHERE cp."userId" = ${userId}
      ORDER BY cp."createdAt" DESC
    `

    return NextResponse.json(purchases)
  } catch (error: any) {
    console.error('Get chapter purchases error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
