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

    const { data: book, error } = await supabase
      .from('Book')
      .select('*, Chapter(*)')
      .eq('id', id)
      .single()

    if (error) throw error

    const session = await getServerSession(authOptions)
    let hasPurchased = false

    if (session) {
      const userId = (session.user as any).id
      const { data: purchase } = await supabase
        .from('Purchase')
        .select('id')
        .eq('userId', userId)
        .eq('bookId', id)
        .single()
      
      hasPurchased = !!purchase
    }

    return NextResponse.json({
      id: book.id,
      title: book.title,
      author: book.author,
      description: book.description,
      price: book.price,
      coverImage: book.cover_image,
      isFree: book.is_free,
      isPublished: book.is_published,
      chapters: (book as any).Chapter || [],
      hasPurchased,
      canReadFree: book.is_free
    })
  } catch (error: any) {
    console.error('Get book error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const data = await request.json()

    const { data: book, error } = await supabase
      .from('Book')
      .update(data)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json(book)
  } catch (error: any) {
    console.error('Update book error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const { error } = await supabase
      .from('Book')
      .delete()
      .eq('id', id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Delete book error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}