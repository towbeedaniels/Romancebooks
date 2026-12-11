import nodemailer from 'nodemailer'

/**
 * Minimal mailer for transactional email (password resets).
 *
 * Configure with SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS / SMTP_FROM.
 * When SMTP_HOST is unset (local dev), messages are logged to the server
 * console instead of sent — the reset link is printed there.
 */

export function isMailerConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST)
}

function createTransport() {
  const port = parseInt(process.env.SMTP_PORT || '587', 10)
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  })
}

export async function sendPasswordResetEmail(
  to: string,
  resetUrl: string,
  userName?: string | null
): Promise<boolean> {
  const from = process.env.SMTP_FROM || 'RomanceBooks <no-reply@romancebooks.example>'

  if (!isMailerConfigured()) {
    // Dev fallback: surface the link in server logs only.
    console.log(`[mailer:dev] Password reset for ${to}: ${resetUrl}`)
    return false
  }

  const transport = createTransport()
  await transport.sendMail({
    from,
    to,
    subject: 'Reset your RomanceBooks password',
    text: `Hi${userName ? ` ${userName}` : ''},\n\nWe received a request to reset your RomanceBooks password.\n\nReset it here (link expires in 1 hour):\n${resetUrl}\n\nIf you didn't request this, you can ignore this email — your password won't change.\n\n— RomanceBooks`,
    html: `<!doctype html><html><body style="font-family:system-ui,sans-serif;line-height:1.6;color:#1f2937">
      <p>Hi${userName ? ` ${userName}` : ''},</p>
      <p>We received a request to reset your RomanceBooks password.</p>
      <p><a href="${resetUrl}" style="display:inline-block;background:#db2777;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px">Reset my password</a></p>
      <p>Or copy this link into your browser (expires in 1 hour):<br>${resetUrl}</p>
      <p>If you didn't request this, you can ignore this email — your password won't change.</p>
      <p>— RomanceBooks</p>
    </body></html>`,
  })
  return true
}
