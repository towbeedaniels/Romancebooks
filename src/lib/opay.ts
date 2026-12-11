import crypto from 'crypto'

/**
 * OPay Cashier (Express Checkout) integration.
 *
 * Docs: https://documentation.opaycheckout.com/cashier-create.html
 * - Create:  POST /api/v1/international/cashier/create
 *            Authorization: Bearer {publicKey}, MerchantId header.
 *            Amounts are in kobo (cent unit). Response data.cashierUrl
 *            is where the customer must be redirected to pay.
 * - Status:  POST /api/v1/international/cashier/status
 *            Authorization: Bearer {HMAC-SHA512(sorted JSON body, privateKey)}.
 * - Callback signature: HMAC-SHA3-512 over
 *            {Amount:"..",Currency:"..",Reference:"..",Refunded:t|f,Status:"..",Timestamp:"..",Token:"..",TransactionID:".."}
 *            signed with the private key.
 *
 * Set OPAY_BASE_URL to https://testapi.opaycheckout.com for the sandbox,
 * or leave unset for production (https://liveapi.opaycheckout.com).
 */

export interface OpayConfig {
  merchantId: string
  publicKey: string
  secretKey: string
  baseUrl: string
  callbackUrl?: string
}

export function getOpayConfig(): OpayConfig {
  return {
    merchantId: process.env.OPAY_MERCHANT_ID || '',
    publicKey: process.env.OPAY_PUBLIC_KEY || '',
    secretKey: process.env.OPAY_SECRET_KEY || '',
    baseUrl: (process.env.OPAY_BASE_URL || 'https://liveapi.opaycheckout.com').replace(/\/$/, ''),
    callbackUrl: process.env.OPAY_CALLBACK_URL || undefined,
  }
}

export function isOpayConfigured(cfg: OpayConfig = getOpayConfig()): boolean {
  return Boolean(cfg.merchantId && cfg.publicKey)
}

export interface CreateCashierParams {
  reference: string
  amountNgn: number
  returnUrl: string
  callbackUrl?: string
  userId?: string
  userEmail?: string
  userName?: string
}

export async function createCashierPayment(params: CreateCashierParams) {
  const cfg = getOpayConfig()
  const body = {
    country: 'NG',
    reference: params.reference,
    amount: {
      total: Math.round(params.amountNgn * 100),
      currency: 'NGN',
    },
    returnUrl: params.returnUrl,
    ...(params.callbackUrl || cfg.callbackUrl
      ? { callbackUrl: params.callbackUrl || cfg.callbackUrl }
      : {}),
    product: {
      name: 'RomanceBooks Wallet Deposit',
      description: `Deposit ₦${params.amountNgn} to RomanceBooks wallet`,
    },
    userInfo: {
      userId: params.userId,
      userEmail: params.userEmail,
      userName: params.userName,
    },
  }

  const res = await fetch(`${cfg.baseUrl}/api/v1/international/cashier/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${cfg.publicKey}`,
      MerchantId: cfg.merchantId,
    },
    body: JSON.stringify(body),
  })

  const data: any = await res.json().catch(() => ({}))
  return { httpStatus: res.status, data }
}

export async function queryPaymentStatus(reference: string) {
  const cfg = getOpayConfig()
  // Signature is HMAC-SHA512 over the alphabetically-sorted JSON body —
  // sign the exact string we send.
  const bodyStr = JSON.stringify({ country: 'NG', reference })
  const signature = crypto.createHmac('sha512', cfg.secretKey).update(bodyStr).digest('hex')

  const res = await fetch(`${cfg.baseUrl}/api/v1/international/cashier/status`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${signature}`,
      MerchantId: cfg.merchantId,
    },
    body: bodyStr,
  })

  const data: any = await res.json().catch(() => ({}))
  return { httpStatus: res.status, data }
}

export interface OpayCallbackPayload {
  reference: string
  status: string
  amount?: string
  currency?: string
  refunded?: boolean | string
  timestamp?: string
  token?: string
  transactionId?: string
}

/**
 * Verify an OPay callback's sha512 signature:
 * HMAC-SHA3-512("{Amount:\"..\",Currency:\"..\",Reference:\"..\",Refunded:t|f,Status:\"..\",Timestamp:\"..\",Token:\"..\",TransactionID:\"..\"}", privateKey)
 */
export function verifyCallbackSignature(
  payload: OpayCallbackPayload,
  sha512: string,
  secretKey: string
): boolean {
  if (!sha512 || !secretKey) return false
  const refunded =
    payload.refunded === true || payload.refunded === 'true' ? 't' : 'f'
  const signContent = `{Amount:"${payload.amount ?? ''}",Currency:"${payload.currency ?? ''}",Reference:"${payload.reference ?? ''}",Refunded:${refunded},Status:"${payload.status ?? ''}",Timestamp:"${payload.timestamp ?? ''}",Token:"${payload.token ?? ''}",TransactionID:"${payload.transactionId ?? ''}"}`
  const expected = crypto
    .createHmac('sha3-512', secretKey)
    .update(signContent)
    .digest('hex')
  const a = Buffer.from(expected.toLowerCase())
  const b = Buffer.from(String(sha512).toLowerCase())
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}
