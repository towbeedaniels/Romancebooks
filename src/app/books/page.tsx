'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useSession } from 'next-auth/react'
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
  chapters: { id: string; number: number; title: string }[]
  purchased?: boolean
}

export default function BooksPage() {
  const { data: session } = useSession()
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchBooks = async () => {
      try {
        const [booksRes, purchasesRes] = await Promise.all([
          fetch('/api/books?published=all'),
          session ? fetch('/api/purchases') : Promise.resolve(null)
        ])

        if (!booksRes.ok) throw new Error('Failed to load books')
        const booksData = await booksRes.json()
        
        let purchasedIds: string[] = []
        if (purchasesRes && purchasesRes.ok) {
          const purchasesData = await purchasesRes.json()
          purchasedIds = (purchasesData || []).map((p: any) => p.book?.id).filter(Boolean)
        }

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

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        <div className={styles.container}>
          <h1 className={styles.title}>Browse Books</h1>
          <p className={styles.subtitle}>
            Discover romantic stories waiting for you
          </p>

          {loading ? (
            <div className={styles.loading}>Loading books...</div>
          ) : error ? (
            <div className={styles.error}>{error}</div>
          ) : books.length > 0 ? (
            <div className={styles.grid}>
              {books.map((book) => (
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
                  </div>
                  <div className={styles.info}>
                    <h3 className={styles.bookTitle}>{book.title}</h3>
                    <p className={styles.bookAuthor}>{book.author}</p>
                    <p className={styles.bookDesc}>{book.description}</p>
                    <div className={styles.meta}>
                      <span className={styles.price}>
                        {book.purchased ? 'Purchased' : book.isFree ? 'Free' : `₦${book.price}`}
                      </span>
                      <span className={styles.chapters}>
                        {(book.chapters || []).length} chapters
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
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