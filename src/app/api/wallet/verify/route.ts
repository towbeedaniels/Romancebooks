import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getPaystackConfig, isPaystackConfigured, verifyTransaction } from '@/lib/paystack'
import { settleWalletDeposit } from '@/lib/wallet-deposit'

/**
 * Return-URL verification, called by the dashboard after Paystack
 * redirects back with ?reference=…&trxref=….
 *
 * The webhook is the backstop, but it may arrive after the redirect
 * (or never reach localhost in development), so the dashboard asks the
 * server to verify with Paystack directly. Same rules as the webhook:
 * credit only from Paystack's verify API response, exactly once,
 * and only for a transaction owned by the signed-in user.
 */
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session) {
      return NextResponse.json({ error: 'Please login' }, { status: 401 })
    }
    const userId = (session.user as any).id

    const { reference } = await request.json().catch(() => ({}))
    if (!reference || typeof reference !== 'string') {
      return NextResponse.json({ error: 'Missing reference' }, { status: 400 })
    }

    // Ownership: a reader can only settle their own deposits.
    const txRows = await sql`
      SELECT * FROM "WalletTransaction"
      WHERE reference = ${reference} AND "userId" = ${userId}
    `
    if (txRows.length === 0) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })
    }
    const transaction = txRows[0]

    const balanceRows = await sql`
      SELECT "walletBalance" FROM "User" WHERE id = ${userId}
    `
    const walletBalance = balanceRows[0]?.walletBalance ?? 0

    if (transaction.status === 'COMPLETED') {
      return NextResponse.json({
        success: true,
        status: 'COMPLETED',
        alreadyProcessed: true,
        walletBalance: Number(walletBalance),
      })
    }

    if (!isPaystackConfigured(getPaystackConfig())) {
      return NextResponse.json(
        { error: 'Payments are not configured' },
        { status: 503 }
      )
    }

    const { data } = await verifyTransaction(reference)
    if (!data.status || !data.data?.status) {
      console.error('Paystack verify failed:', reference, data.message)
      return NextResponse.json(
        { error: 'Could not verify payment with provider' },
        { status: 502 }
      )
    }

    const settlement = await settleWalletDeposit(reference, {
      status: data.data.status,
      amountKobo: data.data.amount,
      requestedAmountKobo: data.data.requested_amount,
      currency: data.data.currency,
    })

    if (
      settlement.outcome === 'amount-mismatch' ||
      settlement.outcome === 'currency-mismatch'
    ) {
      return NextResponse.json({ error: 'Amount mismatch' }, { status: 400 })
    }

    const freshBalance =
      settlement.outcome === 'completed' && settlement.balanceAfter !== undefined
        ? settlement.balanceAfter
        : Number(walletBalance)

    const status =
      settlement.outcome === 'completed' || settlement.outcome === 'already-completed'
        ? 'COMPLETED'
        : settlement.outcome === 'failed'
          ? 'FAILED'
          : 'PENDING'

    return NextResponse.json({
      success: true,
      status,
      alreadyProcessed: settlement.outcome === 'already-completed',
      walletBalance: freshBalance,
    })
  } catch (error: any) {
    console.error('Wallet verify error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
