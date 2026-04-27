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
  content: string
}

interface Book {
  id: string
  title: string
  author: string
  chapters: Chapter[]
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

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login')
      return
    }

    if (status === 'authenticated') {
      fetch(`/api/books/${bookId}`)
        .then((res) => res.json())
        .then((data) => setBook({...data, chapters: data.chapters || []}))
        .finally(() => setLoading(false))
    }
  }, [bookId, status, router])

  useEffect(() => {
    if (book && book.chapters.length > 0) {
      const chapterNum = chapterParam 
        ? parseInt(chapterParam) 
        : 1
      const foundChapter = book.chapters.find(c => c.number === chapterNum)
      if (foundChapter) {
        setChapter(foundChapter)
      } else if (book.chapters.length > 0) {
        setChapter(book.chapters[0])
      }
    }
  }, [book, chapterParam])

  const handlePrevChapter = () => {
    if (!chapter || !book) return
    const currentIndex = book.chapters.findIndex(c => c.id === chapter.id)
    if (currentIndex > 0) {
      const prevChapter = book.chapters[currentIndex - 1]
      setChapter(prevChapter)
      router.push(`/read/${bookId}?chapter=${prevChapter.number}`)
    }
  }

  const handleNextChapter = () => {
    if (!chapter || !book) return
    const currentIndex = book.chapters.findIndex(c => c.id === chapter.id)
    if (currentIndex < book.chapters.length - 1) {
      const nextChapter = book.chapters[currentIndex + 1]
      setChapter(nextChapter)
      router.push(`/read/${bookId}?chapter=${nextChapter.number}`)
    }
  }

  const toggleDarkMode = () => {
    setDarkMode(!darkMode)
  }

  if (loading || status === 'loading') {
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

  const currentIndex = book.chapters.findIndex(c => c.id === chapter.id)
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex < book.chapters.length - 1

  return (
    <div className={`${styles.reader} ${darkMode ? styles.dark : ''}`}>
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
            onClick={toggleDarkMode}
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
            </option>
          ))}
        </select>
      </header>

      <article className={styles.content} style={{ fontSize }}>
        <h1 className={styles.chapterTitle}>{chapter.title}</h1>
        <div className={styles.text}>
          {chapter.content.split('\n').map((paragraph, i) => (
            paragraph.trim() && (
              <p key={i}>{paragraph}</p>
            )
          ))}
        </div>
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