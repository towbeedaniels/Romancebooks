import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const published = searchParams.get('published')

    let query = supabase
      .from('Book')
      .select('*, Chapter(id)')
      .order('created_at', { ascending: false })

    if (published !== null && published !== 'all') {
      query = query.eq('is_published', published === 'true')
    }

    const { data: books, error } = await query

    if (error) throw error

    const mappedBooks = (books || []).map((book: any) => ({
      ...book,
      chapters: book.Chapter || [],
      Chapter: undefined
    }))

    return NextResponse.json(mappedBooks)
  } catch (error: any) {
    console.error('Get books error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { title, author, description, cover_image, price, is_free } = await request.json()

    if (!title || !author || !description) {
      return NextResponse.json(
        { error: 'Title, author, and description are required' },
        { status: 400 }
      )
    }

    const { data: book, error } = await supabase
      .from('Book')
      .insert({
        title,
        author,
        description,
        cover_image,
        price: price || 100,
        is_free: is_free || false,
        is_published: false
      })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json(book)
  } catch (error: any) {
    console.error('Create book error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}