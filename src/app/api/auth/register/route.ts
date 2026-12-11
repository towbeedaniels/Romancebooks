import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { sql } from '@/lib/neon'

function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

export async function POST(request: Request) {
  try {
    const { email, password, name, username } = await request.json()

    if (!email || !password || !username || !name) {
      return NextResponse.json(
        { error: 'Email, password, username, and name are required' },
        { status: 400 }
      )
    }

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: 'Invalid email format' },
        { status: 400 }
      )
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters' },
        { status: 400 }
      )
    }

    const existingEmail = await sql`SELECT email FROM "User" WHERE email = ${email} LIMIT 1`
    if (existingEmail.length > 0) {
      return NextResponse.json(
        { error: 'Email already exists' },
        { status: 400 }
      )
    }

    const existingUsername = await sql`SELECT name FROM "User" WHERE name ILIKE ${username} LIMIT 1`
    if (existingUsername.length > 0) {
      return NextResponse.json(
        { error: 'Username already taken' },
        { status: 400 }
      )
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const rows = await sql`
      INSERT INTO "User" (email, password, name, role, "walletBalance")
      VALUES (${email}, ${hashedPassword}, ${username}, 'USER', 0)
      RETURNING id, email, name`
    const user = rows[0]

    return NextResponse.json({
      id: user.id,
      email: user.email,
      name: user.name
    })
  } catch (error: any) {
    console.error('Registration error:', error)
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}
