import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET() {
  try {
    const { data: users, error } = await supabase
      .from('User')
      .select('*')
      .limit(1)

    if (error) throw error

    return NextResponse.json({ 
      message: 'Connected to Supabase!', 
      users: users || [] 
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}