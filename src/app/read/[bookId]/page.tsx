'use client'

import { useState, useEffect, useRef, type CSSProperties } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useSearchParams, useParams } from 'next/navigation'
import Link from 'next/link'
import styles from './page.module.css'
import { GistRoom } from '@/components/GistRoom'
import { ListenBar } from '@/components/ListenBar'
import { lookupGlossaryTerm, type GlossaryEntry } from '@/lib/glossary'
import { generateQuoteCard } from '@/lib/quoteCard'
import {
  findBookByTitle,
  migrateLocalProgressEntry,
  pruneLocalProgressEntry,
  readLocalReadingProgress,
} from '@/lib/readingProgress'

interface Chapter {
  id: string
  number: number
  title: string
  content: string | null
  locked?: boolean
  wordCount?: number
  readMinutes?: number
  requiresLogin?: boolean
}

interface Book {
  id: string
  title: string
  author: string
  price: number
  isFree: boolean
  freeChapterCount?: number
  hasPurchased?: boolean
  isSerial?: boolean
  chapterPrice?: number
  serialCap?: number
  ownedChapterNumbers?: number[]
  paidForSerial?: number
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

/* ------------------------------------------------------------------ */
/* Reader appearance settings                                          */
/* ------------------------------------------------------------------ */

type ThemeId = 'paper' | 'sepia' | 'slate' | 'oled'
type ThemePref = ThemeId | 'auto'
type LineHeightId = 'compact' | 'default' | 'relaxed'
type WidthId = 'narrow' | 'standard' | 'wide'
type AlignId = 'left' | 'justify'

interface ReaderPrefs {
  fontSize: number
  theme: ThemePref
  fontId: string
  lineHeight: LineHeightId
  width: WidthId
  align: AlignId
  brightness: number // 0.7 – 1.05
}

const DEFAULT_PREFS: ReaderPrefs = {
  fontSize: 18,
  theme: 'paper',
  fontId: 'merriweather',
  lineHeight: 'default',
  width: 'standard',
  align: 'left',
  brightness: 1,
}

/** Calm, low-glare presets; chrome (header/footer) sits a shade off the canvas. */
const THEMES: Record<ThemeId, { label: string; bg: string; text: string; accent: string; chrome: string; border: string }> = {
  paper: { label: 'Paper', bg: '#FAF7F2', text: '#232220', accent: '#2E5A44', chrome: '#FFFDF8', border: 'rgba(0,0,0,0.12)' },
  sepia: { label: 'Sepia', bg: '#F3E9D2', text: '#3B2F24', accent: '#9C4A27', chrome: '#EFE0C3', border: 'rgba(59,47,36,0.18)' },
  slate: { label: 'Slate', bg: '#1A1D1E', text: '#DDD9D0', accent: '#6BA388', chrome: '#222627', border: 'rgba(255,255,255,0.14)' },
  oled: { label: 'OLED', bg: '#000000', text: '#C8C3B8', accent: '#D48A5E', chrome: '#111111', border: 'rgba(255,255,255,0.14)' },
}
const THEME_ORDER: ThemeId[] = ['paper', 'sepia', 'slate', 'oled']

/* Serif fonts first — Charis SIL / Gentium Plus / Literata carry Nigerian
   diacritics (stacked tone marks, sub-dots, hooked letters) natively. */
const FONTS: { id: string; label: string; family: string }[] = [
  { id: 'merriweather', label: 'Merriweather', family: "'Merriweather', Georgia, serif" },
  { id: 'charis', label: 'Charis SIL', family: "'Charis SIL', 'Noto Serif', serif" },
  { id: 'gentium', label: 'Gentium Plus', family: "'Gentium Plus', Georgia, serif" },
  { id: 'literata', label: 'Literata', family: "'Literata', Georgia, serif" },
  { id: 'inter', label: 'Inter', family: "'Inter', 'Noto Sans', sans-serif" },
  { id: 'questrial', label: 'Questrial', family: "'Questrial', 'Noto Sans', sans-serif" },
  { id: 'andika', label: 'Andika', family: "'Andika', 'Noto Sans', sans-serif" },
  { id: 'atkinson', label: 'Atkinson', family: "'Atkinson Hyperlegible', 'Noto Sans', sans-serif" },
]

const LINE_HEIGHTS: Record<LineHeightId, { label: string; value: number }> = {
  compact: { label: 'Compact', value: 1.45 },
  default: { label: 'Default', value: 1.65 },
  relaxed: { label: 'Relaxed', value: 1.85 },
}

const WIDTHS: Record<WidthId, { label: string; maxWidth: string; padX: string }> = {
  narrow: { label: 'Narrow · 55ch', maxWidth: '55ch', padX: '12px' },
  standard: { label: 'Standard · 68ch', maxWidth: '68ch', padX: '22px' },
  wide: { label: 'Wide · 80ch', maxWidth: '80ch', padX: '32px' },
}

function clampFontSize(n: number): number {
  return Math.min(26, Math.max(14, Math.round(n)))
}

export default function ReadPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const bookId = params.bookId as string
  const chapterParam = searchParams.get('chapter')
  const { data: session, status, update } = useSession()
  const router = useRouter()

