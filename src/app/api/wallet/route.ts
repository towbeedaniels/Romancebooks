import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { v4 as uuidv4 } from 'uuid'

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session) {
      return NextResponse.json({ error: 'Please login' }, { status: 401 })
    }

    const userId = (session.user as any).id
    const { amount } = await request.json()

    if (amount === undefined || amount === null) {
      return NextResponse.json(
        { error: 'Amount is required' },
        { status: 400 }
      )
    }

    if (typeof amount !== 'number' || amount < 100) {
      return NextResponse.json(
        { error: 'Minimum deposit is ₦100' },
        { status: 400 }
      )
    }

    const reference = `dep_${uuidv4()}`
    
    await supabase
      .from('WalletTransaction')
      .insert({
        userId: userId,
        amount,
        type: 'DEPOSIT',
        reference,
        status: 'PENDING'
      })

    const depositUrl = `https://testapi.opaycheckout.com/api/v1/international/payment/create`

    const payload = {
      reference,
      country: 'NG',
      amount: {
        currency: 'NGN',
        total: amount * 100
      },
      payMethod: 'OpayWalletNgQR',
      callbackUrl: process.env.OPAY_CALLBACK_URL,
      product: {
        name: 'Wallet Deposit',
        description: `Deposit ₦${amount} to RomanceBooks Wallet`
      }
    }

    return NextResponse.json({
      paymentUrl: depositUrl,
      reference,
      payload
    })
  } catch (error: any) {
    console.error('Deposit error:', error)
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

    const [transactionsRes, userRes] = await Promise.all([
      supabase
        .from('WalletTransaction')
        .select('*')
        .eq('userId', userId)
        .order('"createdAt"', { ascending: false })
        .limit(50),
      supabase
        .from('User')
        .select('"createdAt"')
        .eq('id', userId)
        .single()
    ])

    if (transactionsRes.error) throw transactionsRes.error

    return NextResponse.json({ 
      transactions: transactionsRes.data || [],
      user: userRes.data
    })
  } catch (error: any) {
    console.error('Get transactions error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}