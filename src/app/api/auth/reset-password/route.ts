import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'
import crypto from 'crypto'
import bcrypt from 'bcryptjs'

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export async function POST(request: Request) {
  try {
    const { token, password } = await request.json()

    if (!token || !password) {
      return NextResponse.json(
        { error: 'Token and new password are required' },
        { status: 400 }
      )
    }

    if (typeof password !== 'string' || password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters' },
        { status: 400 }
      )
    }

    const tokenHash = hashToken(String(token))

    const rows = await sql`
      SELECT id, "userId", "expiresAt", "usedAt"
      FROM "PasswordResetToken"
      WHERE "tokenHash" = ${tokenHash}
    `
    const record = rows[0]

    if (!record || record.usedAt) {
      return NextResponse.json(
        { error: 'This reset link is invalid or has already been used.' },
        { status: 400 }
      )
    }

    if (new Date(record.expiresAt).getTime() < Date.now()) {
      return NextResponse.json(
        { error: 'This reset link has expired. Please request a new one.' },
        { status: 400 }
      )
    }

    const newPasswordHash = await bcrypt.hash(password, 10)

    await sql.transaction([
      sql`UPDATE "User" SET password = ${newPasswordHash}, "updatedAt" = now() WHERE id = ${record.userId}`,
      sql`UPDATE "PasswordResetToken" SET "usedAt" = now() WHERE id = ${record.id}`,
    ] as any)

    return NextResponse.json({
      success: true,
      message: 'Password updated. You can now sign in with your new password.',
    })
  } catch (error: any) {
    console.error('Reset password error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