  const [book, setBook] = useState<Book | null>(null)
  const [chapter, setChapter] = useState<Chapter | null>(null)
  const [loading, setLoading] = useState(true)
  // 'notfound' = the catalogue no longer has this id (stale saved link);
  // 'failed' = a transient/network failure worth retrying.
  const [loadError, setLoadError] = useState<'notfound' | 'failed' | null>(null)
  const [retryNonce, setRetryNonce] = useState(0)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [chromeVisible, setChromeVisible] = useState(true)
  const [scrollPct, setScrollPct] = useState(0)

  const [prefs, setPrefs] = useState<ReaderPrefs>(DEFAULT_PREFS)
  const [prefsLoaded, setPrefsLoaded] = useState(false)
  const [systemDark, setSystemDark] = useState(false)
  const [glossaryHit, setGlossaryHit] = useState<GlossaryEntry | null>(null)
  const [quoteSel, setQuoteSel] = useState<{ text: string; x: number; y: number } | null>(null)
  const [quoteText, setQuoteText] = useState('')
  const [quoteImage, setQuoteImage] = useState<string | null>(null)
  const articleRef = useRef<HTMLElement | null>(null)
  const quoteOpenRef = useRef(false)
  const restoredChapterRef = useRef<string | null>(null)
  const [edgeFlash, setEdgeFlash] = useState<'left' | 'right' | null>(null)
  const [showHint, setShowHint] = useState(false)
  const [unlocking, setUnlocking] = useState(false)
  const [unlockError, setUnlockError] = useState('')

