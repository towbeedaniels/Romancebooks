'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useSession } from 'next-auth/react'
import { Navbar } from '@/components/Navbar'
import styles from './page.module.css'
import { genreToneClass } from '@/lib/genreTone'

interface Book {
  id: string
  title: string
  author: string
  description: string
  coverImage: string | null
  price: number
  isFree: boolean
  genre?: string | null
  tags?: string[]
  freeChapterCount?: number
  chapters: { id: string; number: number; title: string }[]
  purchased?: boolean
  isSerial?: boolean
  chapterPrice?: number
}

type SortKey = 'newest' | 'price-asc' | 'price-desc' | 'chapters-desc' | 'title'

// Tropes start collapsed to the most-used few; the rest sit behind
// a "+N more tropes" expander so the filter row stays compact.
const VISIBLE_TROPE_COUNT = 8

const toolbarStyle: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.75rem',
  alignItems: 'center',
  margin: '1.5rem 0',
}

const inputStyle: React.CSSProperties = {
  padding: '0.55rem 0.8rem',
  borderRadius: '10px',
  border: '1px solid var(--border, #e5e7eb)',
  background: 'var(--input-bg, #fff)',
  color: 'inherit',
  fontSize: '0.95rem',
  minWidth: '180px',
  flex: '1 1 220px',
}

const selectStyle: React.CSSProperties = {
  ...inputStyle,
  flex: '0 1 auto',
  minWidth: '150px',
}

