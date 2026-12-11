'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useSearchParams, useParams } from 'next/navigation'
import Link from 'next/link'
import styles from './page.module.css'

interface Chapter {
  id: string
  number: number
  title: string
  content: string | null
  locked?: boolean
}

interface Book {
  id: string
  title: string
  author: string
  price: number
  isFree: boolean
  freeChapterCount?: number
  hasPurchased?: boolean
  chapters: Chapter[]
}

const PREFS_KEY = 'reader-prefs'
const PROGRESS_KEY = 'reading-progress'

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/** Markdown-lite: escape everything first, then apply **bold** and *italic*. */
function renderInline(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|\W)\*([^*\n]+)\*/g, '$1<em>$2</em>')
}

export default function ReadPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const bookId = params.bookId as string
  const chapterParam = searchParams.get('chapter')
  const { data: session, status } = useSession()
  const router = useRouter()

  const [book, setBook] = useState<Book | null>(null)
  const [chapter, setChapter] = useState<Chapter | null>(null)
  const [loading, setLoading] = useState(true)
  const [fontSize, setFontSize] = useState(18)
  const [darkMode, setDarkMode] = useState(false)
  const [scrollPct, setScrollPct] = useState(0)

  // Reading is allowed anonymously for free/preview chapters — the book API
  // returns locked chapters with content: null, which we render as a paywall.
  useEffect(() => {
    fetch(`/api/books/${bookId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data && data.id) setBook({ ...data, chapters: data.chapters || [] })
      })
      .catch(() => setBook(null))
      .finally(() => setLoading(false))
  }, [bookId, session])

  // Restore reading preferences (device-local).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY)
      if (raw) {
        const prefs = JSON.parse(raw)
        if (typeof prefs.fontSize === 'number') setFontSize(prefs.fontSize)
        if (typeof prefs.darkMode === 'boolean') setDarkMode(prefs.darkMode)
      }
    } catch {}
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ fontSize, darkMode }))
    } catch {}
  }, [fontSize, darkMode])

  useEffect(() => {
    if (book && book.chapters.length > 0) {
      const chapterNum = chapterParam ? parseInt(chapterParam) : 1
      const foundChapter = book.chapters.find((c) => c.number === chapterNum)
      setChapter(foundChapter || book.chapters[0])
    }
  }, [book, chapterParam])

  // Save reading progress (device-local) whenever a readable chapter opens.
  useEffect(() => {
    if (!book || !chapter || chapter.content == null) return
    try {
      const raw = localStorage.getItem(PROGRESS_KEY)
      const progress = raw ? JSON.parse(raw) : {}
      progress[bookId] = {
        chapterNumber: chapter.number,
        chapterTitle: chapter.title,
        bookTitle: book.title,
        updatedAt: new Date().toISOString(),
      }
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress))
    } catch {}
  }, [book, chapter, bookId])

  // Scroll progress bar.
  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement
      const total = doc.scrollHeight - doc.clientHeight
      setScrollPct(total > 0 ? Math.min(100, (doc.scrollTop / total) * 100) : 0)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [chapter])

  const handlePrevChapter = () => {
    if (!chapter || !book) return
    const currentIndex = book.chapters.findIndex((c) => c.id === chapter.id)
    if (currentIndex > 0) {
      const prevChapter = book.chapters[currentIndex - 1]
      router.push(`/read/${bookId}?chapter=${prevChapter.number}`)
    }
  }

  const handleNextChapter = () => {
    if (!chapter || !book) return
    const currentIndex = book.chapters.findIndex((c) => c.id === chapter.id)
    if (currentIndex < book.chapters.length - 1) {
      const nextChapter = book.chapters[currentIndex + 1]
      router.push(`/read/${bookId}?chapter=${nextChapter.number}`)
    }
  }

  if (loading) {
    return (
      <div className={`${styles.reader} ${darkMode ? styles.dark : ''}`}>
        <div className={styles.loading}>Loading...</div>
      </div>
    )
  }

  if (!book || !chapter) {
    return (
      <div className={`${styles.reader} ${darkMode ? styles.dark : ''}`}>
        <div className={styles.error}>Unable to load chapter</div>
      </div>
    )
  }

  const currentIndex = book.chapters.findIndex((c) => c.id === chapter.id)
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex < book.chapters.length - 1
  const isLocked = chapter.content == null || chapter.locked === true

  return (
    <div className={`${styles.reader} ${darkMode ? styles.dark : ''}`}>
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          height: 3,
          width: `${scrollPct}%`,
          background: 'var(--primary)',
          zIndex: 60,
          transition: 'width 100ms linear',
        }}
      />
      <header className={styles.header}>
        <Link href={`/books/${bookId}`} className={styles.backLink}>
          ← Back to Book
        </Link>
        <div className={styles.controls}>
          <button
            onClick={() => setFontSize(Math.max(14, fontSize - 2))}
            className={styles.controlBtn}
          >
            A-
          </button>
          <button
            onClick={() => setFontSize(Math.min(28, fontSize + 2))}
            className={styles.controlBtn}
          >
            A+
          </button>
          <button
            onClick={() => setDarkMode(!darkMode)}
            className={styles.controlBtn}
          >
            {darkMode ? '☀' : '☾'}
          </button>
        </div>
        <select
          value={chapter.number}
          onChange={(e) => {
            const num = parseInt(e.target.value)
            router.push(`/read/${bookId}?chapter=${num}`)
          }}
          className={styles.chapterSelect}
        >
          {book.chapters.map((c) => (
            <option key={c.id} value={c.number}>
              {c.title}
              {c.content == null || c.locked ? ' 🔒' : ''}
            </option>
          ))}
        </select>
      </header>

      <article className={styles.content} style={{ fontSize }}>
        <h1 className={styles.chapterTitle}>{chapter.title}</h1>
        {isLocked ? (
          <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>🔒</div>
            <p style={{ marginBottom: '0.75rem' }}>
              This chapter is part of the paid book.
              {!session && status === 'unauthenticated'
                ? ' Sign in and purchase to keep reading.'
                : ' Purchase the book to unlock all chapters.'}
            </p>
            {(book.freeChapterCount ?? 0) > 0 && !book.isFree && (
              <p style={{ marginBottom: '1.5rem', fontSize: '0.95em', opacity: 0.8 }}>
                You&apos;ve read the free preview (first {book.freeChapterCount} chapter
                {(book.freeChapterCount ?? 0) === 1 ? '' : 's'}).
              </p>
            )}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link href={`/books/${bookId}`} className="btn btn-primary btn-lg">
                {book.isFree ? 'Get this book' : `Unlock for ₦${book.price}`}
              </Link>
              {!session && (
                <Link href="/auth" className="btn btn-outline btn-lg">
                  Sign In
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className={styles.text}>
            {(chapter.content as string).split('\n').map((paragraph, i) =>
              paragraph.trim() ? (
                <p key={i} dangerouslySetInnerHTML={{ __html: renderInline(paragraph) }} />
              ) : null
            )}
          </div>
        )}
      </article>

      <footer className={styles.footer}>
        <button
          onClick={handlePrevChapter}
          disabled={!hasPrev}
          className={`btn btn-outline ${!hasPrev ? styles.disabled : ''}`}
        >
          ← Previous
        </button>
        <span className={styles.progress}>
          Chapter {currentIndex + 1} of {book.chapters.length}
        </span>
        <button
          onClick={handleNextChapter}
          disabled={!hasNext}
          className={`btn btn-primary ${!hasNext ? styles.disabled : ''}`}
        >
          Next →
        </button>
      </footer>
    </div>
  )
}
