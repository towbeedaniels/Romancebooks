'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { AdminNavbar } from '@/components/AdminNavbar'
import styles from './page.module.css'

interface Transaction {
  id: string
  userId: string
  userEmail: string | null
  userName: string | null
  amount: number
  type: 'DEPOSIT' | 'PURCHASE' | 'REFUND'
  reference: string | null
  status: 'PENDING' | 'COMPLETED' | 'FAILED'
  createdAt: string
}

interface Stats {
  totalRevenue: number
  totalDepositsCompleted: number
  totalDepositsPending: number
  transactionCount: number
  pendingCount: number
  failedCount: number
}

function naira(value: number | string | null | undefined) {
  const num = Number(value) || 0
  return `₦${num.toLocaleString('en-NG', { maximumFractionDigits: 0 })}`
}

export default function AdminTransactionsPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login')
      return
    }

    if (status === 'authenticated' && (session.user as any)?.role !== 'ADMIN') {
      router.push('/')
      return
    }

    if (status === 'authenticated') {
      fetch('/api/admin/transactions?limit=200')
        .then((res) => res.json())
        .then((data) => {
          setTransactions(data.transactions || [])
          setStats(data.stats || null)
        })
        .finally(() => setLoading(false))
    }
  }, [status, session, router])

  if (status === 'loading' || loading) {
    return <div className={styles.loading}>Loading...</div>
  }

  return (
    <>
      <AdminNavbar />
      <main className={styles.main}>
        <div className={styles.container}>
          <div className={styles.header}>
            <h1 className={styles.title}>Transactions</h1>
          </div>

          {stats && (
            <div className={styles.stats}>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>Book revenue</span>
                <span className={styles.statValue}>{naira(stats.totalRevenue)}</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>Deposits completed</span>
                <span className={styles.statValue}>{naira(stats.totalDepositsCompleted)}</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>Deposits pending</span>
                <span className={styles.statValue}>{naira(stats.totalDepositsPending)}</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>Transactions</span>
                <span className={styles.statValue}>{stats.transactionCount}</span>
              </div>
            </div>
          )}

          {transactions.length > 0 ? (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>User</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Reference</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td>{new Date(tx.createdAt).toLocaleDateString()}</td>
                      <td>
                        <div className={styles.userName}>{tx.userName || '—'}</div>
                        <div className={styles.userEmail}>{tx.userEmail || ''}</div>
                      </td>
                      <td>{tx.type}</td>
                      <td>{naira(tx.amount)}</td>
                      <td>
                        <span className={`${styles.badge} ${styles[tx.status.toLowerCase()]}`}>
                          {tx.status}
                        </span>
                      </td>
                      <td className={styles.reference}>{tx.reference || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={styles.empty}>
              <p>No transactions yet.</p>
            </div>
          )}
        </div>
      </main>
    </>
  )
}
