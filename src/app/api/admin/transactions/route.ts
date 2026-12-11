import { NextResponse } from 'next/server'
import { sql } from '@/lib/neon'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session || (session.user as any).role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const limitParam = parseInt(searchParams.get('limit') || '100', 10)
    const limit = Number.isNaN(limitParam) ? 100 : Math.min(Math.max(limitParam, 1), 500)

    const transactions = await sql.query(
      `SELECT wt.*, u.email AS "userEmail", u.name AS "userName"
       FROM "WalletTransaction" wt
       LEFT JOIN "User" u ON u.id = wt."userId"
       ORDER BY wt."createdAt" DESC
       LIMIT $1`,
      [limit]
    )

    const aggRows = await sql`
      SELECT
        COALESCE(SUM(amount) FILTER (WHERE type = 'PURCHASE' AND status = 'COMPLETED'), 0) AS "totalRevenue",
        COALESCE(SUM(amount) FILTER (WHERE type = 'DEPOSIT' AND status = 'COMPLETED'), 0) AS "totalDepositsCompleted",
        COALESCE(SUM(amount) FILTER (WHERE type = 'DEPOSIT' AND status = 'PENDING'), 0) AS "totalDepositsPending",
        COUNT(*)::int AS "transactionCount",
        COUNT(*) FILTER (WHERE status = 'PENDING')::int AS "pendingCount",
        COUNT(*) FILTER (WHERE status = 'FAILED')::int AS "failedCount"
      FROM "WalletTransaction"
    `
    const stats = aggRows[0]

    return NextResponse.json({
      transactions,
      stats: {
        totalRevenue: Number(stats.totalRevenue) || 0,
        totalDepositsCompleted: Number(stats.totalDepositsCompleted) || 0,
        totalDepositsPending: Number(stats.totalDepositsPending) || 0,
        transactionCount: stats.transactionCount,
        pendingCount: stats.pendingCount,
        failedCount: stats.failedCount,
      },
    })
  } catch (error: any) {
    console.error('Admin transactions error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
