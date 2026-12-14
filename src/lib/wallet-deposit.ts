import { sql } from '@/lib/neon'
import { sendPaymentConfirmationEmail } from '@/lib/mailer'
import { PAYSTACK_FAILURE_STATUSES, PAYSTACK_SUCCESS_STATUS } from '@/lib/paystack'

export type DepositSettlement =
  | {
      outcome: 'completed'
      credited: boolean
      userId: string
      amount: number
      balanceAfter?: number
    }
  | { outcome: 'already-completed'; userId: string; amount: number }
  | { outcome: 'failed' | 'pending'; userId: string; amount: number }
  | { outcome: 'not-found' }
  | { outcome: 'amount-mismatch' | 'currency-mismatch' }

export interface VerifiedPayment {
  /** Paystack transaction status, e.g. 'success' | 'failed' | 'abandoned' | 'processing'. */
  status?: string
  /** Amount actually charged to the customer, in kobo. On NGN Paystack
   *  may add its fee on top, so this can exceed the requested amount. */
  amountKobo?: number
  /** Amount originally requested at initialize time, in kobo — the field
   *  to compare against the deposit amount recorded in our DB. */
  requestedAmountKobo?: number
  currency?: string
}

/**
 * Settle a wallet deposit from an AUTHORITATIVE (already API-verified)
 * Paystack status — never from a raw callback/redirect body alone.
 *
 * Credit is exactly-once: a single CTE flips PENDING → COMPLETED and
 * credits the balance only when that flip actually transitioned a row,
 * so concurrent webhook + return-verify calls (or Paystack retries)
 * can never double-credit. The confirmation email fires only on a
 * fresh credit.
 */
export async function settleWalletDeposit(
  reference: string,
  verified: VerifiedPayment
): Promise<DepositSettlement> {
  const txRows = await sql`
    SELECT * FROM "WalletTransaction" WHERE reference = ${reference}
  `
  if (txRows.length === 0) return { outcome: 'not-found' }
  const transaction = txRows[0]
  const amount = Number(transaction.amount)

  if (transaction.status === 'COMPLETED') {
    return { outcome: 'already-completed', userId: transaction.userId, amount }
  }

  if (verified.status === PAYSTACK_SUCCESS_STATUS) {
    const expectedKobo = Math.round(amount * 100)
    if (verified.currency && verified.currency !== 'NGN') {
      console.error(
        `Paystack currency mismatch for ${reference}: provider=${verified.currency} expected=NGN`
      )
      return { outcome: 'currency-mismatch' }
    }
    // Compare against requested_amount, NOT amount: on NGN Paystack adds
    // its fee on top of the charge (verified live: ₦100 → amount 10153,
    // requested_amount 10000), so `amount` legitimately exceeds the
    // deposit. Require the requested amount to match exactly and the
    // charged amount to cover it (rejects partial debits).
    const requested = verified.requestedAmountKobo ?? verified.amountKobo
    if (
      !Number.isFinite(requested) ||
      requested !== expectedKobo ||
      (Number.isFinite(verified.amountKobo) && (verified.amountKobo as number) < expectedKobo)
    ) {
      console.error(
        `Paystack amount mismatch for ${reference}: requested=${requested}k charged=${verified.amountKobo}k expected=${expectedKobo}k`
      )
      return { outcome: 'amount-mismatch' }
    }

    const credited = await sql`
      WITH updated AS (
        UPDATE "WalletTransaction"
        SET status = 'COMPLETED'
        WHERE reference = ${reference} AND status <> 'COMPLETED'
        RETURNING "userId", amount
      )
      UPDATE "User" AS u
      SET "walletBalance" = u."walletBalance" + upd.amount, "updatedAt" = now()
      FROM updated AS upd
      WHERE u.id = upd."userId"
      RETURNING u."walletBalance" AS "balanceAfter"
    `

    if (credited.length === 0) {
      // Lost the race: a concurrent webhook/verify already credited.
      return { outcome: 'already-completed', userId: transaction.userId, amount }
    }

    const balanceAfter = Number(credited[0].balanceAfter)

    // Payment confirmation email — fresh credits only. Non-fatal.
    try {
      const recipients = await sql`
        SELECT email, name FROM "User" WHERE id = ${transaction.userId}
      `
      const recipient = recipients[0]
      if (recipient?.email) {
        await sendPaymentConfirmationEmail(recipient.email, {
          userName: recipient.name,
          description: 'Your Geestory wallet was topped up via Paystack.',
          amount,
          balanceAfter,
          reference,
        })
      }
    } catch (emailErr) {
      console.error('[mailer] wallet top-up confirmation failed:', emailErr)
    }

    return { outcome: 'completed', credited: true, userId: transaction.userId, amount, balanceAfter }
  }

  if (verified.status && PAYSTACK_FAILURE_STATUSES.includes(verified.status)) {
    await sql`
      UPDATE "WalletTransaction" SET status = 'FAILED'
      WHERE reference = ${reference} AND status <> 'COMPLETED'
    `
    return { outcome: 'failed', userId: transaction.userId, amount }
  }

  // processing / queued / unknown: leave PENDING — the webhook (or a
  // later verify) settles it.
  return { outcome: 'pending', userId: transaction.userId, amount }
}
