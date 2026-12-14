'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useSession } from 'next-auth/react'
import { Navbar } from '@/components/Navbar'
import { Logo } from '@/components/Logo'
import { genreToneClass } from '@/lib/genreTone'
import { resolveBookId, resolveStaleLocalProgress } from '@/lib/readingProgress'
import { SkeletonCard } from '@/components/ui/Skeleton'
import styles from './page.module.css'

interface Book {
  id: string
  title: string
  author: string
  coverImage: string | null
  price: number
  isFree: boolean
  genre?: string | null
  tags?: string[]
  freeChapterCount?: number
  chapters: { id: string }[]
  purchased?: boolean
  isSerial?: boolean
  chapterPrice?: number
}

interface ReadingProgressEntry {
  chapterNumber: number
  chapterTitle: string
  bookTitle: string
  updatedAt: string
}

async function getBooks(session: any): Promise<Book[]> {
  try {
    const booksRes = await fetch('/api/books?published=true&limit=100')
    if (!booksRes.ok) throw new Error('Failed to load books')
    const books: Book[] = await booksRes.json()

    if (session) {
      const purchasesRes = await fetch('/api/purchases')
      if (purchasesRes.ok) {
        const purchases = await purchasesRes.json()
        const purchasedIds = (purchases || []).map((p: any) => p.book?.id || p.bookId)
        return books.map((book) => ({
          ...book,
          purchased: purchasedIds.includes(book.id),
        }))
      }
    }

    return books
  } catch {
    return []
  }
}

function loadReadingProgress(): { bookId: string; entry: ReadingProgressEntry }[] {
  try {
    const raw = localStorage.getItem('reading-progress')
    if (!raw) return []
    const parsed = JSON.parse(raw) as Record<string, ReadingProgressEntry>
    return Object.entries(parsed)
      .filter(([, e]) => e && e.bookTitle)
      .sort((a, b) => String(b[1].updatedAt).localeCompare(String(a[1].updatedAt)))
      .slice(0, 6)
      .map(([bookId, entry]) => ({ bookId, entry }))
  } catch {
    return []
  }
}

