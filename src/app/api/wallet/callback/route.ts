import { NextResponse } from 'next/server'
import { getPaystackConfig, verifyTransaction, verifyWebhookSignature } from '@/lib/paystack'
import { settleWalletDeposit } from '@/lib/wallet-deposit'

/**
 * Paystack webhook endpoint. Configure it in the dashboard
 * (Settings → API Keys & Webhooks) as <NEXTAUTH_URL>/api/wallet/callback.
 *
 * Events look like: { event: 'charge.success', data: { reference, status, amount, currency, ... } }
 *
 * Policy: NEVER credit from the request body alone.
 *  1. Verify the signature over the RAW body (`x-paystack-signature`
 *     HMAC-SHA512 with the secret key, or the `Paystack-Signature`
 *     t/v1 scheme with PAYSTACK_WEBHOOK_SECRET).
 *  2. Cross-verify with Paystack's verify API (authoritative status + amount).
 *  3. Credit idempotently/exactly-once via settleWalletDeposit.
 * If Paystack credentials aren't configured we return 503 — Paystack
 * retries failed webhooks, so a transient config fix still settles the
 * payment, and an unverified POST can never mint balance.
 */
export async function POST(request: Request) {
  try {
    const cfg = getPaystackConfig()
    if (!cfg.secretKey && !cfg.webhookSecret) {
      return NextResponse.json(
        { error: 'Payments are not configured' },
        { status: 503 }
      )
    }

    const rawBody = await request.text()
    const signatureValid = verifyWebhookSignature(
      rawBody,
      {
        'x-paystack-signature': request.headers.get('x-paystack-signature'),
        'paystack-signature': request.headers.get('paystack-signature'),
      },
      cfg
    )
    if (!signatureValid) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }

    const body = JSON.parse(rawBody)
    const reference: string | undefined = body?.data?.reference
    if (!reference) {
      return NextResponse.json({ error: 'Missing reference' }, { status: 400 })
    }

    // Only payment outcomes change wallet state; ack everything else.
    if (body.event && body.event !== 'charge.success') {
      return NextResponse.json({ success: true, ignored: body.event })
    }

    // Cross-verify with Paystack (required before any credit).
    if (!cfg.secretKey) {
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

    if (settlement.outcome === 'not-found') {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })
    }
    if (
      settlement.outcome === 'amount-mismatch' ||
      settlement.outcome === 'currency-mismatch'
    ) {
      return NextResponse.json({ error: 'Amount mismatch' }, { status: 400 })
    }

    return NextResponse.json({ success: true, outcome: settlement.outcome })
  } catch (error: any) {
    console.error('Paystack webhook error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