export default function BooksPage() {
  const { data: session } = useSession()
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [genre, setGenre] = useState('all')
  const [sort, setSort] = useState<SortKey>('newest')
  const [freeOnly, setFreeOnly] = useState(false)
  const [selectedTag, setSelectedTag] = useState('all')
  const [tropesExpanded, setTropesExpanded] = useState(false)
  const [progressByBook, setProgressByBook] = useState<Record<string, any>>({})

  // Deep links: /books?tag=Enemies%20to%20Lovers (book detail chips)
  // and /books?genre=Thriller (home genre shelf)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const tag = params.get('tag')
    if (tag) setSelectedTag(tag)
    const genreParam = params.get('genre')
    if (genreParam) setGenre(genreParam)
  }, [])

  useEffect(() => {
    const fetchBooks = async () => {
      try {
        const [booksRes, purchasesRes, progressRes] = await Promise.all([
          fetch('/api/books?published=true'),
          session ? fetch('/api/purchases') : Promise.resolve(null),
          session ? fetch('/api/progress') : Promise.resolve(null)
        ])

        if (!booksRes.ok) throw new Error('Failed to load books')
        const booksData = await booksRes.json()

        let purchasedIds: string[] = []
        if (purchasesRes && purchasesRes.ok) {
          const purchasesData = await purchasesRes.json()
          purchasedIds = (purchasesData || []).map((p: any) => p.book?.id || p.bookId).filter(Boolean)
        }

        let progressRows: any[] = []
        if (progressRes && progressRes.ok) {
          const pd = await progressRes.json()
          progressRows = pd.progress || []
        }
        setProgressByBook(Object.fromEntries(progressRows.map((r: any) => [r.bookId, r])))

        const booksWithStatus = booksData.map((book: Book) => ({
          ...book,
          purchased: purchasedIds.includes(book.id)
        }))

        setBooks(booksWithStatus)
      } catch (err: any) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchBooks()
  }, [session])

  const genres = useMemo(() => {
    const set = new Set<string>()
    books.forEach((b) => { if (b.genre) set.add(b.genre) })
    return Array.from(set).sort()
  }, [books])

  const allTags = useMemo(() => {
    const counts = new Map<string, number>()
    books.forEach((b) => (b.tags || []).forEach((t) => counts.set(t, (counts.get(t) || 0) + 1)))
    // Most-used tropes first so the collapsed row leads with what's
    // actually on the shelf; ties break alphabetically for stability.
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([t]) => t)
  }, [books])

  const firstTags = allTags.slice(0, VISIBLE_TROPE_COUNT)
  const visibleTags = tropesExpanded
    ? allTags
    : selectedTag !== 'all' && allTags.includes(selectedTag) && !firstTags.includes(selectedTag)
      ? [...firstTags, selectedTag]
      : firstTags
  const hiddenTropeCount = allTags.length - visibleTags.length

  const visibleBooks = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = books.filter((b) => {
      if (genre !== 'all' && b.genre !== genre) return false
      if (selectedTag !== 'all' && !(b.tags || []).includes(selectedTag)) return false
      if (freeOnly && !b.isFree && !(b.freeChapterCount && b.freeChapterCount > 0)) return false
      if (q && !b.title.toLowerCase().includes(q) && !(b.author || '').toLowerCase().includes(q)) return false
      return true
    })

    switch (sort) {
      case 'price-asc':
        list = [...list].sort((a, b) => (a.isFree ? 0 : a.price) - (b.isFree ? 0 : b.price))
        break
      case 'price-desc':
        list = [...list].sort((a, b) => b.price - a.price)
        break
      case 'chapters-desc':
        list = [...list].sort((a, b) => (b.chapters?.length || 0) - (a.chapters?.length || 0))
        break
      case 'title':
        list = [...list].sort((a, b) => a.title.localeCompare(b.title))
        break
      default:
        break // 'newest': API already returns most recent first
    }
    return list
  }, [books, search, genre, sort, freeOnly, selectedTag])

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        <div className={styles.container}>
          <h1 className={styles.title}>Browse Books</h1>
          <p className={styles.subtitle}>
            Discover stories waiting for you — every genre, pay per book or per chapter on serials
          </p>

          <div style={toolbarStyle} role="search" className={styles.filterBar}>
            <input
              style={inputStyle}
              type="search"
              placeholder="Search by title or author…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search books"
            />
            {genres.length > 0 && (
              <select
                style={selectStyle}
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                aria-label="Filter by genre"
              >
                <option value="all">All genres</option>
                {genres.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            )}
            <select
              style={selectStyle}
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label="Sort books"
            >
              <option value="newest">Newest first</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="chapters-desc">Most chapters</option>
              <option value="title">Title A–Z</option>
            </select>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={freeOnly}
                onChange={(e) => setFreeOnly(e.target.checked)}
              />
              Free / preview only
            </label>
          </div>

          {allTags.length > 0 && (
            <div className={styles.chipRow} aria-label="Filter by trope">
              <button
                type="button"
                className={`${styles.chip} ${selectedTag === 'all' ? styles.chipActive : ''}`}
                onClick={() => setSelectedTag('all')}
              >
                All tropes
              </button>
              {visibleTags.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={selectedTag === t}
                  className={`${styles.chip} chipTone ${genreToneClass(t)} ${selectedTag === t ? styles.chipActive : ''}`}
                  onClick={() => setSelectedTag(t === selectedTag ? 'all' : t)}
                >
                  {t}
                </button>
              ))}
              {allTags.length > VISIBLE_TROPE_COUNT && (
                <button
                  type="button"
                  className={styles.chipExpand}
                  aria-expanded={tropesExpanded}
                  onClick={() => setTropesExpanded((v) => !v)}
                >
                  {tropesExpanded ? 'Show less' : `+${hiddenTropeCount} more tropes`}
                </button>
              )}
            </div>
          )}

          {loading ? (
            <div className={styles.loading}>Loading books...</div>
          ) : error ? (
            <div className={styles.error}>{error}</div>
          ) : visibleBooks.length > 0 ? (
            <div className={styles.grid}>
              {visibleBooks.map((book) => (
                <Link
                  href={`/books/${book.id}`}
                  key={book.id}
                  className={styles.card}
                >
                  <div className={styles.cover}>
                    {book.coverImage ? (
                      <Image src={book.coverImage} alt={book.title} fill />
                    ) : (
                      <span className={styles.coverPlaceholder}>
                        {book.title.charAt(0)}
                      </span>
                    )}
                    {book.isFree ? (
                      <span className={styles.coverBadge}>FREE</span>
                    ) : (book.freeChapterCount ?? 0) > 0 ? (
                      <span className={styles.coverBadge}>{book.freeChapterCount} FREE CH</span>
                    ) : null}
                  </div>
                  <div className={styles.info}>
                    <h3 className={styles.bookTitle}>{book.title}</h3>
                    {(book.author || book.genre) && (
                      <p className={styles.bookAuthor}>{book.author || book.genre}</p>
                    )}
                    {book.tags && book.tags.length > 0 && (
                      <p className={styles.bookTags}>{book.tags.slice(0, 3).join(' · ')}</p>
                    )}
                    {progressByBook[book.id] && (progressByBook[book.id].readThrough || 0) > 0 && (progressByBook[book.id].readThrough || 0) >= (book.chapters?.length || 0) && (book.chapters?.length || 0) > 0 ? (
                      <span style={{ display: 'inline-block', marginTop: 6, padding: '2px 8px', borderRadius: 999, background: 'var(--primary-50)', color: 'var(--primary)', fontSize: 'var(--text-xs)', fontWeight: 600 }}>Finished ✓</span>
                    ) : progressByBook[book.id] && ((progressByBook[book.id].readThrough || 0) > 0 || progressByBook[book.id].chapterNumber > 1) ? (
                      <span style={{ display: 'inline-block', marginTop: 6, padding: '2px 8px', borderRadius: 999, background: 'var(--primary-50)', color: 'var(--primary)', fontSize: 'var(--text-xs)', fontWeight: 600 }}>Continue · Ch {progressByBook[book.id].chapterNumber} of {book.chapters?.length || 0}</span>
                    ) : null}
                    <p className={styles.bookDesc}>{book.description}</p>
                    <div className={styles.meta}>
                      <span className={styles.price}>
                        {book.purchased ? 'Purchased' : book.isFree ? 'Free' : book.isSerial ? `₦${book.chapterPrice || 100}/chapter` : `₦${book.price}`}
                      </span>
                      <span className={styles.chapters}>
                        {(book.chapters || []).length} chapters
                        {!book.isFree && book.freeChapterCount ? ` · ${book.freeChapterCount} free` : ''}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : books.length > 0 ? (
            <div className={styles.empty}>
              <p>No books match your filters.</p>
              <button className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setGenre('all'); setFreeOnly(false); setSelectedTag('all') }}>
                Clear filters
              </button>
            </div>
          ) : (
            <div className={styles.empty}>
              <p>No books available yet.</p>
              <p>Be the first to add books!</p>
            </div>
          )}
        </div>
      </main>
    </>
  )
}
