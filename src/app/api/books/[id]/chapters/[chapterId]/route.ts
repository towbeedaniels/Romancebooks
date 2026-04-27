import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    const { chapterId } = await params

    const { data: chapter, error } = await supabase
      .from('Chapter')
      .select('*')
      .eq('id', chapterId)
      .single()

    if (error) throw error

    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ 
        error: 'Please login to read',
        requiresAuth: true 
      }, { status: 401 })
    }

    const userId = (session.user as any).id
    
    const { data: purchase } = await supabase
      .from('Purchase')
      .select('id')
      .eq('userId', userId)
      .eq('bookId', chapter.bookId)
      .single()
    
    if (!purchase) {
      const { data: book } = await supabase
        .from('Book')
        .select('is_free')
        .eq('id', chapter.bookId)
        .single()
      
      if (!book?.is_free) {
        return NextResponse.json({ 
          error: 'Please purchase this book to read',
          requiresPurchase: true 
        }, { status: 403 })
      }
    }

    return NextResponse.json(chapter)
  } catch (error: any) {
    console.error('Get chapter error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { chapterId } = await params
    const data = await request.json()

    const { data: chapter, error } = await supabase
      .from('Chapter')
      .update(data)
      .eq('id', chapterId)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json(chapter)
  } catch (error: any) {
    console.error('Update chapter error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { chapterId } = await params

    const { error } = await supabase
      .from('Chapter')
      .delete()
      .eq('id', chapterId)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Delete chapter error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}