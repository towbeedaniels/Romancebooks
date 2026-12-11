import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'
import crypto from 'crypto'
import { sendPasswordResetEmail } from '@/lib/mailer'

const GENERIC_MESSAGE =
  'If an account exists for that email, a password reset link is on its way.'

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export async function POST(request: Request) {
  try {
    const { email } = await request.json()

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }

    const normalizedEmail = String(email).trim().toLowerCase()

    const users = await sql`
      SELECT id, name FROM "User" WHERE lower(email) = ${normalizedEmail}
    `
    const user = users[0]

    // Always return the same generic response to prevent account enumeration.
    if (user) {
      // Invalidate any outstanding tokens for this user.
      await sql`
        UPDATE "PasswordResetToken" SET "usedAt" = now()
        WHERE "userId" = ${user.id} AND "usedAt" IS NULL
      `

      const token = crypto.randomBytes(32).toString('hex')
      const tokenHash = hashToken(token)

      await sql`
        INSERT INTO "PasswordResetToken" ("userId", "tokenHash", "expiresAt")
        VALUES (${user.id}, ${tokenHash}, now() + interval '1 hour')
      `

      const appBase = (process.env.NEXTAUTH_URL || 'http://localhost:3000').replace(/\/$/, '')
      const resetUrl = `${appBase}/reset-password?token=${token}`

      try {
        await sendPasswordResetEmail(normalizedEmail, resetUrl, user.name)
      } catch (mailError) {
        // The token is stored; an operator can resend. Don't leak details.
        console.error('Failed to send password reset email:', mailError)
      }
    }

    return NextResponse.json({ success: true, message: GENERIC_MESSAGE })
  } catch (error: any) {
    console.error('Forgot password error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
