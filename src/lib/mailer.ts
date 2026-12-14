import nodemailer from 'nodemailer'
import { Resend } from 'resend'

/**
 * Transactional email for Geestory (password resets, payment confirmations).
 *
 * Providers, in order:
 *   1. Resend      — RESEND_API_KEY set. Production sender is EMAIL_FROM
 *                    (or SMTP_FROM) and MUST be on a Resend-verified domain;
 *                    'onboarding@resend.dev' is test-only (360k delivery
 *                    sandbox: only delivers to the account owner).
 *   2. SMTP        — SMTP_HOST (nodemailer). Legacy fallback.
 *   3. Console log — local dev only. Nothing is actually sent.
 *
 * Every send returns a boolean and never throws into callers: email must
 * never fail a payment or a password-reset request.
 */

export function isMailerConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST)
}

function fromAddress(): string {
  return (
    process.env.EMAIL_FROM ||
    process.env.SMTP_FROM ||
    'Geestory <onboarding@resend.dev>'
  )
}

function fmtNaira(amount: number): string {
  return '₦' + amount.toLocaleString('en-NG')
}

function escapeHtml(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

export interface OutgoingEmail {
  to: string
  subject: string
  html: string
  text?: string
}

export async function sendEmail(mail: OutgoingEmail): Promise<boolean> {
  try {
    if (process.env.RESEND_API_KEY) {
      const resend = new Resend(process.env.RESEND_API_KEY)
      const { error } = await resend.emails.send({
        from: fromAddress(),
        to: mail.to,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      })
      if (error) {
        console.error('[mailer] Resend send failed:', mail.subject, error)
        return false
      }
      return true
    }

    if (process.env.SMTP_HOST) {
      const port = parseInt(process.env.SMTP_PORT || '587', 10)
      const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure: port === 465,
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
      })
      await transport.sendMail({
        from: fromAddress(),
        to: mail.to,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      })
      return true
    }

    console.log(`[mailer:dev] "${mail.subject}" -> ${mail.to}`)
    return false
  } catch (err) {
    console.error('[mailer] send failed:', mail.subject, err)
    return false
  }
}

/* ------------------------------------------------------------------ */
/* Templates                                                          */
/*                                                                    */
/* Table-based layout (renders in Outlook as well as Gmail/Apple),   */
/* inline styles only — <style> is progressive enhancement. Brand:   */
/* slate #4A6B8A, cream #F7F3EC, border #E7E0D4, ink #2C2C2C.        */
/* The header lockup mirrors the site navbar: the Ìtàn Call mark as  */
/* a hosted PNG (public/email-logo.png, rasterised from the exact    */
/* Logo.tsx paths — email clients strip inline SVG) next to the      */
/* GeeStory wordmark, so the brand still reads if images are blocked.*/
/* Webfonts don't load in email clients either, so headings use      */
/* Georgia (Playfair Display's email-safe stand-in).                 */
/* ------------------------------------------------------------------ */

const FONT_UI =
  "font-family:system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
const FONT_HEADING = "font-family:Georgia,'Playfair Display','Times New Roman',serif"

function siteUrl(): string {
  return (process.env.NEXTAUTH_URL || 'https://www.geestory.com.ng').replace(
    /\/+$/,
    ''
  )
}

