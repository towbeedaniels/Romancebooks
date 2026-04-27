import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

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

    // Check if email exists
    const { data: existingEmail } = await supabase
      .from('User')
      .select('email')
      .eq('email', email)
      .single()

    if (existingEmail) {
      return NextResponse.json(
        { error: 'Email already exists' },
        { status: 400 }
      )
    }

    // Check if username exists
    const { data: existingUsername } = await supabase
      .from('User')
      .select('name')
      .ilike('name', username)
      .single()

    if (existingUsername) {
      return NextResponse.json(
        { error: 'Username already taken' },
        { status: 400 }
      )
    }

    // Create user
    const { data: user, error } = await supabase
      .from('User')
      .insert({
        email,
        password,
        name: username,
        role: 'USER',
        wallet_balance: 0
      })
      .select()
      .single()

    if (error) throw error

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