  // Reading is allowed anonymously for free/preview chapters — the book API
  // returns locked chapters with content: null, which we render as a paywall.
  useEffect(() => {
    let cancelled = false
    let navigating = false
    setLoading(true)
    ;(async () => {
      const tryOffline = async (): Promise<boolean> => {
        try {
          const { getOfflineBook } = await import('@/lib/offline')
          const off = await getOfflineBook(bookId)
          if (!off || cancelled) return false
          setBook({
            id: off.book.id,
            title: off.book.title,
            author: off.book.author,
            price: 0,
            isFree: true,
            freeChapterCount: off.chapters.length,
            hasPurchased: true,
            chapters: off.chapters.map((c) => ({
              id: c.chapterId,
              number: c.number,
              title: c.title,
              content: c.content,
              locked: false,
              wordCount: c.wordCount,
              readMinutes: c.readMinutes,
            })),
          } as any)
          setLoadError(null)
          return true
        } catch {
          return false
        }
      }

      try {
        const res = await fetch(`/api/books/${bookId}`)
        if (res.status === 404) {
          // Stale id (catalogue reseeded, or a long-saved Continue link):
          // prefer an offline copy, then resolve the saved title to the
          // book's current id so the reader lands in the right chapter.
          if (await tryOffline()) return
          const saved = readLocalReadingProgress()[bookId]
          if (saved?.bookTitle) {
            try {
              const listRes = await fetch('/api/books?published=true&limit=100')
              if (listRes.ok) {
                const books = await listRes.json()
                const replacement = Array.isArray(books)
                  ? findBookByTitle(books, saved.bookTitle)
                  : undefined
                if (replacement && replacement.id !== bookId && !cancelled) {
                  migrateLocalProgressEntry(bookId, replacement.id)
                  const targetChapter = chapterParam || saved.chapterNumber || 1
                  navigating = true
                  router.replace(`/read/${replacement.id}?chapter=${targetChapter}`)
                  return
                }
              }
            } catch {}
          }
          // The book is genuinely gone — prune the saved entry so Home and
          // Dashboard stop linking here, then show the not-found state.
          pruneLocalProgressEntry(bookId)
          if (!cancelled) setLoadError('notfound')
          return
        }
        if (!res.ok) throw new Error('bad')
        const data = await res.json()
        if (!cancelled && data && data.id) {
          setBook({ ...data, chapters: data.chapters || [] })
          setLoadError(null)
        } else if (!cancelled) {
          setLoadError('failed')
        }
      } catch {
        if (!(await tryOffline()) && !cancelled) setLoadError('failed')
      } finally {
        if (!cancelled && !navigating) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
    // chapterParam is read only to preserve the place on a stale-id redirect;
    // chapter changes are handled by the effect below, not a refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, retryNonce, session])

  // Restore reading preferences (device-local), migrating the legacy
  // {fontSize, darkMode} shape to the theme preset model.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY)
      if (raw) {
        const saved = JSON.parse(raw)
        const next: ReaderPrefs = { ...DEFAULT_PREFS }
        if (typeof saved.fontSize === 'number') next.fontSize = clampFontSize(saved.fontSize)
        if (saved.theme === 'auto' || THEME_ORDER.includes(saved.theme)) next.theme = saved.theme
        else if (typeof saved.darkMode === 'boolean') next.theme = saved.darkMode ? 'slate' : 'paper'
        if (typeof saved.fontId === 'string' && FONTS.some((f) => f.id === saved.fontId)) next.fontId = saved.fontId
        if (saved.lineHeight in LINE_HEIGHTS) next.lineHeight = saved.lineHeight
        if (saved.width in WIDTHS) next.width = saved.width
        if (saved.align === 'left' || saved.align === 'justify') next.align = saved.align
        if (typeof saved.brightness === 'number') {
          next.brightness = Math.min(1.05, Math.max(0.7, saved.brightness))
        }
        setPrefs(next)
      }
    } catch {}
    setPrefsLoaded(true)
  }, [])

  useEffect(() => {
    if (!prefsLoaded) return
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
    } catch {}
  }, [prefs, prefsLoaded])

  // "Auto" theme follows the device dark-mode setting.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    setSystemDark(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const resolvedTheme: ThemeId =
    prefs.theme === 'auto' ? (systemDark ? 'slate' : 'paper') : prefs.theme
  const theme = THEMES[resolvedTheme]
  const width = WIDTHS[prefs.width]
  const font = FONTS.find((f) => f.id === prefs.fontId) || FONTS[0]

  const readerStyle = {
    '--reader-bg': theme.bg,
    '--reader-text': theme.text,
    '--reader-accent': theme.accent,
    '--reader-chrome': theme.chrome,
    '--reader-border': theme.border,
    '--reader-maxw': width.maxWidth,
    '--reader-padx': width.padX,
    '--reader-lh': LINE_HEIGHTS[prefs.lineHeight].value,
    '--reader-align': prefs.align,
    '--reader-font': font.family,
  } as CSSProperties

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
        chapterTitle: chapter.title.normalize('NFC'),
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

  useEffect(() => {
    setGlossaryHit(null)
    setQuoteSel(null)
    setQuoteImage(null)
    setQuoteText('')
    setUnlockError('')
    quoteOpenRef.current = false
  }, [chapter?.id])

  useEffect(() => {
    const onSelectionChange = () => {
      if (quoteOpenRef.current) return
      const sel = window.getSelection()
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setQuoteSel(null)
        return
      }
      const range = sel.getRangeAt(0)
      const text = sel.toString().trim()
      const article = articleRef.current
      if (!article || text.length < 20 || text.length > 600 || !article.contains(range.commonAncestorContainer)) {
        setQuoteSel(null)
        return
      }
      const rect = range.getBoundingClientRect()
      setQuoteSel({
        text,
        x: Math.min(Math.max(76, rect.left + rect.width / 2), window.innerWidth - 76),
        y: Math.max(74, rect.top - 8),
      })
    }
    document.addEventListener('selectionchange', onSelectionChange)
    return () => document.removeEventListener('selectionchange', onSelectionChange)
  }, [])

