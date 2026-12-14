import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'
import { getOpayConfig, queryPaymentStatus, verifyCallbackSignature } from '@/lib/opay'
import { sendPaymentConfirmationEmail } from '@/lib/mailer'

const SUCCESS_STATUSES = ['SUCCESS', 'COMPLETED']

/**
 * OPay payment notification webhook.
 *
 * Real OPay callbacks look like:
 *   { payload: { reference, status, amount, currency, refunded, timestamp, token, transactionId, ... },
 *     sha512: "<hmac-sha3-512>", type: "transaction-status" }
 *
 * Policy: NEVER credit from the request body alone.
 *  1. If the payload carries a sha512, verify it (HMAC-SHA3-512, private key).
 *  2. Cross-verify with OPay's status API (authoritative status + amount).
 *  3. Credit idempotently inside one transaction.
 * If OPay credentials aren't configured we return 503 — OPay retries for
 * 72h, so a transient config fix still settles the payment, and an
 * unverified POST can never mint balance.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    if (!body) {
      return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
    }

    const cfg = getOpayConfig()
    const payload = body.payload || body
    const reference: string | undefined = payload.reference
    const claimedStatus: string | undefined = payload.status

    if (!reference) {
      return NextResponse.json({ error: 'Missing reference' }, { status: 400 })
    }

    const txRows = await sql`
      SELECT * FROM "WalletTransaction" WHERE reference = ${reference}
    `
    if (txRows.length === 0) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })
    }
    const transaction = txRows[0]

    // Idempotent acknowledgement: already settled, never credit twice.
    if (transaction.status === 'COMPLETED') {
      return NextResponse.json({ success: true, alreadyProcessed: true })
    }

    // 1) Signature check for genuine OPay-shaped callbacks.
    if (body.payload && body.sha512) {
      if (!cfg.secretKey) {
        return NextResponse.json(
          { error: 'Payments are not configured' },
          { status: 503 }
        )
      }
      const valid = verifyCallbackSignature(body.payload, body.sha512, cfg.secretKey)
      if (!valid) {
        return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
      }
    }

    // 2) Cross-verify with OPay (required before any credit).
    if (!cfg.merchantId || !cfg.secretKey) {
      return NextResponse.json(
        { error: 'Payments are not configured' },
        { status: 503 }
      )
    }

    const { data } = await queryPaymentStatus(reference)
    if (data.code !== '00000' || !data.data?.status) {
      console.error('Opay status query failed:', reference, data)
      return NextResponse.json(
        { error: 'Could not verify payment with provider' },
        { status: 502 }
      )
    }

    const providerStatus: string = data.data.status
    const providerTotalKobo = Number(data.data.amount?.total)

    const isSuccess = SUCCESS_STATUSES.includes(providerStatus)
    if (isSuccess && claimedStatus && !SUCCESS_STATUSES.includes(claimedStatus)) {
      // Callback claimed failure but provider says paid — trust provider,
      // the status query above is authoritative. (Logged for audit.)
      console.warn(`Callback/provider status mismatch for ${reference}: callback=${claimedStatus} provider=${providerStatus}`)
    }

    if (isSuccess) {
      // Amount must match what we recorded (kobo vs naira).
      if (
        Number.isFinite(providerTotalKobo) &&
        providerTotalKobo !== Math.round(Number(transaction.amount) * 100)
      ) {
        console.error(
          `Opay amount mismatch for ${reference}: provider=${providerTotalKobo}k expected=${Math.round(Number(transaction.amount) * 100)}k`
        )
        return NextResponse.json({ error: 'Amount mismatch' }, { status: 400 })
      }

      await sql.transaction([
        sql`UPDATE "WalletTransaction" SET status = 'COMPLETED' WHERE reference = ${reference} AND status <> 'COMPLETED'`,
        sql`UPDATE "User" SET "walletBalance" = "walletBalance" + ${Number(transaction.amount)}, "updatedAt" = now() WHERE id = ${transaction.userId}`,
      ] as any)

      // Payment confirmation email — fresh credits only (the COMPLETED
      // early-return above means retries never re-email). Non-fatal.
      try {
        const recipients = await sql`
          SELECT email, name, "walletBalance" FROM "User" WHERE id = ${transaction.userId}
        `
        const recipient = recipients[0]
        if (recipient?.email) {
          await sendPaymentConfirmationEmail(recipient.email, {
            userName: recipient.name,
            description: `Your Geestory wallet was topped up${providerTotalKobo ? ` via OPay` : ''}.`,
            amount: Number(transaction.amount),
            balanceAfter: Number(recipient.walletBalance),
            reference,
          })
        }
      } catch (emailErr) {
        console.error('[mailer] wallet top-up confirmation failed:', emailErr)
      }
    } else if (providerStatus === 'FAIL' || providerStatus === 'CLOSE') {
      await sql`
        UPDATE "WalletTransaction" SET status = 'FAILED'
        WHERE reference = ${reference} AND status <> 'COMPLETED'
      `
    }
    // INITIAL / PENDING: leave PENDING, OPay will notify again.

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Callback error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