function emailLayout(opts: {
  subject: string
  preheader: string
  body: string
}): string {
  const site = escapeHtml(siteUrl())
  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<title>${escapeHtml(opts.subject)}</title>
<style>
  @media only screen and (max-width:600px){
    .gs-card{padding-left:20px !important;padding-right:20px !important}
    .gs-wrap{padding:16px 12px !important}
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:#F7F3EC;-webkit-text-size-adjust:100%;text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F7F3EC">
<tr><td align="center" class="gs-wrap" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background-color:#FFFFFF;border:1px solid #E7E0D4;border-radius:12px">
<tr><td style="padding:28px 32px 0">
<table role="presentation" cellpadding="0" cellspacing="0" border="0">
<tr>
<td valign="middle" style="padding-right:12px"><img src="${site}/email-logo.png" width="60" height="44" alt="Geestory" border="0" style="display:block;border:0;outline:none;text-decoration:none"></td>
<td valign="middle">
  <div style="${FONT_HEADING};font-size:22px;line-height:1.2;color:#2C2C2C">Gee<span style="color:#4A6B8A">Story</span></div>
  <div style="${FONT_UI};font-size:10px;letter-spacing:2px;color:#9A958C;margin-top:5px">STORIES FROM NIGERIA</div>
</td>
</tr>
</table>
</td></tr>
<tr><td class="gs-card" style="padding:24px 32px 4px;${FONT_UI};font-size:15px;line-height:1.65;color:#2C2C2C">
${opts.body}
</td></tr>
<tr><td class="gs-card" style="padding:18px 32px 28px;border-top:1px solid #EFE9DD">
  <p style="${FONT_UI};margin:0;font-size:12px;line-height:1.6;color:#9A958C">Geestory &middot; <a href="${site}" target="_blank" style="color:#4A6B8A;text-decoration:underline">geestory.com.ng</a><br>You&rsquo;re receiving this transactional email from Geestory.</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
}

function emailButton(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 6px">
<tr><td bgcolor="#4A6B8A" style="border-radius:8px">
<a href="${escapeHtml(href)}" target="_blank" style="display:inline-block;padding:13px 28px;${FONT_UI};font-size:15px;font-weight:600;line-height:1;color:#FFFFFF;text-decoration:none;border-radius:8px">${escapeHtml(label)}</a>
</td></tr>
</table>`
}

const eyebrowStyle = `${FONT_UI};font-size:11px;font-weight:700;letter-spacing:2px;color:#4A6B8A;margin:0 0 8px`
const headingStyle = `${FONT_HEADING};font-size:24px;line-height:1.3;font-weight:700;color:#2C2C2C;margin:0 0 14px`
const mutedStyle = `${FONT_UI};font-size:13px;line-height:1.6;color:#6F6A61;margin:14px 0 0`

export async function sendPasswordResetEmail(
  to: string,
  resetUrl: string,
  userName?: string | null
): Promise<boolean> {
  const name = userName ? ` ${escapeHtml(userName)}` : ''

  if (!isMailerConfigured()) {
    // Dev fallback: surface the link in server logs only.
    console.log(`[mailer:dev] Password reset for ${to}: ${resetUrl}`)
    return false
  }

  const body = `
<p style="${eyebrowStyle}">PASSWORD RESET</p>
<p style="${headingStyle}">Reset your password</p>
<p style="margin:0 0 6px">Hi${name},</p>
<p style="margin:0">We received a request to reset your Geestory password. Choose a new password with the button below &mdash; this link expires in <strong>1 hour</strong>.</p>
${emailButton(resetUrl, 'Reset my password')}
<p style="${mutedStyle}">Or copy this link into your browser:<br><a href="${escapeHtml(resetUrl)}" target="_blank" style="color:#4A6B8A;text-decoration:underline;word-break:break-all">${escapeHtml(resetUrl)}</a></p>
<p style="${mutedStyle}">If you didn&rsquo;t request this, you can ignore this email &mdash; your password won&rsquo;t change.</p>`

  return sendEmail({
    to,
    subject: 'Reset your Geestory password',
    text: `Hi${userName ? ` ${userName}` : ''},\n\nWe received a request to reset your Geestory password.\n\nReset it here (link expires in 1 hour):\n${resetUrl}\n\nIf you didn't request this, you can ignore this email — your password won't change.\n\n— Geestory`,
    html: emailLayout({
      subject: 'Reset your Geestory password',
      preheader: 'Reset your Geestory password — this link expires in 1 hour.',
      body,
    }),
  })
}

export interface PaymentConfirmation {
  userName?: string | null
  description: string
  /** Signed amount in naira: + for top-ups, − for purchases. */
  amount: number
  balanceAfter?: number | null
  reference?: string | null
}

/** Payment confirmation. Never throws; returns false if email is unavailable. */
export async function sendPaymentConfirmationEmail(
  to: string,
  details: PaymentConfirmation
): Promise<boolean> {
  if (!isMailerConfigured()) {
    console.log(
      `[mailer:dev] Payment ${details.amount >= 0 ? 'credit' : 'charge'} ${fmtNaira(Math.abs(details.amount))} for ${to}: ${details.description}`
    )
    return false
  }

  const name = details.userName ? ` ${escapeHtml(details.userName)}` : ''
  const sign = details.amount >= 0 ? '+' : '−'
  const amountText = `${sign}${fmtNaira(Math.abs(details.amount))}`
  const isCredit = details.amount >= 0
  const title = isCredit ? 'Wallet topped up' : 'Payment confirmed'

  const receiptRow = (label: string, valueHtml: string) =>
    `<tr><td style="padding:10px 0;border-bottom:1px solid #EFE9DD;${FONT_UI};font-size:13px;color:#6F6A61">${label}</td><td align="right" style="padding:10px 0 10px 16px;border-bottom:1px solid #EFE9DD;${FONT_UI};font-size:13px;color:#2C2C2C;word-break:break-all">${valueHtml}</td></tr>`

  const rows = [
    receiptRow(
      isCredit ? 'Amount added' : 'Amount charged',
      `<strong style="font-size:19px;color:${isCredit ? '#4A6B8A' : '#2C2C2C'}">${amountText}</strong>`
    ),
    details.balanceAfter != null
      ? receiptRow(
          'New wallet balance',
          `<strong>${fmtNaira(Number(details.balanceAfter))}</strong>`
        )
      : '',
    details.reference
      ? receiptRow('Reference', escapeHtml(details.reference))
      : '',
  ].join('')

  const body = `
<p style="${eyebrowStyle}">${isCredit ? 'WALLET TOP-UP' : 'PAYMENT RECEIPT'}</p>
<p style="${headingStyle}">${title}</p>
<p style="margin:0 0 6px">Hi${name},</p>
<p style="margin:0">${escapeHtml(details.description)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:10px 0 2px;border-top:1px solid #EFE9DD">
${rows}</table>
<p style="${mutedStyle}">If you didn&rsquo;t make this payment, contact support straight away &mdash; your wallet may be compromised.</p>`

  return sendEmail({
    to,
    subject: `${isCredit ? 'Geestory wallet top-up' : 'Your Geestory payment'} — ${amountText}`,
    text: `Hi${details.userName ? ` ${details.userName}` : ''},\n\n${title} on Geestory.\n\n${details.description}\nAmount: ${amountText}${details.balanceAfter != null ? `\nNew wallet balance: ${fmtNaira(Number(details.balanceAfter))}` : ''}${details.reference ? `\nReference: ${details.reference}` : ''}\n\nIf you didn't make this payment, contact support — your wallet may be compromised.\n\n— Geestory`,
    html: emailLayout({
      subject: `${isCredit ? 'Geestory wallet top-up' : 'Your Geestory payment'} — ${amountText}`,
      preheader: `${title}: ${amountText}. ${details.description}`,
      body,
    }),
  })
}
