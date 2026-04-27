import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const username = searchParams.get('username')

    if (!username || username.length < 3) {
      return NextResponse.json({ available: false, suggestions: [] })
    }

    const { data: existing, error } = await supabase
      .from('User')
      .select('name')
      .ilike('name', username)
      .single()

    if (error && error.code !== 'PGRST116') {
      throw error
    }

    if (existing) {
      const suggestions = generateSuggestions(username)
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

function generateSuggestions(base: string): string[] {
  const suggestions: string[] = []
  const suffixes = ['123', '07', '01', 'xy', 'a', 'user', 'real', 'io', 'hub']
  
  for (const suffix of suffixes) {
    if (!suggestions.includes(base + suffix)) {
      suggestions.push(base + suffix)
    }
    if (suggestions.length >= 3) break
  }

  if (suggestions.length < 3) {
    const randomNum = Math.floor(Math.random() * 999)
    suggestions.push(base + randomNum)
  }

  return suggestions.slice(0, 3)
}