  useEffect(() => {
    try {
      if (!localStorage.getItem('geestory-hint-seen')) setShowHint(true)
    } catch {}
  }, [])

  // Sync reading progress to the server (cross-device, gist gating)
  useEffect(() => {
    if (!(session?.user as any)?.id || !chapter?.content) return
    const timer = setTimeout(() => {
      let anchor = 0
      const paras = articleRef.current?.querySelectorAll('p')
      if (paras) {
        for (let i = 0; i < paras.length; i++) {
          const el = paras[i] as HTMLElement
          if (el.offsetTop + el.offsetHeight > window.scrollY + 150) {
            anchor = i
            break
          }
        }
      }
      fetch('/api/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId,
          chapterNumber: chapter.number,
          anchor,
          percent: scrollPct,
          readThrough: scrollPct >= 90 ? chapter.number : 0,
        }),
      }).catch(() => {})
    }, 800)
    return () => clearTimeout(timer)
  }, [session, chapter?.id, scrollPct])

  // Restore the saved paragraph position once per chapter load.
  useEffect(() => {
    if (!(session?.user as any)?.id || !chapter?.content || !chapter.id) return
    if (restoredChapterRef.current === chapter.id) return
    restoredChapterRef.current = chapter.id
    let cancelled = false
    fetch('/api/progress')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d?.progress) return
        const row = d.progress.find((r: any) => r.bookId === bookId)
        if (!row || row.chapterNumber !== chapter.number || !(row.anchor > 0)) return
        const timer = setTimeout(() => {
          const paras = articleRef.current?.querySelectorAll('p')
          const el = paras?.[row.anchor] as HTMLElement | undefined
          if (el) window.scrollTo({ top: Math.max(0, el.offsetTop - 90), behavior: 'auto' })
        }, 350)
        return () => clearTimeout(timer)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [session, chapter?.id, chapter?.content, chapter?.number, bookId])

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

  // Buy from the paywall without leaving the reader: deduct from the
  // wallet server-side (serials unlock the next locked chapter; other
  // books are bought whole), then reload the book so the paid-for
  // chapter renders here, at the top, ready to read.
  const handleUnlockChapter = async () => {
    if (!book || !chapter || unlocking) return
    setUnlocking(true)
    setUnlockError('')
    const targetNumber = chapter.number
    try {
      const isSerial = !!book.isSerial
      const res = await fetch(isSerial ? '/api/chapter-purchases' : '/api/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isSerial ? { bookId, mode: 'next' } : { bookId }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (data.error === 'Insufficient balance') {
          throw new Error(
            typeof data.required === 'number'
              ? `Insufficient GeeWallet balance — this unlock costs ₦${data.required}. Top up your GeeWallet and try again.`
              : 'Insufficient GeeWallet balance — top up your GeeWallet and try again.'
          )
        }
        throw new Error(data.error || 'Unlock failed. Please try again.')
      }

      await update().catch(() => {})
      const bookRes = await fetch(`/api/books/${bookId}`)
      if (!bookRes.ok) throw new Error('Unlocked — reopen the chapter to start reading.')
      const fresh = await bookRes.json()
      setBook({ ...fresh, chapters: fresh.chapters || [] })

      const unlockedNums: number[] = Array.isArray(data.unlocked) ? data.unlocked : []
      const target = (fresh.chapters || []).find((c: Chapter) => c.number === targetNumber)
      const targetStillLocked = !target || target.content == null || target.locked === true
      if (targetStillLocked && unlockedNums.length > 0) {
        // Jumped ahead of the next locked chapter: sequential unlock
        // paid for an earlier one — open the chapter that was paid for.
        router.push(`/read/${bookId}?chapter=${unlockedNums[0]}`)
      } else {
        window.scrollTo({ top: 0 })
      }
    } catch (err: any) {
      setUnlockError(err.message || 'Unlock failed. Please try again.')
    } finally {
      setUnlocking(false)
    }
  }

  if (loading) {
    return (
      <div className={styles.reader} style={readerStyle} data-no-tabbar>
        <div className={styles.loading}>Loading...</div>
      </div>
    )
  }

  if (!book || !chapter) {
    const noChapters = !!book && book.chapters.length === 0
    return (
      <div className={styles.reader} style={readerStyle} data-no-tabbar>
        <div className={styles.error}>
          <h1 className={styles.errorTitle}>Unable to load chapter</h1>
          <p className={styles.errorText}>
            {noChapters
              ? 'This book has no chapters yet. Please check back soon.'
              : loadError === 'notfound'
                ? 'This book may have been moved or removed from the shelf. Browse the collection to find it again.'
                : 'We couldn’t load this chapter. Check your connection and try again.'}
          </p>
          <div className={styles.errorActions}>
            {loadError === 'failed' && !book && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setLoadError(null)
                  setLoading(true)
                  setRetryNonce((n) => n + 1)
                }}
              >
                Try again
              </button>
            )}
            {book && (
              <Link href={`/books/${bookId}`} className="btn btn-outline">
                Back to book
              </Link>
            )}
            <Link href="/books" className="btn btn-outline">
              Browse books
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const currentIndex = book.chapters.findIndex((c) => c.id === chapter.id)
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex < book.chapters.length - 1
  const isLocked = chapter.content == null || chapter.locked === true
  // What the next serial unlock actually charges: the chapter price,
  // trimmed by whatever is left under the serial cap (0 once capped out).
  const serialRemainingCap =
    book.serialCap && book.serialCap > 0
      ? Math.max(book.serialCap - (book.paidForSerial || 0), 0)
      : Number.POSITIVE_INFINITY
  const serialUnlockPrice = Math.min(book.chapterPrice || 100, serialRemainingCap)

  return (
    <div className={styles.reader} style={readerStyle} data-no-tabbar>
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          height: 3,
          width: `${scrollPct}%`,
          background: 'var(--reader-accent, var(--primary))',
          zIndex: 60,
          transition: 'width 100ms linear',
        }}
      />
      {chromeVisible && (
        <header className={styles.header}>
        <Link href={`/books/${bookId}`} className={styles.backLink}>
          ← Back to Book
        </Link>
        <select
          value={chapter.number}
          onChange={(e) => {
            const num = parseInt(e.target.value)
            router.push(`/read/${bookId}?chapter=${num}`)
          }}
          className={styles.chapterSelect}
          aria-label="Select chapter"
        >
          {book.chapters.map((c) => (
            <option key={c.id} value={c.number}>
              {c.title.normalize('NFC')}
              {c.content == null || c.locked ? ' 🔒' : ''}
            </option>
          ))}
        </select>
        {!isLocked && chapter.content && (
          <ListenBar
            key={chapter.id}
            text={(chapter.content as string).replace(/\*\*/g, '').replace(/\*/g, '')}
          />
        )}
        <button
          onClick={() => setSettingsOpen((open) => !open)}
          className={styles.settingsBtn}
          aria-expanded={settingsOpen}
          aria-controls="reader-settings"
          aria-label="Reading settings"
        >
          Aa
        </button>
        </header>
      )}

      {chromeVisible && settingsOpen && (
        <div id="reader-settings" className={styles.panel}>
          <div className={styles.panelSection}>
            <span className={styles.sectionLabel}>Theme</span>
            <div className={styles.swatchRow} role="radiogroup" aria-label="Reader theme">
              {THEME_ORDER.map((id) => {
                const t = THEMES[id]
                const active = prefs.theme === id
                return (
                  <button
                    key={id}
                    role="radio"
                    aria-checked={active}
                    aria-label={`${t.label} theme`}
                    onClick={() => setPrefs((p) => ({ ...p, theme: id }))}
                    className={`${styles.swatch} ${active ? styles.swatchActive : ''}`}
                    style={{ background: t.bg, color: t.text, borderColor: t.border }}
                  >
                    <span className={styles.swatchAa}>Aa</span>
                    <span className={styles.swatchName}>{t.label}</span>
                  </button>
                )
              })}
            </div>
            <div className={styles.autoRow}>
              <button
                role="switch"
                aria-checked={prefs.theme === 'auto'}
                onClick={() =>
                  setPrefs((p) => ({ ...p, theme: p.theme === 'auto' ? resolvedTheme : 'auto' }))
                }
                className={`${styles.pill} ${prefs.theme === 'auto' ? styles.pillActive : ''}`}
              >
                Auto · match device
              </button>
              <span className={styles.soonNote}>
                {prefs.theme === 'auto'
                  ? `Currently ${THEMES[resolvedTheme].label}`
                  : 'Follows your system light/dark setting'}
              </span>
            </div>
          </div>

          <div className={styles.panelSection}>
            <span className={styles.sectionLabel}>Brightness</span>
            <div className={styles.brightnessRow}>
              <span aria-hidden="true">☀</span>
              <input
                type="range"
                min={70}
                max={105}
                step={1}
                value={Math.round(prefs.brightness * 100)}
                onChange={(e) =>
                  setPrefs((p) => ({ ...p, brightness: Number(e.target.value) / 100 }))
                }
                aria-label="Reading brightness"
              />
              <span className={styles.stepValue}>{Math.round(prefs.brightness * 100)}%</span>
            </div>
          </div>

          <div className={styles.panelSection}>
            <span className={styles.sectionLabel}>Font</span>
            <div className={styles.chipRow} role="group" aria-label="Font family">
              {FONTS.map((f) => (
                <button
                  key={f.id}
                  aria-pressed={prefs.fontId === f.id}
                  onClick={() => setPrefs((p) => ({ ...p, fontId: f.id }))}
                  className={`${styles.fontChip} ${prefs.fontId === f.id ? styles.fontChipActive : ''}`}
                  style={{ fontFamily: f.family }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.panelSection}>
            <span className={styles.sectionLabel}>Size &amp; spacing</span>
            <div className={styles.stepperRow}>
              <button
                onClick={() => setPrefs((p) => ({ ...p, fontSize: clampFontSize(p.fontSize - 1) }))}
                className={styles.stepBtn}
                aria-label="Decrease font size"
              >
                A-
              </button>
              <span className={styles.stepValue}>{prefs.fontSize}px</span>
              <button
                onClick={() => setPrefs((p) => ({ ...p, fontSize: clampFontSize(p.fontSize + 1) }))}
                className={styles.stepBtn}
                aria-label="Increase font size"
              >
                A+
              </button>
            </div>
            <div className={styles.pillRow} role="group" aria-label="Line height">
              {(Object.keys(LINE_HEIGHTS) as LineHeightId[]).map((id) => (
                <button
                  key={id}
                  aria-pressed={prefs.lineHeight === id}
                  onClick={() => setPrefs((p) => ({ ...p, lineHeight: id }))}
                  className={`${styles.pill} ${prefs.lineHeight === id ? styles.pillActive : ''}`}
                >
                  {LINE_HEIGHTS[id].label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.panelSection}>
            <span className={styles.sectionLabel}>Page width &amp; alignment</span>
            <div className={styles.pillRow} role="group" aria-label="Page width">
              {(Object.keys(WIDTHS) as WidthId[]).map((id) => (
                <button
                  key={id}
                  aria-pressed={prefs.width === id}
                  onClick={() => setPrefs((p) => ({ ...p, width: id }))}
                  className={`${styles.pill} ${prefs.width === id ? styles.pillActive : ''}`}
                >
                  {WIDTHS[id].label}
                </button>
              ))}
            </div>
            <div className={styles.pillRow} role="group" aria-label="Text alignment">
              <button
                aria-pressed={prefs.align === 'left'}
                onClick={() => setPrefs((p) => ({ ...p, align: 'left' }))}
                className={`${styles.pill} ${prefs.align === 'left' ? styles.pillActive : ''}`}
              >
                Left
              </button>
              <button
                aria-pressed={prefs.align === 'justify'}
                onClick={() => setPrefs((p) => ({ ...p, align: 'justify' }))}
                className={`${styles.pill} ${prefs.align === 'justify' ? styles.pillActive : ''}`}
              >
                Justified
              </button>
            </div>
          </div>

          <div className={styles.panelSection}>
            <span className={styles.sectionLabel}>Reading mode</span>
            <div className={styles.pillRow} role="group" aria-label="Reading mode">
              <button aria-pressed="true" className={`${styles.pill} ${styles.pillActive}`}>
                Scroll
              </button>
              <button disabled title="Paged mode is coming soon" className={styles.pill}>
                Paged
              </button>
              <span className={styles.soonNote}>Paged mode coming soon</span>
            </div>
          </div>
        </div>
      )}

      <article
        ref={articleRef}
        className={styles.content}
        style={{ fontSize: prefs.fontSize, filter: `brightness(${prefs.brightness})` }}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('a, button, select, input')) return
          try {
            const range = (document as any).caretRangeFromPoint?.(e.clientX, e.clientY)
            const node = range?.startContainer
            if (node?.nodeType === 3) {
              const txt = node.textContent || ''
              const offset = range.startOffset as number
              const isWord = (c: string) => /[\p{L}\p{M}'-]/u.test(c)
              let start = offset
              let end = offset
              while (start > 0 && isWord(txt[start - 1])) start--
              while (end < txt.length && isWord(txt[end])) end++
              const hit = lookupGlossaryTerm(txt.slice(start, end))
              if (hit) {
                setGlossaryHit(hit)
                setChromeVisible(true)
                return
              }
            }
          } catch {}
          if (!chromeVisible) {
            const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
            const x = e.clientX - rect.left
            if (x < rect.width * 0.3) {
              setEdgeFlash('left')
              setTimeout(() => setEdgeFlash(null), 180)
              handlePrevChapter()
              return
            }
            if (x > rect.width * 0.7) {
              setEdgeFlash('right')
              setTimeout(() => setEdgeFlash(null), 180)
              handleNextChapter()
              return
            }
          }
          setChromeVisible((v) => !v)
        }}
      >
        <h1 className={styles.chapterTitle}>{chapter.title.normalize('NFC')}</h1>
        {!isLocked && (
          <div className={styles.readerMeta}>
            <span>
              ~
              {chapter.readMinutes ??
                Math.max(1, Math.round(((chapter.content || '').trim().split(/\s+/).filter(Boolean).length) / 200))}{' '}
              min read
            </span>
            <span>~{Math.max(1, Math.round(new TextEncoder().encode(chapter.content || '').length / 1024))} KB chapter</span>
          </div>
        )}
        {isLocked ? (
          <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>🔒</div>
            <p style={{ marginBottom: '0.75rem' }}>
              This chapter is part of the paid book.
              {!session && status === 'unauthenticated'
                ? ' You must log in to start reading — it takes a minute, and your progress will be saved automatically.'
                : book.isSerial && !!session
                  ? serialUnlockPrice === 0
                    ? ' Tap continue to unlock it and keep reading.'
                    : ` Unlock it for ₦${serialUnlockPrice} from your GeeWallet to keep reading.`
                  : ' Purchase the book to unlock all chapters.'}
            </p>
            {!!session && (book.freeChapterCount ?? 0) > 0 && !book.isFree && (
              <p style={{ marginBottom: '1.5rem', fontSize: '0.95em', opacity: 0.8 }}>
                You&apos;ve read the free preview (first {book.freeChapterCount} chapter
                {(book.freeChapterCount ?? 0) === 1 ? '' : 's'}).
              </p>
            )}
            {unlockError && (
              <p role="alert" style={{ marginBottom: '1rem', fontWeight: 600 }}>
                {unlockError}
              </p>
            )}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              {session ? (
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={handleUnlockChapter}
                  disabled={unlocking}
                >
                  {unlocking
                    ? 'Unlocking…'
                    : book.isSerial
                      ? serialUnlockPrice === 0
                        ? 'Continue reading →'
                        : `Unlock next chapter · ₦${serialUnlockPrice}`
                      : `Unlock all chapters · ₦${book.price}`}
                </button>
              ) : (
                <Link href={`/auth?callbackUrl=${encodeURIComponent(`/read/${bookId}?chapter=${chapter.number}`)}`} className="btn btn-primary btn-lg">
                  Sign in to read
                </Link>
              )}
              {unlockError.includes('Insufficient GeeWallet balance') && (
                <Link href="/dashboard" className="btn btn-outline btn-lg">
                  Load GeeWallet
                </Link>
              )}
              <Link href={`/books/${bookId}`} className="btn btn-outline btn-lg">
                Back to book
              </Link>
            </div>
          </div>
        ) : (
          <div className={styles.text}>
            {(chapter.content as string)
              .normalize('NFC')
              .split('\n')
              .map((paragraph, i) =>
                paragraph.trim() ? (
                  <p key={i} dangerouslySetInnerHTML={{ __html: renderInline(paragraph) }} />
                ) : null
              )}
          </div>
        )}
      </article>

      {!isLocked && (
        <GistRoom
          bookId={bookId}
          chapterId={chapter.id}
          userId={(session?.user as any)?.id ?? null}
          userName={session?.user?.name ?? null}
        />
      )}

      {glossaryHit && (
        <div className={styles.glossaryCard} role="dialog" aria-label={`Definition for ${glossaryHit.term}`}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span className={styles.glossaryTerm}>{glossaryHit.term}</span>
            <span className={styles.glossaryPron}>{glossaryHit.pronunciation}</span>
          </div>
          <p className={styles.glossaryMeaning}>{glossaryHit.meaning}</p>
          <div className={styles.glossaryMeta}>
            <span>{glossaryHit.language}</span>
            <button type="button" className={styles.glossaryClose} onClick={() => setGlossaryHit(null)}>Close</button>
          </div>
        </div>
      )}

      {quoteSel && !quoteImage && (
        <button
          type="button"
          className={styles.quotePill}
          style={{ left: quoteSel.x, top: quoteSel.y, transform: 'translate(-50%,-100%)' }}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const url = generateQuoteCard({ quote: quoteSel.text, title: book.title, author: book.author || 'Geestory', theme })
            setQuoteText(quoteSel.text)
            setQuoteImage(url)
            quoteOpenRef.current = true
            setQuoteSel(null)
          }}
        >
          ✨ Share quote
        </button>
      )}

      {quoteImage && (
        <div className={styles.quotePanel}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={quoteImage} alt="Quote card preview" />
          <div className={styles.quoteActions}>
            <a className={styles.quoteActionBtn} href={quoteImage} download="geestory-quote.png">Download</a>
            <a className={styles.quoteActionBtn} href={'https://wa.me/?text=' + encodeURIComponent(`“${quoteText}” — ${book.title} · via Geestory`)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            <a className={styles.quoteActionBtn} href={'https://twitter.com/intent/tweet?text=' + encodeURIComponent(`“${quoteText}” — ${book.title} · via Geestory`)} target="_blank" rel="noopener noreferrer">Post to X</a>
            <button type="button" className={`${styles.quoteActionBtn} ${styles.quoteActionPrimary}`} onClick={async () => { try { const blob = await (await fetch(quoteImage)).blob(); const file = new File([blob], 'geestory-quote.png', { type: 'image/png' }); if ((navigator as any).canShare && (navigator as any).canShare({ files: [file] })) { await (navigator as any).share({ files: [file], title: book.title, text: quoteText }) } else { const a = document.createElement('a'); a.href = quoteImage; a.download = 'geestory-quote.png'; a.click() } } catch {} }}>Share</button>
            <button type="button" className={styles.quoteActionBtn} onClick={() => { setQuoteImage(null); setQuoteText(''); quoteOpenRef.current = false }}>Close</button>
          </div>
        </div>
      )}

      {edgeFlash === 'left' && <div className={styles.edgeFlashLeft} aria-hidden="true" />}
      {edgeFlash === 'right' && <div className={styles.edgeFlashRight} aria-hidden="true" />}

      {showHint && chromeVisible && (
        <div className={styles.hintPill}>
          Tap Aa for fonts & themes · tap any word for its meaning
          <button type="button" aria-label="Dismiss hint" onClick={() => { try { localStorage.setItem('geestory-hint-seen', '1') } catch {} setShowHint(false) }}>×</button>
        </div>
      )}

      {!chromeVisible && (
        <button
          className={styles.showChromeHint}
          onClick={() => setChromeVisible(true)}
        >
          Tap for controls
        </button>
      )}

      {chromeVisible && (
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
      )}
    </div>
  )
}
