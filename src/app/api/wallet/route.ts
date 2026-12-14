import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { v4 as uuidv4 } from 'uuid'
import { getOpayConfig, isOpayConfigured, createCashierPayment } from '@/lib/opay'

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

    // Fail fast before writing a dangling PENDING row when OPay isn't set up.
    const cfg = getOpayConfig()
    if (!isOpayConfigured(cfg)) {
      return NextResponse.json(
        {
          error:
            'Wallet deposits are not configured yet. Please contact support or try again later.',
        },
        { status: 503 }
      )
    }

    const reference = `dep_${uuidv4()}`

    await sql`
      INSERT INTO "WalletTransaction" ("userId", amount, type, reference, status)
      VALUES (${userId}, ${amountNum}, 'DEPOSIT', ${reference}, 'PENDING')
    `

    const appBase = (process.env.NEXTAUTH_URL || 'http://localhost:3000').replace(/\/$/, '')
    const users = await sql`SELECT email, name FROM "User" WHERE id = ${userId}`

    const { data } = await createCashierPayment({
      reference,
      amountNgn: amountNum,
      returnUrl: `${appBase}/dashboard?deposit=success`,
      callbackUrl: cfg.callbackUrl || `${appBase}/api/wallet/callback`,
      userId,
      userEmail: users[0]?.email,
      userName: users[0]?.name || undefined,
    })

    if (data.code !== '00000' || !data.data?.cashierUrl) {
      await sql`
        UPDATE "WalletTransaction" SET status = 'FAILED' WHERE reference = ${reference}
      `
      console.error('Opay cashier create failed:', {
        code: data.code,
        message: data.message,
        // Diagnostics only (no secret material): prove which environment and
        // merchant the deployed build actually called, e.g. sandbox
        // https://testapi.opaycheckout.com vs production.
        baseUrl: cfg.baseUrl,
        merchantIdSuffix: cfg.merchantId.slice(-4),
        publicKeySuffix: cfg.publicKey.slice(-4),
      })
      // 02038 "Permission denied, please contact your BD" (and the documented
      // 02002/02007 merchant-not-configured/not-available) mean OPay has not
      // enabled Cashier for this merchant account yet — an account-side fix
      // for our BD to enable, not something a reader can act on. Keep the
      // full code/message in the server log above, but don't surface OPay's
      // internal wording to customers.
      const merchantNotEnabled = ['02038', '02002', '02007'].includes(String(data.code))
      return NextResponse.json(
        {
          error: merchantNotEnabled
            ? 'Wallet deposits are temporarily unavailable. Please try again later or contact support.'
            : data.message || 'Payment provider rejected the deposit. Please try again.',
        },
        { status: 502 }
      )
    }

    return NextResponse.json({
      success: true,
      paymentUrl: data.data.cashierUrl,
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
