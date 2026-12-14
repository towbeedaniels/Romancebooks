'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Navbar } from '@/components/Navbar'
import styles from './page.module.css'

interface Chapter {
  id: string
  number: number
  title: string
  content?: string | null
  locked?: boolean
  wordCount?: number
  readMinutes?: number
}

interface Book {
  id: string
  title: string
  author: string
  description: string
  coverImage: string | null
  price: number
  isFree: boolean
  isPublished: boolean
  genre?: string | null
  tags?: string[]
  freeChapterCount?: number
  chapters: Chapter[]
  hasPurchased: boolean
  canReadFree: boolean
  isSerial?: boolean
  chapterPrice?: number
  serialCap?: number
  ownedChapterNumbers?: number[]
  paidForSerial?: number
}

interface RecBook {
  id: string
  title: string
  author: string
  coverImage: string | null
  price: number
  isFree: boolean
  genre?: string | null
  tags?: string[]
  chapters?: { id: string }[]
  isSerial?: boolean
  chapterPrice?: number
}

function formatWords(words: number): string {
  if (words >= 1000) return `${(words / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return `${words}`
}

export default function BookPage() {
  const params = useParams()
  const id = params.id as string
  const { data: session, update } = useSession()
  const router = useRouter()
  const [book, setBook] = useState<Book | null>(null)
  const [loading, setLoading] = useState(true)
  const [purchasing, setPurchasing] = useState(false)
  const [error, setError] = useState('')
  const [descExpanded, setDescExpanded] = useState(false)
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')
  const [progressChapter, setProgressChapter] = useState<number | null>(null)
  const [recs, setRecs] = useState<RecBook[]>([])
  const [progressByBook, setProgressByBook] = useState<Record<string, any>>({})
  const [savedInfo, setSavedInfo] = useState<{ chapters: number; bytes: number } | null>(null)
  const [savingOffline, setSavingOffline] = useState(false)

  useEffect(() => {
    if (!(session?.user as any)?.id) return
    fetch('/api/progress')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.progress) setProgressByBook(Object.fromEntries(d.progress.map((r: any) => [r.bookId, r])))
      })
      .catch(() => {})
  }, [session])

  useEffect(() => {
    if (!book?.id) return
    import('@/lib/offline')
      .then((m) => m.offlineBookInfo(book.id))
      .then(setSavedInfo)
      .catch(() => {})
  }, [book?.id])

  useEffect(() => {
    setLoading(true)
    fetch(`/api/books/${id}`)
      .then((res) => res.json())
      .then((data) => setBook(data && data.title ? data : null))
      .catch(() => setBook(null))
      .finally(() => setLoading(false))
  }, [id, session])

  useEffect(() => {
    try {
      const raw = localStorage.getItem('reading-progress')
      if (raw) {
        const map = JSON.parse(raw)
        const entry = map?.[id]
        if (entry && typeof entry.chapterNumber === 'number') {
          setProgressChapter(entry.chapterNumber)
        }
      }
    } catch {
      setProgressChapter(null)
    }
  }, [id])

  useEffect(() => {
    if (!book) return
    let cancelled = false
    fetch('/api/books?published=true&limit=100')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !Array.isArray(data)) return
        const mine = new Set(book.tags || [])
        const scored = data
          .filter((b: RecBook) => b.id !== book.id)
          .map((b: RecBook) => {
            let score = 0
            if (book.genre && b.genre === book.genre) score += 2
            for (const t of b.tags || []) if (mine.has(t)) score += 1
            return { b, score }
          })
          .filter((x: { score: number }) => x.score > 0)
          .sort((a: { score: number }, b: { score: number }) => b.score - a.score)
          .slice(0, 8)
          .map((x: { b: RecBook }) => x.b)
        setRecs(scored)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book?.id])

  const handlePurchase = async () => {
    if (!session) {
      router.push('/auth')
      return
    }

    setPurchasing(true)
    setError('')

    try {
      const res = await fetch('/api/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId: id }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Purchase failed')
      }

      await update()
      setBook((prev) => (prev ? { ...prev, hasPurchased: true } : null))
      router.push(`/read/${id}`)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setPurchasing(false)
    }
  }

  const handleSerialUnlock = async (mode: 'next' | 'bundle' | 'full') => {
    if (!session) {
      router.push('/auth')
      return
    }
    setPurchasing(true)
    setError('')
    try {
      const res = await fetch('/api/chapter-purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId: id, mode }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Unlock failed')
      }
      await update()
      const bookRes = await fetch(`/api/books/${id}`)
      if (bookRes.ok) {
        const fresh = await bookRes.json()
        setBook((prev) =>
          prev
            ? {
                ...prev,
                ownedChapterNumbers: fresh.ownedChapterNumbers ?? prev.ownedChapterNumbers,
                paidForSerial: fresh.paidForSerial ?? prev.paidForSerial,
              }
            : prev
        )
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setPurchasing(false)
    }
  }

  if (loading) {
    return (
      <>
        <Navbar />
        <main className={styles.main}>
          <div className={styles.heroWrap}>
            <div className={styles.container}>
              <div className={styles.heroCard}>
                <div className={[styles.skel, styles.skelCover].join(' ')} />
                <div className={styles.skelLines}>
                  <div className={[styles.skel, styles.skelTitle].join(' ')} />
                  <div className={[styles.skel, styles.skelLine].join(' ')} />
                  <div className={[styles.skel, styles.skelLine].join(' ')} />
                  <div className={[styles.skel, styles.skelLineShort].join(' ')} />
                </div>
              </div>
            </div>
          </div>
        </main>
      </>
    )
  }

  if (!book) {
    return (
      <>
        <Navbar />
        <main className={styles.main}>
          <div className={styles.container}>
            <div className={styles.notFound}>
              <h1 className={styles.notFoundTitle}>Book not found</h1>
              <p className={styles.notFoundText}>
                This story may have been removed, or the link is wrong.
              </p>
              <Link href="/books" className="btn btn-primary">
                Browse all books
              </Link>
            </div>
          </div>
        </main>
      </>
    )
  }

  const chapters = book.chapters || []
  const canAccess = book.hasPurchased || book.canReadFree
  const freeCount = book.freeChapterCount ?? 0
  const ownedNums = book.ownedChapterNumbers || []
  const chapterPrice = book.chapterPrice || 100
  const serialCap = book.serialCap || 0
  const paidForSerial = book.paidForSerial || 0
  const remainingCap = serialCap > 0 ? Math.max(serialCap - paidForSerial, 0) : Number.POSITIVE_INFINITY
  const lockedRemaining = chapters.filter((ch) => ch.number > freeCount && !ownedNums.includes(ch.number)).length
  const totalMinutes = chapters.reduce((sum, ch) => sum + (ch.readMinutes || 0), 0)
  const totalWords = chapters.reduce((sum, ch) => sum + (ch.wordCount || 0), 0)
  const sortedChapters = sortOrder === 'desc' ? [...chapters].reverse() : chapters

  const prog = book ? progressByBook[book.id] : null
  // Device-local target first, falling back to the server-synced chapter
  // so Continue works on a new device too.
  const effectiveProgressChapter = progressChapter ?? prog?.chapterNumber ?? null
  const continueTarget =
    effectiveProgressChapter &&
    (book.hasPurchased || book.isFree || effectiveProgressChapter <= freeCount || ownedNums.includes(effectiveProgressChapter))
      ? effectiveProgressChapter
      : null
  const finished =
    !!prog && chapters.length > 0 && (prog.readThrough || 0) >= chapters.length

  const primaryLabel = purchasing
    ? 'Processing…'
    : finished
      ? 'Read again'
      : !(session?.user as any)?.id
        ? 'Sign in to read'
      : canAccess
      ? continueTarget
        ? `Continue · Chapter ${continueTarget}`
        : book.hasPurchased || book.isFree
          ? 'Read Now'
          : `Read Free Preview (${freeCount} chapter${freeCount === 1 ? '' : 's'})`
      : book.isFree
        ? 'Get Free'
        : book.isSerial ? `Unlock next chapter · ₦${chapterPrice}` : `Unlock for ₦${book.price}`

  const primaryAction = () => {
    if (!(session?.user as any)?.id) {
      router.push(`/auth?callbackUrl=${encodeURIComponent(`/read/${id}?chapter=${finished ? 1 : continueTarget || 1}`)}`)
      return
    }
    if (canAccess) {
      router.push(
        finished
          ? `/read/${id}?chapter=1`
          : continueTarget
            ? `/read/${id}?chapter=${continueTarget}`
            : `/read/${id}`
      )
    } else if (book.isSerial) {
      handleSerialUnlock('next')
    } else {
      handlePurchase()
    }
  }

  const isPreviewChapter = (ch: Chapter) =>
    !book.isFree && !book.hasPurchased && freeCount > 0 && ch.number <= freeCount

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        <section className={styles.heroWrap}>
          {book.coverImage && (
            <div className={styles.backdrop} aria-hidden="true">
              <Image
                src={book.coverImage}
                alt=""
                fill
                className={styles.backdropImg}
                priority
              />
              <div className={styles.backdropOverlay} />
            </div>
          )}
          <div className={styles.container}>
            <Link href="/books" className={styles.backLink}>
              ← All books
            </Link>

            <div className={styles.heroCard}>
              <div className={styles.coverWrap}>
                <div className={styles.cover}>
                  {book.coverImage ? (
                    <Image src={book.coverImage} alt={book.title} fill priority />
                  ) : (
                    <span className={styles.coverPlaceholder}>
                      {book.title.charAt(0)}
                    </span>
                  )}
                </div>
              </div>

              <div className={styles.info}>
                <div className={styles.badgeRow}>
                  {book.genre && (
                    <Link
                      href={`/books?genre=${encodeURIComponent(book.genre)}`}
                      className={styles.genrePill}
                    >
                      {book.genre}
                    </Link>
                  )}
                  {book.isFree && <span className={styles.freePill}>Free</span>}
                  {!book.isFree && freeCount > 0 && (
                    <span className={styles.previewPill}>
                      First {freeCount} chapter{freeCount === 1 ? '' : 's'} free
                    </span>
                  )}
                  {book.hasPurchased && (
                    <span className={styles.ownedPill}>✓ In your library</span>
                  )}
                  {book.isSerial && !book.isFree && (
                    <span className={styles.previewPill}>₦{chapterPrice}/chapter</span>
                  )}
                  {book.isSerial && paidForSerial > 0 && !book.hasPurchased && (
                    <span className={styles.ownedPill}>✓ {ownedNums.length} chapter{ownedNums.length === 1 ? '' : 's'} unlocked</span>
                  )}
                </div>

                <h1 className={styles.title}>{book.title}</h1>

                {book.author && (
                  <div className={styles.authorRow}>
                    <span className={styles.authorAvatar}>{book.author.charAt(0)}</span>
                    <span>
                      by <span className={styles.authorName}>{book.author}</span>
                    </span>
                  </div>
                )}

                <div className={styles.statsRow}>
                  <div className={styles.stat}>
                    <span className={styles.statValue}>{chapters.length}</span>
                    <span className={styles.statLabel}>Chapters</span>
                  </div>
                  <div className={styles.stat}>
                    <span className={styles.statValue}>
                      {totalMinutes > 0 ? `≈${totalMinutes}` : '—'}
                    </span>
                    <span className={styles.statLabel}>Minutes</span>
                  </div>
                  <div className={styles.stat}>
                    <span className={styles.statValue}>
                      {totalWords > 0 ? formatWords(totalWords) : '—'}
                    </span>
                    <span className={styles.statLabel}>Words</span>
                  </div>
                  <div className={styles.stat}>
                    <span className={styles.statValue}>
                      {book.isFree ? 'Free' : book.isSerial ? `₦${chapterPrice}/ch` : `₦${book.price}`}
                    </span>
                    <span className={styles.statLabel}>{book.isSerial ? 'Per chapter' : 'Price'}</span>
                  </div>
                </div>

                <h2 className={styles.aboutLabel}>About this book</h2>
                <p
                  className={[
                    styles.description,
                    !descExpanded ? styles.descriptionClamp : '',
                  ].join(' ')}
                >
                  {book.description}
                </p>
                {book.description && book.description.length > 180 && (
                  <button
                    type="button"
                    className={styles.moreBtn}
                    onClick={() => setDescExpanded((v) => !v)}
                  >
                    {descExpanded ? 'Show less' : 'Read more'}
                  </button>
                )}
                {freeCount > 0 && !book.isFree && (
                  <p className={styles.markerAside}>
                    First {freeCount} chapter{freeCount === 1 ? '' : 's'} free — start reading free{book.isSerial ? (session ? `, then ₦${chapterPrice} per chapter — never more than ₦${serialCap} for the full serial.` : ` — sign in to start, then ₦${chapterPrice} per chapter.`) : (session ? `, unlock the rest for ₦${book.price} when you're hooked.` : ' — sign in to start, unlock the rest when you\'re hooked.')}
                  </p>
                )}

                {book.tags && book.tags.length > 0 && (
                  <div className={styles.tagRow}>
                    {book.tags.map((tag) => (
                      <Link
                        key={tag}
                        href={`/books?tag=${encodeURIComponent(tag)}`}
                        className={styles.tagChip}
                      >
                        {tag}
                      </Link>
                    ))}
                  </div>
                )}

                {error && (
                  <p className={styles.buyError} role="alert">
                    {error}
                  </p>
                )}

                <div className={styles.actions}>
                  <button
                    onClick={primaryAction}
                    className="btn btn-primary btn-lg"
                    disabled={purchasing}
                  >
                    {primaryLabel}
                  </button>
                  <a href="#chapters" className="btn btn-outline btn-lg">
                    Chapters
                  </a>
                </div>
                {book.isSerial && !book.hasPurchased && !book.isFree && (
                  <div className={styles.serialPanel}>
                    <h3 className={styles.serialTitle}>Keep reading, chapter by chapter</h3>
                    <p className={styles.serialSub}>
                      First {freeCount} chapters free · ₦{chapterPrice} per chapter · full serial capped at ₦{serialCap} total{paidForSerial > 0 ? ` · ₦${paidForSerial} paid so far` : ''}
                    </p>
                    <div className={styles.serialBtns}>
                      <button type="button" className="btn btn-primary" disabled={purchasing || lockedRemaining === 0} onClick={() => handleSerialUnlock('next')}>Unlock next chapter · ₦{Math.min(chapterPrice, remainingCap)}</button>
                      <button type="button" className="btn btn-outline" disabled={purchasing || lockedRemaining === 0} onClick={() => handleSerialUnlock('bundle')}>Next 5 chapters · ₦{Math.min(5 * chapterPrice, remainingCap)}</button>
                      <button type="button" className="btn btn-outline" disabled={purchasing || lockedRemaining === 0} onClick={() => handleSerialUnlock('full')}>Full serial · ₦{Math.min(lockedRemaining * chapterPrice, remainingCap)}</button>
                    </div>
                    {session && (
                      <Link href="/dashboard" className={styles.serialTopUp}>Top up your GeeWallet →</Link>
                    )}
                  </div>
                )}
                <div style={{ marginTop: 12 }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={savingOffline}
                    onClick={async () => {
                      setSavingOffline(true)
                      try {
                        const m = await import('@/lib/offline')
                        if (savedInfo) {
                          await m.deleteOfflineBook(book.id)
                          setSavedInfo(null)
                        } else {
                          await m.saveBookOffline(book.id)
                          setSavedInfo(await m.offlineBookInfo(book.id))
                        }
                      } catch (e: any) {
                        setError(e?.message || 'Could not save offline')
                      } finally {
                        setSavingOffline(false)
                      }
                    }}
                  >
                    {savingOffline
                      ? 'Saving…'
                      : savedInfo
                        ? `Downloaded ✓ · ~${Math.max(1, Math.round(savedInfo.bytes / 1024))} KB · ${savedInfo.chapters} chapters on this device`
                        : 'Save offline'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className={styles.container}>
          <section className={styles.chapters} id="chapters">
            <div className={styles.chaptersHeader}>
              <h2 className={styles.chaptersTitle}>
                Chapters{' '}
                <span className={styles.chaptersCount}>({chapters.length})</span>
              </h2>
              <div className={styles.sortToggle} role="group" aria-label="Chapter order">
                <button
                  type="button"
                  className={sortOrder === 'asc' ? styles.sortActive : ''}
                  onClick={() => setSortOrder('asc')}
                >
                  Oldest first
                </button>
                <button
                  type="button"
                  className={sortOrder === 'desc' ? styles.sortActive : ''}
                  onClick={() => setSortOrder('desc')}
                >
                  Newest first
                </button>
              </div>
            </div>

            {chapters.length > 0 ? (
              <div className={styles.chapterList}>
                {sortedChapters.map((chapter) => {
                  const readable =
                    book.hasPurchased || book.isFree || !chapter.locked || ownedNums.includes(chapter.number)
                  const inner = (
                    <>
                      <span className={styles.chapterNumber}>{chapter.number}</span>
                      <span className={styles.chapterMain}>
                        <span className={styles.chapterTitle}>{chapter.title}</span>
                        <span className={styles.chapterMeta}>
                          {chapter.readMinutes ? `~${chapter.readMinutes} min read` : ''}
                          {isPreviewChapter(chapter) && (
                            <span className={styles.previewTag}> · Free preview</span>
                          )}
                        </span>
                      </span>
                      {prog && chapter.number <= (prog.readThrough || 0) && (
                        <span className={styles.newPill}>✓ Read</span>
                      )}
                      {prog &&
                        chapter.number === chapters.length &&
                        prog.maxChapterReached >= 1 &&
                        chapter.number > prog.maxChapterReached && (
                          <span className={styles.newPill}>New chapter</span>
                        )}
                      {prog &&
                        chapter.number === prog.chapterNumber &&
                        chapter.number > (prog.readThrough || 0) &&
                        chapter.number <= (prog.maxChapterReached || 0) && (
                          <span className={styles.previewTag}>Continue</span>
                        )}
                      {readable ? (
                        <span className={styles.readLink}>Read →</span>
                      ) : (
                        <span
                          className={styles.lockIcon}
                          title="Unlock to read"
                          aria-label="Locked"
                        >
                          🔒
                        </span>
                      )}
                    </>
                  )
                  return readable ? (
                    <Link
                      key={chapter.id}
                      href={`/read/${id}?chapter=${chapter.number}`}
                      className={styles.chapterItem}
                    >
                      {inner}
                    </Link>
                  ) : (
                    <div key={chapter.id} className={styles.chapterItem}>
                      {inner}
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className={styles.noChapters}>No chapters yet</p>
            )}
          </section>

          {recs.length > 0 && (
            <section className={styles.recs}>
              <h2 className={styles.recsTitle}>You may also like</h2>
              <div className={styles.recRow}>
                {recs.map((r) => (
                  <Link key={r.id} href={`/books/${r.id}`} className={styles.recCard}>
                    <span className={styles.recCover}>
                      {r.coverImage ? (
                        <Image src={r.coverImage} alt={r.title} fill />
                      ) : (
                        <span className={styles.recPlaceholder}>
                          {r.title.charAt(0)}
                        </span>
                      )}
                      {r.isFree && <span className={styles.recBadge}>FREE</span>}
                    </span>
                    <span className={styles.recBookTitle}>{r.title}</span>
                    <span className={styles.recMeta}>
                      {r.chapters ? `${r.chapters.length} chapters · ` : ''}
                      {r.isFree ? 'Free' : r.isSerial ? `₦${r.chapterPrice || 100}/chapter` : `₦${r.price}`}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className={styles.stickyBar}>
          <span className={styles.stickyCover}>
            {book.coverImage ? (
              <Image src={book.coverImage} alt="" fill />
            ) : (
              <span className={styles.recPlaceholder}>{book.title.charAt(0)}</span>
            )}
          </span>
          <span className={styles.stickyInfo}>
            <span className={styles.stickyTitle}>{book.title}</span>
            <span className={styles.stickyPrice}>
              {book.isFree
                ? 'Free'
                : book.hasPurchased
                  ? 'In your library'
                  : book.isSerial ? `₦${chapterPrice}/chapter · ${chapters.length} chapters` : `₦${book.price} · ${chapters.length} chapters`}
            </span>
          </span>
          <button
            onClick={primaryAction}
            className="btn btn-primary"
            disabled={purchasing}
          >
            {canAccess
              ? continueTarget
                ? `Continue`
                : 'Read Now'
              : purchasing
                ? '…'
                : book.isFree
                  ? 'Get Free'
                  : 'Unlock'}
          </button>
        </div>
      </main>
    </>
  )
}
