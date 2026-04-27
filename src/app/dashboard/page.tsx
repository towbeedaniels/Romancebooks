'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Navbar } from '@/components/Navbar'
import { Button } from '@/components/ui/Button'
import { Skeleton, SkeletonList } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import styles from './page.module.css'

interface Purchase {
  id: string
  book: {
    id: string
    title: string
    author: string
  }
  createdAt: string
}

interface Transaction {
  id: string
  amount: number
  type: string
  status: string
  createdAt: string
}

export default function DashboardPage() {
  const { data: session, status, update } = useSession()
  const router = useRouter()
  const { addToast } = useToast()
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [walletAmount, setWalletAmount] = useState('')
  const [depositing, setDepositing] = useState(false)
  const [depositError, setDepositError] = useState('')

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login')
    }
  }, [status, router])

  useEffect(() => {
    if (status === 'authenticated') {
      Promise.all([
        fetch('/api/purchases').then((r) => r.json()),
        fetch('/api/wallet').then((r) => r.json()),
      ])
        .then(([pData, tData]) => {
          setPurchases(Array.isArray(pData) ? pData : [])
          if (tData && tData.transactions) {
            setTransactions(tData.transactions)
          } else if (Array.isArray(tData)) {
            setTransactions(tData)
          }
        })
        .finally(() => setLoading(false))
    }
  }, [status])

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault()
    const amount = parseInt(walletAmount)
    
    if (amount < 100) {
      setDepositError('Minimum deposit is ₦100')
      return
    }

    setDepositing(true)
    setDepositError('')

    try {
      const res = await fetch('/api/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Deposit failed')
      }

      const tRes = await fetch('/api/wallet')
      const tData = await tRes.json()
      setTransactions(tData.transactions || tData || [])

      await update({ walletBalance: (session?.user as any)?.walletBalance + amount })
      
      setWalletAmount('')
      addToast('success', 'Deposit initiated! Check your phone for payment.')
    } catch (err: any) {
      setDepositError(err.message)
      addToast('error', err.message)
    } finally {
      setDepositing(false)
    }
  }

  if (status === 'loading' || loading) {
    return (
      <>
        <Navbar />
        <div className={styles.main}>
          <div className={styles.container}>
            <div className={styles.header}>
              <SkeletonList count={1} />
            </div>
            <div className={styles.stats}>
              {[1, 2, 3, 4].map(i => (
                <div key={i} className={styles.statCard}>
                  <Skeleton width={48} height={48} variant="circular" />
                  <Skeleton width="60%" height={16} />
                  <Skeleton width="40%" height={32} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </>
    )
  }

  const walletBalance = (session?.user as any)?.walletBalance || 0

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        <div className={styles.container}>
          <div className={styles.header}>
            <h1 className={styles.welcome}>
              Welcome back,{' '}
              <span className={styles.welcomeHighlight}>
                {session?.user?.name || 'Reader'}
              </span>
            </h1>
            <p className={styles.subtitle}>
              Manage your books and wallet
            </p>
          </div>

          <div className={styles.stats}>
            <div className={styles.statCard}>
              <div className={styles.statIcon}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                  <line x1="1" y1="10" x2="23" y2="10" />
                </svg>
              </div>
              <span className={styles.statLabel}>Wallet Balance</span>
              <span className={`${styles.statValue} ${styles.accent}`}>₦{walletBalance.toFixed(2)}</span>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statIcon}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
              </div>
              <span className={styles.statLabel}>Books Owned</span>
              <span className={styles.statValue}>{(purchases || []).length}</span>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statIcon}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                  <polyline points="17 6 23 6 23 12" />
                </svg>
              </div>
              <span className={styles.statLabel}>Total Spent</span>
              <span className={styles.statValue}>
                ₦{(transactions || [])
                  .filter((t: Transaction) => t.type === 'PURCHASE' && t.status === 'COMPLETED')
                  .reduce((sum: number, t: Transaction) => sum + t.amount, 0)
                }
              </span>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statIcon}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <span className={styles.statLabel}>Member Since</span>
              <span className={styles.statValue}>
                {(session?.user as any)?.createdAt 
                  ? new Date((session?.user as any).createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
                  : 'New'}
              </span>
            </div>
          </div>

          <div className={styles.grid}>
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>My Books</h2>
                <Link href="/books" className={styles.sectionLink}>Browse More</Link>
              </div>
              
              {purchases.length > 0 ? (
                <div className={styles.list}>
                  {purchases.slice(0, 5).map((purchase) => (
                    <Link
                      href={`/read/${purchase.book.id}`}
                      key={purchase.id}
                      className={styles.listItem}
                    >
                      <div className={styles.listInfo}>
                        <span className={styles.listTitle}>{purchase.book.title}</span>
                        <span className={styles.listMeta}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                            <circle cx="12" cy="7" r="4" />
                          </svg>
                          {purchase.book.author}
                        </span>
                      </div>
                      <span className={styles.listAction}>
                        Read 
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="5" y1="12" x2="19" y2="12" />
                          <polyline points="12 5 19 12 12 19" />
                        </svg>
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className={styles.empty}>
                  <div className={styles.emptyIcon}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                    </svg>
                  </div>
                  <p>No books yet</p>
                  <Link href="/books" className="btn btn-primary btn-sm">
                    Browse Books
                  </Link>
                </div>
              )}
            </div>

            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>Load Wallet</h2>
              </div>
              
              <form onSubmit={handleDeposit} className={styles.depositForm}>
                <div className={styles.inputGroup}>
                  <span className={styles.currency}>₦</span>
                  <input
                    type="number"
                    className="input"
                    placeholder="Enter amount"
                    value={walletAmount}
                    onChange={(e) => setWalletAmount(e.target.value)}
                    min="100"
                  />
                </div>
                {depositError && <div className={styles.error}>{depositError}</div>}
                <Button 
                  type="submit" 
                  loading={depositing}
                  fullWidth
                >
                  Load Wallet
                </Button>
              </form>

              <div style={{ marginTop: 'var(--space-6)' }}>
                <h3 className={styles.sectionTitle} style={{ fontSize: 'var(--text-base)', marginBottom: 'var(--space-4)' }}>
                  Recent Transactions
                </h3>
                {transactions.length > 0 ? (
                  <div className={styles.list}>
                    {transactions.slice(0, 3).map((tx) => (
                      <div key={tx.id} className={styles.listItem} style={{ cursor: 'default' }}>
                        <div className={styles.listInfo}>
                          <span className={styles.listTitle}>
                            {tx.type === 'DEPOSIT' ? 'Wallet Deposit' : 'Book Purchase'}
                          </span>
                          <span className={styles.listMeta}>
                            {new Date(tx.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className={styles.listRight}>
                          <span className={`${styles.listAmount} ${
                            tx.type === 'DEPOSIT' ? styles.positive : styles.negative
                          }`}>
                            {tx.type === 'DEPOSIT' ? '+' : '-'}₦{tx.amount}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={styles.empty} style={{ padding: 'var(--space-4) 0' }}>No transactions yet</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  )
}