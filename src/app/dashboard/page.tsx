'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Navbar } from '@/components/Navbar'
import { Button } from '@/components/ui/Button'
import { Skeleton, SkeletonList } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/Toast'
import { resolveBookId, resolveStaleLocalProgress } from '@/lib/readingProgress'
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

function DashboardContent() {
  const { data: session, status, update } = useSession()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { addToast } = useToast()
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  // True while a Paystack return is being verified. The dashboard stays on
  // its skeleton until confirmation finishes so the wallet card never
  // renders the stale session balance and then jumps (or bounces back)
  // when the credited balance arrives.
  const paymentReturnRef = useRef(
    Boolean(
      searchParams.get('reference') ||
      searchParams.get('trxref') ||
      searchParams.get('deposit') === 'success'
    )
  )
  const [confirmingPayment, setConfirmingPayment] = useState(paymentReturnRef.current)
  // Freshest DB balance from /api/wallet, shown in preference to the
  // session snapshot so a session refetch can't bounce the number.
  const [freshBalance, setFreshBalance] = useState<number | null>(null)
  // Each Paystack return is claimed exactly once (see the confirm effect
  // below); mountedRef guards the URL cleanup if the user navigates away.
  const paymentHandledRef = useRef<string | null>(null)
  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])
  const [walletAmount, setWalletAmount] = useState('')
  const [depositing, setDepositing] = useState(false)
  const [depositError, setDepositError] = useState('')
  const [showAllPurchases, setShowAllPurchases] = useState(false)
  const [showAllTransactions, setShowAllTransactions] = useState(false)
  const [progress, setProgress] = useState<
    { bookId: string; chapterNumber: number; chapterTitle: string; bookTitle: string; updatedAt?: string }[]
  >([])
  const [liveBooks, setLiveBooks] = useState<{ id: string; title: string }[] | null>(null)

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login')
    }
  }, [status, router])

  useEffect(() => {
    if (status === 'authenticated') {
      // On a Paystack return this fetch races the verification below: it
      // can snapshot the pre-credit balance/transactions. Let the
      // confirmation effect own those two values in that case.
      const paymentReturn = paymentReturnRef.current
      Promise.all([
        fetch('/api/purchases').then((r) => r.json()),
        fetch('/api/wallet').then((r) => r.json()),
        fetch('/api/chapter-purchases').then((r) => (r.ok ? r.json() : [])).catch(() => []),
      ])
        .then(([pData, tData, cpData]) => {
          const whole = Array.isArray(pData) ? pData : []
          // Serial books unlocked chapter-by-chapter also belong in My Books.
          const ownedIds = new Set(whole.map((p: any) => p.book?.id))
          const serialAsPurchases: Purchase[] = []
          if (Array.isArray(cpData)) {
            const seen = new Set<string>()
            for (const cp of cpData) {
              if (!cp.book?.id || ownedIds.has(cp.book.id) || seen.has(cp.book.id)) continue
              seen.add(cp.book.id)
              serialAsPurchases.push({
                id: `serial-${cp.book.id}`,
                book: { id: cp.book.id, title: cp.book.title, author: cp.book.author },
                createdAt: cp.createdAt,
              })
            }
          }
          setPurchases([...whole, ...serialAsPurchases])
          if (!paymentReturn) {
            if (tData && tData.transactions) {
              setTransactions(tData.transactions)
            } else if (Array.isArray(tData)) {
              setTransactions(tData)
            }
            if (typeof tData?.walletBalance === 'number') {
              setFreshBalance(tData.walletBalance)
            }
          }
        })
        .finally(() => {
          if (!paymentReturn) setLoading(false)
        })
    }
  }, [status])

  // Device-local reading progress (saved by the reader).
  useEffect(() => {
    try {
      const raw = localStorage.getItem('reading-progress')
      if (!raw) return
      const parsed = JSON.parse(raw)
      const entries = Object.entries<any>(parsed)
        .filter(([, e]) => e && e.bookTitle)
        .sort((a, b) => String(b[1].updatedAt).localeCompare(String(a[1].updatedAt)))
        .slice(0, 5)
        .map(([bookId, e]) => ({
          bookId,
          chapterNumber: e.chapterNumber,
          chapterTitle: e.chapterTitle,
          bookTitle: e.bookTitle,
          updatedAt: e.updatedAt,
        }))
      setProgress(entries)
    } catch {}
  }, [])

  // Cross-device Continue Reading: merge server-synced progress.
  useEffect(() => {
    if (status !== 'authenticated') return
    fetch('/api/progress')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.progress) return
        const dbEntries = d.progress
          .filter((r: any) => r.bookTitle)
          .map((r: any) => ({
            bookId: r.bookId,
            chapterNumber: r.chapterNumber,
            chapterTitle: r.chapterTitle || '',
            bookTitle: r.bookTitle,
            updatedAt: r.updatedAt,
          }))
        setProgress((prev) => {
          const byBook = new Map(prev.map((e) => [e.bookId, e]))
          for (const item of dbEntries) {
            const existing = byBook.get(item.bookId)
            if (!existing || String(item.updatedAt) > String(existing.updatedAt ?? '')) {
              byBook.set(item.bookId, item)
            }
          }
          return [...byBook.values()]
            .sort((a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')))
            .slice(0, 5)
        })
      })
      .catch(() => {})
  }, [status])

  // Load the live catalogue so saved progress can be reconciled against
  // it: book ids change on reseed, and dead ids link to a reader that
  // can only say "Unable to load chapter".
  useEffect(() => {
    fetch('/api/books?published=true&limit=100')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d) && d.length > 0) {
          setLiveBooks(d.map((b: any) => ({ id: b.id, title: b.title })))
          resolveStaleLocalProgress(d)
        }
      })
      .catch(() => {})
  }, [])

  // Remap/drop entries whose bookId no longer exists (by title where possible).
  useEffect(() => {
    if (!liveBooks) return
    setProgress((prev) => {
      const seen = new Set<string>()
      const next: typeof prev = []
      let changed = false
      for (const item of prev) {
        const resolvedId = resolveBookId(liveBooks, item.bookId, item.bookTitle)
        if (!resolvedId || seen.has(resolvedId)) {
          changed = true
          continue
        }
        seen.add(resolvedId)
        if (resolvedId !== item.bookId) changed = true
        next.push({ ...item, bookId: resolvedId })
      }
      return changed ? next : prev
    })
  }, [liveBooks, progress])

  // Returning from the Paystack checkout: Paystack appends
  // ?reference=…&trxref=… to /dashboard. Verify server-side (the webhook
  // is the backstop, but may land after the redirect), then refresh the
  // real balance from the server — never credited optimistically here.
  useEffect(() => {
    if (status !== 'authenticated') return
    const reference =
      searchParams.get('reference') || searchParams.get('trxref')
    const legacyReturn = searchParams.get('deposit') === 'success'
    const handleKey = reference || (legacyReturn ? 'legacy-deposit-success' : null)
    if (!handleKey) return
    // Claim this return exactly once. NextAuth's update() flips the
    // session status to "loading" and back, which re-runs this effect;
    // without the claim, each re-run re-verified the same reference and
    // the cleanup below suppressed the URL strip — an endless
    // verify → update → verify loop (skeleton/content flicker).
    if (paymentHandledRef.current === handleKey) return
    paymentHandledRef.current = handleKey
    ;(async () => {
      try {
        let verifyStatus: string | undefined
        let verifyOk = false
        if (reference) {
          const vRes = await fetch('/api/wallet/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reference }),
          })
          const vData = await vRes.json().catch(() => ({}))
          verifyOk = vRes.ok
          verifyStatus = vData.status
        }
        // Exactly one wallet fetch and one session update, after
        // verification has settled the deposit in the DB: the balance
        // lands once, at its final value, with no intermediate jumps.
        const res = await fetch('/api/wallet')
        const data = await res.json()
        if (data.transactions) setTransactions(data.transactions)
        if (typeof data.walletBalance === 'number') {
          setFreshBalance(data.walletBalance)
          await update({ walletBalance: data.walletBalance })
        }
        if (verifyStatus === 'COMPLETED') {
          addToast('success', 'Wallet topped up — happy reading!')
        } else if (verifyStatus === 'FAILED') {
          addToast('error', 'That payment didn’t go through. Please try again.')
        } else if (reference) {
          if (verifyOk) {
            addToast('info', 'Payment received — your balance is still processing. It will update shortly.')
          } else {
            addToast('info', 'Welcome back! If your payment completed, your balance will update shortly.')
          }
        } else {
          addToast('success', 'Welcome back! Your wallet balance has been refreshed.')
        }
      } catch {} finally {
        if (mountedRef.current) {
          setConfirmingPayment(false)
          setLoading(false)
          router.replace('/dashboard')
        }
      }
    })()
    // No cleanup cancelling the run: a status flip mid-flight must not
    // abort the URL cleanup that stops this return being re-handled.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, status])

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

      // Redirect to the Paystack-hosted checkout. Balance is credited
      // only after server-side verification — never optimistically here.
      if (data.paymentUrl) {
        window.location.href = data.paymentUrl
        return
      }

      throw new Error('Payment provider did not return a checkout link. Please try again.')
    } catch (err: any) {
      setDepositError(err.message)
      addToast('error', err.message)
    } finally {
      setDepositing(false)
    }
  }

  if (status === 'loading' || loading || confirmingPayment) {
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

  const walletBalance =
    freshBalance ?? Number((session?.user as any)?.walletBalance || 0)

  // Only entries that resolve to a live book get a Continue link.
  const displayProgress = liveBooks
    ? (() => {
        const seen = new Set<string>()
        const out: typeof progress = []
        for (const item of progress) {
          const resolvedId = resolveBookId(liveBooks, item.bookId, item.bookTitle)
          if (!resolvedId || seen.has(resolvedId)) continue
          seen.add(resolvedId)
          out.push({ ...item, bookId: resolvedId })
        }
        return out
      })()
    : progress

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

          {displayProgress.length > 0 && (
            <div className={styles.section} style={{ marginBottom: 'var(--space-6)' }}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>Continue Reading</h2>
              </div>
              <div className={styles.list}>
                {displayProgress.map((entry) => (
                  <Link
                    href={`/read/${entry.bookId}?chapter=${entry.chapterNumber}`}
                    key={entry.bookId}
                    className={styles.listItem}
                  >
                    <div className={styles.listInfo}>
                      <span className={styles.listTitle}>{entry.bookTitle}</span>
                      <span className={styles.listMeta}>
                        Chapter {entry.chapterNumber}: {entry.chapterTitle}
                      </span>
                    </div>
                    <span className={styles.listAction}>Continue →</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className={styles.grid}>
            <div className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>My Books</h2>
                <Link href="/books" className={styles.sectionLink}>Browse More</Link>
              </div>
              
              {purchases.length > 0 ? (
                <div className={styles.list}>
                  {(showAllPurchases ? purchases : purchases.slice(0, 5)).map((purchase) => (
                    <Link
                      href={`/read/${purchase.book.id}`}
                      key={purchase.id}
                      className={styles.listItem}
                    >
                      <div className={styles.listInfo}>
                        <span className={styles.listTitle}>{purchase.book.title}</span>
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
                  {purchases.length > 5 && (
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => setShowAllPurchases(!showAllPurchases)}
                      style={{ alignSelf: 'center' }}
                    >
                      {showAllPurchases ? 'Show less' : `Show all ${purchases.length} books`}
                    </button>
                  )}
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
                  <label htmlFor="wallet-amount" className="sr-only">
                    Amount to load into your wallet (naira)
                  </label>
                  <input
                    id="wallet-amount"
                    name="walletAmount"
                    type="number"
                    className="input"
                    placeholder="Enter amount"
                    value={walletAmount}
                    onChange={(e) => setWalletAmount(e.target.value)}
                    min="100"
                  />
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                  {[100, 500, 1000, 2000].map((n) => (
                    <button key={n} type="button" className="btn btn-outline btn-sm" onClick={() => setWalletAmount(String(n))}>
                      ₦{n}
                    </button>
                  ))}
                </div>
                {(parseInt(walletAmount) || 0) >= 100 && (
                  <p style={{ marginTop: 8, fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                    ≈ {Math.floor((parseInt(walletAmount) || 0) / 100)} book{Math.floor((parseInt(walletAmount) || 0) / 100) === 1 ? '' : 's'}
                  </p>
                )}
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
                    {(showAllTransactions ? transactions : transactions.slice(0, 3)).map((tx) => (
                      <div key={tx.id} className={styles.listItem} style={{ cursor: 'default' }}>
                        <div className={styles.listInfo}>
                          <span className={styles.listTitle}>
                            {tx.type === 'DEPOSIT' ? 'Wallet Deposit' : 'Book Purchase'}
                          </span>
                          <span className={styles.listMeta}>
                            {new Date(tx.createdAt).toLocaleDateString()}
                            {tx.status !== 'COMPLETED' ? ` · ${tx.status}` : ''}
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
                    {transactions.length > 3 && (
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => setShowAllTransactions(!showAllTransactions)}
                        style={{ alignSelf: 'center' }}
                      >
                        {showAllTransactions ? 'Show less' : `Show all ${transactions.length} transactions`}
                      </button>
                    )}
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

export default function DashboardPage() {
  return (
    <Suspense fallback={null}>
      <DashboardContent />
    </Suspense>
  )
}