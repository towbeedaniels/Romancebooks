import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { sendPaymentConfirmationEmail } from '@/lib/mailer'

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: 'Please login' }, { status: 401 })
    }

    const userId = (session.user as any).id
    const { bookId } = await request.json()

    if (!bookId) {
      return NextResponse.json({ error: 'Book ID is required' }, { status: 400 })
    }

    const existing = await sql`
      SELECT id FROM "Purchase" WHERE "userId" = ${userId} AND "bookId" = ${bookId}
    `
    if (existing.length > 0) {
      return NextResponse.json({ error: 'Already purchased' }, { status: 400 })
    }

    const books = await sql`SELECT * FROM "Book" WHERE id = ${bookId}`
    if (books.length === 0) {
      return NextResponse.json({ error: 'Book not found' }, { status: 404 })
    }
    const book = books[0]

    const price = Number(book.price) || 0

    if (book.isFree || price === 0) {
      const rows = await sql`
        INSERT INTO "Purchase" ("userId", "bookId")
        VALUES (${userId}, ${bookId})
        RETURNING *
      `
      return NextResponse.json(rows[0])
    }

    const users = await sql`
      SELECT "walletBalance", email, name FROM "User" WHERE id = ${userId}
    `
    if (users.length === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    if (users[0].walletBalance < price) {
      return NextResponse.json({ error: 'Insufficient balance' }, { status: 400 })
    }

    const reference = `purchase_${bookId}_${Date.now()}`

    // Balance deduction, purchase record and ledger entry commit together
    // or not at all — no charged-but-unentitled (or entitled-but-uncharged) states.
    const results = await sql.transaction([
      sql`UPDATE "User" SET "walletBalance" = "walletBalance" - ${price}, "updatedAt" = now() WHERE id = ${userId} RETURNING *`,
      sql`INSERT INTO "Purchase" ("userId", "bookId") VALUES (${userId}, ${bookId}) RETURNING *`,
      sql`INSERT INTO "WalletTransaction" ("userId", amount, type, reference, status) VALUES (${userId}, ${price}, 'PURCHASE', ${reference}, 'COMPLETED') RETURNING *`,
    ] as any)

    const purchase = Array.isArray(results[1]) ? results[1][0] : results[1]

    // Payment confirmation email (non-fatal: purchase already committed).
    if (users[0].email) {
      await sendPaymentConfirmationEmail(users[0].email, {
        userName: users[0].name,
        description: `You purchased "${book.title}".`,
        amount: -price,
        balanceAfter: Number(users[0].walletBalance) - price,
        reference,
      })
    }

    return NextResponse.json({ success: true, price, purchase })
  } catch (error: any) {
    console.error('Purchase error:', error)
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
      SELECT p.*, to_jsonb(b) AS book
      FROM "Purchase" p
      LEFT JOIN "Book" b ON b.id = p."bookId"
      WHERE p."userId" = ${userId}
      ORDER BY p."createdAt" DESC
    `

    return NextResponse.json(purchases)
  } catch (error: any) {
    console.error('Get purchases error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
