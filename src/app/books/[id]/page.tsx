'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Navbar } from '@/components/Navbar'
import styles from './page.module.css'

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
  chapters: { id: string; number: number; title: string; content?: string | null; locked?: boolean }[]
  hasPurchased: boolean
  canReadFree: boolean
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

  useEffect(() => {
    setLoading(true)
    fetch(`/api/books/${id}`)
      .then((res) => res.json())
      .then((data) => setBook(data))
      .catch(() => setBook(null))
      .finally(() => setLoading(false))
  }, [id, session])

  const handlePurchase = async () => {
    if (!session) {
      router.push('/login')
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
      
      // Update session to reflect new wallet balance
      await update()
      
      // Update book state to show as purchased
      setBook(prev => prev ? { ...prev, hasPurchased: true } : null)
      
      router.push(`/read/${id}`)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setPurchasing(false)
    }
  }

  const handleReadFree = () => {
    router.push(`/read/${id}`)
  }

  if (loading) {
    return (
      <>
        <Navbar />
        <div className={styles.loading}>Loading...</div>
      </>
    )
  }

  if (!book) {
    return (
      <>
        <Navbar />
        <div className={styles.error}>Book not found</div>
      </>
    )
  }

  const canAccess = book.hasPurchased || book.canReadFree

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        <div className={styles.container}>
          <div className={styles.card}>
            <div className={styles.cover}>
              {book.coverImage ? (
                <Image src={book.coverImage} alt={book.title} fill />
              ) : (
                <span className={styles.coverPlaceholder}>
                  {book.title.charAt(0)}
                </span>
              )}
            </div>

            <div className={styles.info}>
              <h1 className={styles.title}>{book.title}</h1>
              <p className={styles.author}>by {book.author}</p>
              <p className={styles.description}>{book.description}</p>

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

              <div className={styles.details}>
                <div className={styles.detail}>
                  <span className={styles.detailLabel}>Price</span>
                  <span className={styles.detailValue}>
                    {book.isFree ? 'Free' : `₦${book.price}`}
                  </span>
                </div>
                <div className={styles.detail}>
                  <span className={styles.detailLabel}>Chapters</span>
                    <span className={styles.detailValue}>
                     {(book.chapters || []).length}
                   </span>
                </div>
                <div className={styles.detail}>
                  <span className={styles.detailLabel}>Status</span>
                  <span className={styles.detailValue}>
                    {book.hasPurchased ? 'Purchased' : book.isFree ? 'Free' : (book.freeChapterCount ?? 0) > 0 ? 'Free Preview' : 'Not Purchased'}
                  </span>
                </div>
                {book.genre && (
                  <div className={styles.detail}>
                    <span className={styles.detailLabel}>Genre</span>
                    <span className={styles.detailValue}>{book.genre}</span>
                  </div>
                )}
                {!book.isFree && (book.freeChapterCount ?? 0) > 0 && (
                  <div className={styles.detail}>
                    <span className={styles.detailLabel}>Free Preview</span>
                    <span className={styles.detailValue}>
                      First {book.freeChapterCount} chapter{(book.freeChapterCount ?? 0) === 1 ? '' : 's'} free
                    </span>
                  </div>
                )}
              </div>

              {error && <div className={styles.error}>{error}</div>}

              <div className={styles.actions}>
                {canAccess ? (
                  <button
                    onClick={() => router.push(`/read/${id}`)}
                    className="btn btn-primary btn-lg"
                  >
                    {book.hasPurchased || book.isFree
                      ? 'Read Now'
                      : `Read Free Preview (${book.freeChapterCount} chapter${(book.freeChapterCount ?? 0) === 1 ? '' : 's'})`}
                  </button>
                ) : (
                  <button 
                    onClick={handlePurchase}
                    className="btn btn-primary btn-lg"
                    disabled={purchasing}
                  >
                    {purchasing
                      ? 'Processing...'
                      : book.isFree
                        ? 'Get Free'
                        : `Buy for ₦${book.price}`
                    }
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className={styles.chapters}>
            <h2 className={styles.chaptersTitle}>Chapters</h2>
            {(book.chapters || []).length > 0 ? (
              <div className={styles.chapterList}>
                {book.chapters.map((chapter) => {
                  const readable =
                    book.hasPurchased || book.isFree || !chapter.locked
                  return (
                    <div key={chapter.id} className={styles.chapterItem}>
                      <span className={styles.chapterNumber}>
                        {chapter.number}
                      </span>
                      <span className={styles.chapterTitle}>
                        {chapter.title}
                      </span>
                      {readable ? (
                        <Link
                          href={`/read/${id}?chapter=${chapter.number}`}
                          className={styles.chapterLink}
                        >
                          Read →
                        </Link>
                      ) : (
                        <span title="Purchase to unlock" aria-label="Locked">🔒</span>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className={styles.noChapters}>No chapters yet</p>
            )}
          </div>
        </div>
      </main>
    </>
  )
}