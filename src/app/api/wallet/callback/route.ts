import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function POST(request: Request) {
  try {
    const data = await request.json()
    
    const { reference, status } = data

    if (!reference) {
      return NextResponse.json({ error: 'Missing reference' }, { status: 400 })
    }

    const { data: transaction } = await supabase
      .from('WalletTransaction')
      .select('*')
      .eq('reference', reference)
      .single()

    if (!transaction) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })
    }

    if (status === 'SUCCESS' || status === 'COMPLETED') {
      // Update transaction status
      await supabase
        .from('WalletTransaction')
        .update({ status: 'COMPLETED' })
        .eq('reference', reference)

      // Update user balance
      const { data: user } = await supabase
        .from('User')
        .select('wallet_balance')
        .eq('id', transaction.user_id)
        .single()

      if (user) {
        await supabase
          .from('User')
          .update({ wallet_balance: user.wallet_balance + transaction.amount })
          .eq('id', transaction.user_id)
      }
    } else {
      await supabase
        .from('WalletTransaction')
        .update({ status: 'FAILED' })
        .eq('reference', reference)
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Callback error:', error)
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }
}