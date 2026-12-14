import crypto from 'crypto'

/**
 * Paystack integration (hosted checkout).
 *
 * Docs: https://paystack.com/docs/api/transaction/
 * - Initialize: POST /transaction/initialize
 *               Authorization: Bearer {secretKey}
 *               Amounts are in kobo. Response data.authorization_url
 *               is where the customer must be redirected to pay.
 * - Verify:     GET /transaction/verify/:reference
 *               Authorization: Bearer {secretKey}. Authoritative status,
 *               amount (kobo) and currency for a reference.
 * - Webhook:    events carry either
 *               a) `x-paystack-signature`: hex HMAC-SHA512(raw body, secretKey), or
 *               b) `Paystack-Signature: t=<unix>,v1=<keyId>:<hex>` — HMAC-SHA512
 *                  of `${t}.${rawBody}` with the dashboard webhook signing
 *                  secret (PAYSTACK_WEBHOOK_SECRET, `whsec_...`), ±300s window.
 *               (b) is preferred when present. Point the dashboard webhook
 *               URL (Settings → API Keys & Webhooks) at
 *               <NEXTAUTH_URL>/api/wallet/callback.
 *
 * Test keys (sk_test_/pk_test_) hit the same endpoints in test mode;
 * live keys (sk_live_/pk_live_) settle real money. Only the secret key
 * is needed server-side — the hosted checkout means the public key never
 * reaches the browser.
 */

export interface PaystackConfig {
  publicKey: string
  secretKey: string
  webhookSecret: string
}

export function getPaystackConfig(): PaystackConfig {
  return {
    publicKey:
      process.env.PAYSTACK_PUBLIC_KEY ||
      process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY ||
      '',
    secretKey: process.env.PAYSTACK_SECRET_KEY || '',
    webhookSecret: process.env.PAYSTACK_WEBHOOK_SECRET || '',
  }
}

export function isPaystackConfigured(cfg: PaystackConfig = getPaystackConfig()): boolean {
  return Boolean(cfg.secretKey)
}

const API_BASE = 'https://api.paystack.co'

export interface InitializeTransactionParams {
  reference: string
  amountNgn: number
  email: string
  callbackUrl: string
  userId?: string
  userName?: string
}

export interface PaystackInitializeResponse {
  status: boolean
  message?: string
  data?: {
    authorization_url?: string
    access_code?: string
    reference?: string
  }
}

export async function initializeTransaction(
  params: InitializeTransactionParams
): Promise<{ httpStatus: number; data: PaystackInitializeResponse }> {
  const cfg = getPaystackConfig()
  const res = await fetch(`${API_BASE}/transaction/initialize`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.secretKey}`,
    },
    body: JSON.stringify({
      email: params.email,
      amount: Math.round(params.amountNgn * 100),
      currency: 'NGN',
      reference: params.reference,
      callback_url: params.callbackUrl,
      metadata: {
        custom_fields: [
          ...(params.userId
            ? [
                {
                  display_name: 'Geestory User ID',
                  variable_name: 'user_id',
                  value: params.userId,
                },
              ]
            : []),
          ...(params.userName
            ? [
                {
                  display_name: 'Geestory User',
                  variable_name: 'user_name',
                  value: params.userName,
                },
              ]
            : []),
        ],
      },
    }),
  })

  const data: PaystackInitializeResponse = await res.json().catch(() => ({ status: false }))
  return { httpStatus: res.status, data }
}

export interface PaystackTransactionData {
  status?: string
  reference?: string
  /** Amount actually charged to the customer, in kobo. For NGN this can
   *  exceed the requested amount when Paystack adds its fee on top. */
  amount?: number
  /** Amount we intended to charge (what we sent to /initialize), in kobo. */
  requested_amount?: number
  currency?: string
  [key: string]: unknown
}

export interface PaystackVerifyResponse {
  status: boolean
  message?: string
  data?: PaystackTransactionData
}

// Paystack transaction statuses: success | failed | abandoned | processing | queued
export const PAYSTACK_SUCCESS_STATUS = 'success'
export const PAYSTACK_FAILURE_STATUSES = ['failed', 'abandoned']

export async function verifyTransaction(
  reference: string
): Promise<{ httpStatus: number; data: PaystackVerifyResponse }> {
  const cfg = getPaystackConfig()
  const res = await fetch(`${API_BASE}/transaction/verify/${encodeURIComponent(reference)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${cfg.secretKey}`,
    },
  })

  const data: PaystackVerifyResponse = await res.json().catch(() => ({ status: false }))
  return { httpStatus: res.status, data }
}

function timingSafeHexEqual(expectedHex: string, actualHex: string): boolean {
  if (!/^[0-9a-f]+$/i.test(actualHex)) return false
  const a = Buffer.from(expectedHex, 'hex')
  const b = Buffer.from(actualHex, 'hex')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

/**
 * Verify a Paystack webhook signature over the RAW request body.
 * Supports both header schemes (see file header); fails closed when the
 * relevant secret for the presented header isn't configured.
 */
export function verifyWebhookSignature(
  rawBody: string | Buffer,
  headers: {
    'x-paystack-signature'?: string | null
    'paystack-signature'?: string | null
  },
  cfg: PaystackConfig = getPaystackConfig()
): boolean {
  const modern = headers['paystack-signature']
  if (modern) {
    if (!cfg.webhookSecret) return false
    let timestamp: string | undefined
    const signatures: string[] = []
    for (const part of String(modern).split(',')) {
      const trimmed = part.trim()
      if (trimmed.startsWith('t=')) {
        timestamp = trimmed.slice(2)
      } else if (trimmed.startsWith('v1=')) {
        // `<keyId>:<signature>` — signature is after the first colon.
        const value = trimmed.slice(3)
        const idx = value.indexOf(':')
        signatures.push(idx >= 0 ? value.slice(idx + 1) : value)
      }
    }
    if (!timestamp || signatures.length === 0) return false
    const t = Number(timestamp)
    if (!Number.isFinite(t)) return false
    // Replay window: ±300s around the signing time.
    if (Math.abs(Date.now() / 1000 - t) > 300) return false
    const expected = crypto
      .createHmac('sha512', cfg.webhookSecret)
      .update(`${timestamp}.`)
      .update(rawBody)
      .digest('hex')
    return signatures.some((sig) => timingSafeHexEqual(expected, sig))
  }

  const legacy = headers['x-paystack-signature']
  if (!legacy || !cfg.secretKey) return false
  if (!/^[0-9a-f]{128}$/i.test(legacy)) return false
  const expected = crypto
    .createHmac('sha512', cfg.secretKey)
    .update(rawBody)
    .digest('hex')
  return timingSafeHexEqual(expected, legacy)
}
