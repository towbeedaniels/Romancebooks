import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Please login' }, { status: 401 })
    }

    const userId = (session.user as any).id
    const { bookId } = await request.json()

    if (!bookId) {
      return NextResponse.json(
        { error: 'Book ID is required' },
        { status: 400 }
      )
    }

    // Check if already purchased
    const { data: existing } = await supabase
      .from('Purchase')
      .select('id')
      .eq('userId', userId)
      .eq('bookId', bookId)
      .single()
    
    if (existing) {
      return NextResponse.json({ error: 'Already purchased' }, { status: 400 })
    }
    
    // Get book
    const { data: book } = await supabase
      .from('Book')
      .select('*')
      .eq('id', bookId)
      .single()
    
    if (!book) {
      return NextResponse.json({ error: 'Book not found' }, { status: 404 })
    }
    
    if (book.is_free) {
      const { data: purchase, error } = await supabase
        .from('Purchase')
        .insert({ userId: userId, bookId: bookId })
        .select()
        .single()
      
      if (error) throw error
      return NextResponse.json(purchase)
    }
    
    // Get user balance
    const { data: user, error: userError } = await supabase
      .from('User')
      .select('walletBalance')
      .eq('id', userId)
      .single()
    
    if (userError) {
      console.error('Get user error:', userError)
      throw userError
    }
    
    if (!user || user.walletBalance < book.price) {
      return NextResponse.json(
        { error: 'Insufficient balance' },
        { status: 400 }
      )
    }
    
    // Deduct balance and create purchase
    await supabase
      .from('User')
      .update({ walletBalance: user.walletBalance - book.price })
      .eq('id', userId)
    
    const { data: purchase, error } = await supabase
      .from('Purchase')
      .insert({ userId: userId, bookId: bookId })
      .select()
      .single()
    
    if (error) throw error
    
    await supabase
      .from('WalletTransaction')
      .insert({
        userId: userId,
        amount: book.price,
        type: 'PURCHASE',
        reference: `purchase_${bookId}_${Date.now()}`,
        status: 'COMPLETED'
      })

    return NextResponse.json({ success: true, price: book.price })
  } catch (error: any) {
    console.error('Purchase error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Please login' }, { status: 401 })
    }
    
    const userId = (session.user as any).id
    
    const { data: purchases, error } = await supabase
      .from('Purchase')
      .select('*, Book(*)')
      .eq('userId', userId)
      .order('"createdAt"', { ascending: false })
    
    if (error) throw error
    
    // Map Book to book for frontend consistency
    const mappedPurchases = (purchases || []).map((p: any) => ({
      ...p,
      book: p.Book || null,
      Book: undefined
    }))
    
    return NextResponse.json(mappedPurchases)
  } catch (error: any) {
    console.error('Get purchases error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}