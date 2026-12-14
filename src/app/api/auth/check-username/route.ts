import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const username = searchParams.get('username')

    if (!username || username.length < 3) {
      return NextResponse.json({ available: false, suggestions: [] })
    }

    const existing = await sql`SELECT name FROM "User" WHERE name ILIKE ${username} LIMIT 1`

    if (existing.length > 0) {
      const candidates = generateCandidates(username)
      const suggestions: string[] = []
      for (const candidate of candidates) {
        if (suggestions.length >= 3) break
        const taken = await sql`SELECT name FROM "User" WHERE name ILIKE ${candidate} LIMIT 1`
        if (taken.length === 0) suggestions.push(candidate)
      }
      return NextResponse.json({
        available: false,
        suggestions
      })
    }

    return NextResponse.json({ available: true, suggestions: [] })
  } catch (error: any) {
    console.error('Check username error:', error)
    return NextResponse.json({ available: false, suggestions: [] })
  }
}

function generateCandidates(base: string): string[] {
  const candidates: string[] = []
  const suffixes = ['123', '07', '01', 'xy', 'a', 'user', 'real', 'io', 'hub', '_ng', 'reads']
  for (const suffix of suffixes) {
    const candidate = base + suffix
    if (!candidates.includes(candidate)) candidates.push(candidate)
  }
  for (let i = 0; i < 3; i++) {
    candidates.push(base + Math.floor(Math.random() * 999))
  }
  return candidates
}