export default function HomePage() {
  const { data: session } = useSession()
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(true)
  const [progress, setProgress] = useState<{ bookId: string; entry: ReadingProgressEntry }[]>([])
  const [progressByBook, setProgressByBook] = useState<Record<string, any>>({})
  const [downloadedBooks, setDownloadedBooks] = useState<any[]>([])

  useEffect(() => {
    getBooks(session).then(data => {
      setBooks(data)
      setLoading(false)
    })
  }, [session])

  useEffect(() => {
    setProgress(loadReadingProgress())
  }, [])

  useEffect(() => {
    if (!(session?.user as any)?.id) return
    fetch('/api/progress')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.progress) {
          setProgressByBook(Object.fromEntries(d.progress.map((r: any) => [r.bookId, r])))
          // Cross-device Continue Reading: merge server rows with the
          // device-local ones, keeping the newest entry per book.
          const dbEntries: { bookId: string; entry: ReadingProgressEntry }[] = d.progress
            .filter((r: any) => r.bookTitle)
            .map((r: any) => ({
              bookId: r.bookId,
              entry: {
                chapterNumber: r.chapterNumber,
                chapterTitle: r.chapterTitle || '',
                bookTitle: r.bookTitle,
                updatedAt: r.updatedAt,
              },
            }))
          setProgress((prev) => {
            const byBook = new Map<string, { bookId: string; entry: ReadingProgressEntry }>()
            for (const item of [...prev, ...dbEntries]) {
              const existing = byBook.get(item.bookId)
              if (!existing || String(item.entry.updatedAt) > String(existing.entry.updatedAt)) {
                byBook.set(item.bookId, item)
              }
            }
            return [...byBook.values()]
              .sort((a, b) => String(b.entry.updatedAt).localeCompare(String(a.entry.updatedAt)))
              .slice(0, 6)
          })
        }
      })
      .catch(() => {})
  }, [session])

  useEffect(() => {
    import('@/lib/offline')
      .then((m) => m.listOfflineBooks())
      .then(setDownloadedBooks)
      .catch(() => {})
  }, [])

  // Book ids change when the catalogue is reseeded; saved Continue links
  // pointing at a dead id render "Unable to load chapter". Once the live
  // catalogue is known, remap saved ids by book title (or drop entries
  // for books that no longer exist) — in localStorage and in state.
  useEffect(() => {
    if (books.length === 0) return
    resolveStaleLocalProgress(books)
    setProgress((prev) => {
      const seen = new Set<string>()
      const next: typeof prev = []
      let changed = false
      for (const item of prev) {
        const resolvedId = resolveBookId(books, item.bookId, item.entry.bookTitle)
        if (!resolvedId || seen.has(resolvedId)) {
          changed = true
          continue
        }
        seen.add(resolvedId)
        if (resolvedId !== item.bookId) changed = true
        next.push({ bookId: resolvedId, entry: item.entry })
      }
      return changed ? next : prev
    })
  }, [books, progress])

  const allGenres = Array.from(new Set(books.map((b) => b.genre).filter(Boolean))) as string[]

  // Render only entries that resolve to a live book (until books load,
  // when we can't yet tell stale from valid, show what we have).
  const resolvedProgress =
    books.length > 0
      ? (() => {
          const seen = new Set<string>()
          const out: typeof progress = []
          for (const item of progress) {
            const resolvedId = resolveBookId(books, item.bookId, item.entry.bookTitle)
            if (!resolvedId || seen.has(resolvedId)) continue
            seen.add(resolvedId)
            out.push({ bookId: resolvedId, entry: item.entry })
          }
          return out
        })()
      : progress
  const currentProgress = resolvedProgress[0] || null
  const currentBook = currentProgress
    ? books.find((b) => b.id === currentProgress.bookId) || null
    : null
  const continueItems = currentBook ? resolvedProgress.slice(1) : resolvedProgress
  const [crDismissed, setCrDismissed] = useState(false)
  useEffect(() => { setCrDismissed(false) }, [currentProgress?.entry.updatedAt])
  const quickReads = books.filter((b) => (b.chapters?.length || 0) <= 3).slice(0, 8)
  const nigerianVoices = books
    .filter((b) => (b.tags || []).some((t) => /nigeria|nigerian|naija|9ja|lagos|abuja|enugu|ibadan|kaduna|lekki|calabar|port harcourt|benin city|jos|ilorin|abeokuta|owerri|onitsha|aba|uyo|warri|kano|zaria|maiduguri/i.test(t)))
    .slice(0, 8)

  return (
    <>
      <Navbar />
      <main>
        <section className={styles.hero}>
          <div className={styles.heroBackdrop} aria-hidden="true">
            <Image src={books.find((b) => b.coverImage)?.coverImage || '/covers/petrol-and-promises.webp'} alt="" fill sizes="100vw" priority />
          </div>
          <div className={styles.heroGlow} />
          <div className={styles.heroContent}>
            <div className={styles.heroTopRow}>
            <div className={styles.heroTag}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
              </svg>
              Stories for Every Mood · All Genres in One Place
            </div>
            <span className="sticker">{books.length > 0 ? `${books.length} stories · first chapters free` : 'Stories · first chapters free'}</span>
            </div>
            <h1 className={styles.heroTitle}>
              Your Next Favorite<br />
              <span className={styles.heroAccent}>Great Story</span>
            </h1>
            <p className={styles.heroSubtitle}>
              Thrillers, romance, fantasy, sci-fi, business and more — first chapters free, then pay per book, or per chapter on serials.
              No monthly subscription — load your GeeWallet, pay per book or chapter, and read instantly on any device.
            </p>
            <div className={styles.heroCta}>
              <Link href="/auth" className="btn btn-primary btn-lg">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <polyline points="10 17 15 12 10 7" />
                  <line x1="15" y1="12" x2="3" y2="12" />
                </svg>
                Start Reading
              </Link>
              <Link href="/books" className="btn btn-outline btn-lg">
                Browse Collection
              </Link>
            </div>
            {books.some((b) => b.coverImage) && (
              <div className={styles.heroCollage}>
                {books.filter((b) => b.coverImage).slice(0, 6).map((book) => (
                  <Link
                    key={book.id}
                    href={`/books/${book.id}`}
                    className={styles.heroCoverItem}
                    aria-label={book.title}
                  >
                    <Image src={book.coverImage!} alt={book.title} fill sizes="160px" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className={styles.features}>
          <div className={styles.container}>
            <div className={styles.featuresGrid}>
              <div className={styles.feature}>
                <div className={styles.featureIcon}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="6" width="18" height="13" rx="3" />
                    <path d="M3 10h18" />
                    <circle cx="17.2" cy="14.6" r="1.4" fill="var(--accent)" stroke="none" />
                    <circle cx="18.6" cy="4.9" r="2.7" fill="var(--accent)" stroke="#FFFFFF" strokeWidth="1.4" />
                  </svg>
                </div>
                <h3>Easy GeeWallet Top-up</h3>
                <p>Load your GeeWallet instantly and securely with Paystack — card, bank transfer or USSD, just a few taps and you&apos;re ready to read.</p>
              </div>
              <div className={styles.feature}>
                <div className={styles.featureIcon}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="16.5" width="18" height="4" rx="1.5" />
                    <rect x="5" y="11.5" width="16" height="4" rx="1.5" />
                    <path d="M8.5 5h9A1.5 1.5 0 0 1 19 6.5v4H7V6.5A1.5 1.5 0 0 1 8.5 5z" />
                    <path d="M16.5 5v4.4l-1.9-1.4-1.9 1.4V5z" fill="var(--accent)" stroke="none" />
                  </svg>
                </div>
                <h3>Curated Collections</h3>
                <p>Discover handpicked stories in every genre — from pulse-pounding thrillers to practical money guides. New books added regularly to keep you engaged.</p>
              </div>
              <div className={styles.feature}>
                <div className={styles.featureIcon}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
                    <path d="M12 7.2c-1.1-.9-2.6-1.2-4-1v6c1.4-.2 2.9.1 4 1 1.1-.9 2.6-1.2 4-1v-6c-1.4-.2-2.9.1-4 1z" />
                    <path d="M12 7.2v6" />
                    <circle cx="12" cy="18.3" r="1.3" fill="var(--accent)" stroke="none" />
                  </svg>
                </div>
                <h3>Read Anywhere</h3>
                <p>Seamless reading experience on any device. Your reading progress is saved to your account, so you can pick up right where you left off.</p>
              </div>
            </div>
          </div>
        </section>

        {allGenres.length > 0 && (
          <section className={styles.books}>
            <div className={styles.container}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}><span className={styles.sectionIndex}>01</span>Browse by Genre</h2>
                <p className={styles.sectionSubtitle}>
                  Romance, thrillers, fantasy, business — pick your mood
                </p>
              </div>
              <div className={styles.genreRow}>
                {allGenres.map((g) => (
                  <Link key={g} href={`/books?genre=${encodeURIComponent(g)}`} className={`${styles.genreChip} chipTone ${genreToneClass(g)}`}>
                    {g}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {quickReads.length > 0 && (
          <section className={styles.books}>
            <div className={styles.container}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}><span className={styles.sectionIndex}>02</span>Quick Reads</h2>
                <p className={styles.sectionSubtitle}>
                  Short books you can finish in one sitting — three chapters or fewer
                </p>
              </div>
              <div className={styles.shelfRow}>
                {quickReads.map((book) => (
                  <Link key={book.id} href={`/books/${book.id}`} className={styles.shelfCard}>
                    {book.coverImage && (
                      <span className={styles.shelfCover}>
                        <Image src={book.coverImage} alt={book.title} fill sizes="132px" />
                        {book.isFree ? (
                          <span className={styles.shelfBadge}>FREE</span>
                        ) : (book.freeChapterCount ?? 0) > 0 ? (
                          <span className={styles.shelfBadge}>{book.freeChapterCount} FREE CH</span>
                        ) : null}
                      </span>
                    )}
                    <span className={styles.shelfTitle}>{book.title}</span>
                    <span className={styles.shelfMeta}>
                      {book.genre} · {book.chapters?.length || 0} chapters
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {nigerianVoices.length > 0 && (
          <section className={styles.books}>
            <div className={styles.container}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}><span className={styles.sectionIndex}>03</span>Nigerian Voices</h2>
                <p className={styles.sectionSubtitle}>
                  Stories rooted in Nigeria — Lagos, Abuja, Enugu and beyond
                </p>
              </div>
              <div className={styles.shelfRow}>
                {nigerianVoices.map((book) => (
                  <Link key={book.id} href={`/books/${book.id}`} className={styles.shelfCard}>
                    {book.coverImage && (
                      <span className={styles.shelfCover}>
                        <Image src={book.coverImage} alt={book.title} fill sizes="132px" />
                        {book.isFree ? (
                          <span className={styles.shelfBadge}>FREE</span>
                        ) : (book.freeChapterCount ?? 0) > 0 ? (
                          <span className={styles.shelfBadge}>{book.freeChapterCount} FREE CH</span>
                        ) : null}
                      </span>
                    )}
                    <span className={styles.shelfTitle}>{book.title}</span>
                    <span className={styles.shelfMeta}>
                      {book.genre} · {book.chapters?.length || 0} chapters
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {!!(session?.user as any)?.id && continueItems.length > 0 && (
          <section className={styles.books}>
            <div className={styles.container}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}><span className={styles.sectionIndex}>04</span>Continue Reading</h2>
                <p className={styles.sectionSubtitle}>
                  Pick up where you left off, on any device
                </p>
              </div>
              <div className={styles.bookGrid}>
                {continueItems.map(({ bookId, entry }) => (
                  <Link
                    href={`/read/${bookId}?chapter=${entry.chapterNumber}`}
                    key={bookId}
                    className={styles.bookCard}
                  >
                    <div className={styles.bookInfo}>
                      <h3 className={styles.bookTitle}>{entry.bookTitle}</h3>
                      <p className={styles.bookAuthor}>
                        Chapter {entry.chapterNumber}: {entry.chapterTitle}
                      </p>
                      <div className={styles.bookMeta}>
                        <span className={styles.bookPrice}>Continue →</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {downloadedBooks.length > 0 && (
          <section className={styles.books}>
            <div className={styles.container}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}><span className={styles.sectionIndex}>05</span>Downloaded</h2>
                <p className={styles.sectionSubtitle}>Saved on this device — read anytime, even without data</p>
              </div>
              <div className={styles.shelfRow}>
                {downloadedBooks.map((b: any) => (
                  <div key={b.id} className={styles.shelfCard}>
                    <Link href={`/read/${b.id}`}>
                      <div className={styles.shelfCover}>
                        {b.coverImage ? <Image src={b.coverImage} alt={b.title} fill sizes="132px" /> : null}
                      </div>
                      <h3 className={styles.shelfTitle}>{b.title}</h3>
                    </Link>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={async () => {
                        const m = await import('@/lib/offline')
                        await m.deleteOfflineBook(b.id)
                        setDownloadedBooks((prev) => prev.filter((x) => x.id !== b.id))
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

<section className={styles.books}><div className={styles.container}><div className={styles.sectionHeader}><h2 className={styles.sectionTitle}><span className={styles.sectionIndex}>—</span>Most to Read</h2><p className={styles.sectionSubtitle}>The longest stories on the shelf right now</p></div>{[...books].sort((a,b)=>(b.chapters?.length||0)-(a.chapters?.length||0)).slice(0,5).map((b,i)=>(<Link key={b.id} href={`/books/${b.id}`} className={styles.rankRow}><span className={styles.rankIndex}>{String(i+1).padStart(2,'0')}</span><span className={styles.rankTitle}>{b.title}</span><span className={styles.rankMeta}>{b.chapters?.length||0} chapters · {b.isFree ? 'Free' : b.isSerial ? `₦${b.chapterPrice || 100}/chapter` : `₦${b.price}`}</span></Link>))}</div></section>
        <section className={styles.books}>
          <div className={styles.container}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}><span className={styles.sectionIndex}>06</span>Featured Books</h2>
              <p className={styles.sectionSubtitle}>
                Explore books in every genre — romance, thrillers, fantasy, business and more
              </p>
            </div>
            
            {loading ? (
              <div className={styles.bookGrid}>
                {[1, 2, 3, 4, 5, 6].map(i => (
                  <SkeletonCard key={i} />
                ))}
              </div>
            ) : books.length > 0 ? (
              <div className={styles.bookGrid}>
                {books.slice(0, 6).map((book, index) => (
                  <Link 
                    href={`/books/${book.id}`} 
                    key={book.id}
                    className={styles.bookCard}
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <div className={styles.bookCover}>
                      {book.coverImage ? (
                        <Image
                          src={book.coverImage}
                          alt={book.title} 
                          fill
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        />
                      ) : (
                        <span className={styles.bookCoverPlaceholder}>
                          {book.title.charAt(0)}
                        </span>
                      )}
                      {book.isFree && (
                        <span className={styles.bookBadge}>FREE</span>
                      )}
                      {!book.isFree && (book.freeChapterCount ?? 0) > 0 && (
                        <span className={styles.bookBadgePreview}>
                          {book.freeChapterCount} FREE CH
                        </span>
                      )}
                    </div>
                    <div className={styles.bookInfo}>
                      <h3 className={styles.bookTitle}>{book.title}</h3>
                      {book.author && (
                        <p className={styles.bookAuthor}>{book.author}</p>
                      )}
                      {progressByBook[book.id] && (progressByBook[book.id].readThrough || 0) > 0 && (progressByBook[book.id].readThrough || 0) >= (book.chapters?.length || 0) && (book.chapters?.length || 0) > 0 ? (
                        <span style={{ display: 'inline-block', marginTop: 6, padding: '2px 8px', borderRadius: 999, background: 'var(--primary-50)', color: 'var(--primary)', fontSize: 'var(--text-xs)', fontWeight: 600 }}>Finished ✓</span>
                      ) : progressByBook[book.id] && ((progressByBook[book.id].readThrough || 0) > 0 || progressByBook[book.id].chapterNumber > 1) ? (
                        <span style={{ display: 'inline-block', marginTop: 6, padding: '2px 8px', borderRadius: 999, background: 'var(--primary-50)', color: 'var(--primary)', fontSize: 'var(--text-xs)', fontWeight: 600 }}>Continue · Ch {progressByBook[book.id].chapterNumber} of {book.chapters?.length || 0}</span>
                      ) : null}
                      {book.tags && book.tags.length > 0 && (
                        <p className={styles.bookTags}>{book.tags.slice(0, 3).join(' · ')}</p>
                      )}
                      <div className={styles.bookMeta}>
                        <span className={styles.bookPrice}>
                          {book.purchased ? 'Purchased' : book.isFree ? 'Free' : book.isSerial ? `₦${book.chapterPrice || 100}/chapter` : `₦${book.price}`}
                        </span>
                        <span className={styles.bookChapters}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                          </svg>
                          {(book.chapters || []).length} chapters
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className={styles.emptyBooks}>
                <h3>No books available yet</h3>
                <p>Be the first to discover our collection!</p>
                <Link href="/auth?mode=register" className="btn btn-primary" style={{ marginTop: '1rem' }}>
                  Get Started
                </Link>
              </div>
            )}
            
            {books.length > 6 && (
              <div className={styles.viewAll}>
                <Link href="/books" className="btn btn-outline btn-lg">
                  View All Books
                </Link>
              </div>
            )}
          </div>
        </section>

        <section className={styles.books} style={{ background: 'var(--secondary)', padding: 'var(--space-16) 0' }}>
          <div className={styles.container} style={{ textAlign: 'center' }}>
            <h2 style={{ color: 'white', marginBottom: 'var(--space-4)' }}>Ready to Start Reading?</h2>
            <p style={{ color: 'var(--text-tertiary)', marginBottom: 'var(--space-8)' }}>
              Join readers across Nigeria
            </p>
            <Link href="/auth?mode=register" className="btn btn-primary btn-lg">
              Create Free Account
            </Link>
          </div>
        </section>

        {!!(session?.user as any)?.id && currentBook && currentProgress && !crDismissed && (
          <aside className={styles.currentlyCard} aria-label="Currently reading">
            <button
              type="button"
              className={styles.currentlyClose}
              onClick={() => setCrDismissed(true)}
              aria-label="Dismiss currently reading"
            >
              ×
            </button>
            {currentBook.coverImage && (
              <Link href={`/books/${currentBook.id}`} className={styles.currentlyCover} aria-label={currentBook.title}>
                <Image src={currentBook.coverImage} alt={currentBook.title} fill sizes="64px" />
              </Link>
            )}
            <div className={styles.currentlyInfo}>
              <span className={styles.currentlyEyebrow}>Currently Reading</span>
              <h2 className={styles.currentlyTitle}>{currentBook.title}</h2>
              <p className={styles.currentlyMeta}>
                Chapter {currentProgress.entry.chapterNumber} of{' '}
                {currentBook.chapters?.length || currentProgress.entry.chapterNumber}:{' '}
                {currentProgress.entry.chapterTitle}
              </p>
              <div
                className={styles.progressTrack}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(
                  100,
                  Math.round(
                    (currentProgress.entry.chapterNumber /
                      Math.max(1, currentBook.chapters?.length || currentProgress.entry.chapterNumber)) *
                      100
                  )
                )}
                aria-label="Reading progress"
              >
                <div
                  className={styles.progressFill}
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (currentProgress.entry.chapterNumber /
                          Math.max(1, currentBook.chapters?.length || currentProgress.entry.chapterNumber)) *
                          100
                      )
                    )}%`,
                  }}
                />
              </div>
            </div>
            <Link
              href={`/read/${currentBook.id}?chapter=${currentProgress.entry.chapterNumber}`}
              className="btn btn-primary"
            >
              Resume →
            </Link>
          </aside>
        )}
      </main>

      <footer className={styles.footer}>
        <div className={styles.container}>
          <div className={styles.footerContent}>
            <div className={styles.footerLogo}>
              <span style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                width: 32, 
                height: 32, 
                background: 'var(--primary)', 
                borderRadius: 8,
                color: 'white',
                fontSize: 16
              }}><Logo size={26} variant="white" /></span>
              Geestory
            </div>
            <div className={styles.footerLinks}>
              <Link href="/books" className={styles.footerLink}>Browse Books</Link>
              <Link href="/auth" className={styles.footerLink}>Sign In</Link>
              <Link href="/auth?mode=register" className={styles.footerLink}>Register</Link>
            </div>
          </div>
          <div className={styles.footerBottom}>
            © {new Date().getFullYear()} Geestory. All rights reserved.
          </div>
        </div>
      </footer>
    </>
  )
}