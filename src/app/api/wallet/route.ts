import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { v4 as uuidv4 } from 'uuid'
import { getPaystackConfig, initializeTransaction, isPaystackConfigured } from '@/lib/paystack'

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session) {
      return NextResponse.json({ error: 'Please login' }, { status: 401 })
    }

    const userId = (session.user as any).id
    const { amount } = await request.json()

    if (amount === undefined || amount === null) {
      return NextResponse.json({ error: 'Amount is required' }, { status: 400 })
    }

    const amountNum = typeof amount === 'string' ? parseFloat(amount) : amount

    if (typeof amountNum !== 'number' || Number.isNaN(amountNum) || amountNum < 100) {
      return NextResponse.json({ error: 'Minimum deposit is ₦100' }, { status: 400 })
    }

    // Fail fast before writing a dangling PENDING row when Paystack isn't set up.
    const cfg = getPaystackConfig()
    if (!isPaystackConfigured(cfg)) {
      return NextResponse.json(
        {
          error:
            'GeeWallet deposits are not configured yet. Please contact support or try again later.',
        },
        { status: 503 }
      )
    }

    const users = await sql`SELECT email, name FROM "User" WHERE id = ${userId}`
    const email: string | undefined = users[0]?.email || (session.user as any).email
    if (!email) {
      return NextResponse.json(
        { error: 'A valid email address is required to make a payment.' },
        { status: 400 }
      )
    }

    // Paystack references may only contain `-`, `.`, `=` and alphanumerics.
    const reference = `dep-${uuidv4()}`

    await sql`
      INSERT INTO "WalletTransaction" ("userId", amount, type, reference, status)
      VALUES (${userId}, ${amountNum}, 'DEPOSIT', ${reference}, 'PENDING')
    `

    const appBase = (process.env.NEXTAUTH_URL || 'http://localhost:3000').replace(/\/$/, '')

    const { data } = await initializeTransaction({
      reference,
      amountNgn: amountNum,
      email,
      // Paystack appends ?reference=…&trxref=… on return; the dashboard
      // then verifies server-side via POST /api/wallet/verify.
      callbackUrl: `${appBase}/dashboard`,
      userId,
      userName: users[0]?.name || undefined,
    })

    if (!data.status || !data.data?.authorization_url) {
      await sql`
        UPDATE "WalletTransaction" SET status = 'FAILED' WHERE reference = ${reference}
      `
      console.error('Paystack initialize failed:', {
        reference,
        message: data.message,
        // Diagnostics only (no secret material): test vs live mode.
        keyMode: cfg.secretKey.startsWith('sk_live_')
          ? 'live'
          : cfg.secretKey.startsWith('sk_test_')
            ? 'test'
            : 'unknown',
      })
      return NextResponse.json(
        {
          error: data.message || 'Payment provider rejected the deposit. Please try again.',
        },
        { status: 502 }
      )
    }

    return NextResponse.json({
      success: true,
      paymentUrl: data.data.authorization_url,
      reference,
    })
  } catch (error: any) {
    console.error('Deposit error:', error)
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

    const [transactions, users] = await Promise.all([
      sql`
        SELECT * FROM "WalletTransaction"
        WHERE "userId" = ${userId}
        ORDER BY "createdAt" DESC
        LIMIT 50
      `,
      sql`
        SELECT "createdAt", "walletBalance" FROM "User" WHERE id = ${userId}
      `,
    ])

    return NextResponse.json({
      transactions,
      user: users[0] || null,
      walletBalance: users[0]?.walletBalance ?? 0,
    })
  } catch (error: any) {
    console.error('Get transactions error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
