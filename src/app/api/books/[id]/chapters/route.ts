import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    
    const { data: chapters, error } = await supabase
      .from('Chapter')
      .select('*')
      .eq('bookId', id)
      .order('number', { ascending: true })
    
    if (error) throw error
    
    return NextResponse.json(chapters || [])
  } catch (error: any) {
    console.error('Get chapters error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: bookId } = await params
    const { title, content, number } = await request.json()
    
    if (!title || !content) {
      return NextResponse.json(
        { error: 'Title and content are required' },
        { status: 400 }
      )
    }

    // Get last chapter number
    const { data: lastChapter } = await supabase
      .from('Chapter')
      .select('number')
      .eq('bookId', bookId)
      .order('number', { ascending: false })
      .limit(1)
      .single()
    
    const chapterNumber = number || (lastChapter ? lastChapter.number + 1 : 1)
    
    const { data: chapter, error } = await supabase
      .from('Chapter')
      .insert({
        bookId: bookId,
        title,
        content,
        number: chapterNumber
      })
      .select()
      .single()
    
    if (error) throw error
    
    return NextResponse.json(chapter)
  } catch (error: any) {
    console.error('Create chapter error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}