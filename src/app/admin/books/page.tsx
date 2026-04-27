'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AdminNavbar } from '@/components/AdminNavbar'
import styles from './page.module.css'

interface Book {
  id: string
  title: string
  author: string
  description: string
  price: number
  isPublished: boolean
  isFree: boolean
  chapters: { id: string }[]
}

export default function AdminBooksPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login')
      return
    }

    if (status === 'authenticated' && (session.user as any)?.role !== 'ADMIN') {
      router.push('/')
      return
    }

    if (status === 'authenticated') {
      fetch('/api/books')
        .then((res) => res.json())
        .then((data) => setBooks(data))
        .finally(() => setLoading(false))
    }
  }, [status, session, router])

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this book?')) return

    const res = await fetch(`/api/books/${id}`, { method: 'DELETE' })
    if (res.ok) {
      setBooks(books.filter((b) => b.id !== id))
    }
  }

  const handleTogglePublish = async (id: string, current: boolean) => {
    const res = await fetch(`/api/books/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPublished: !current }),
    })
    if (res.ok) {
      setBooks(
        books.map((b) =>
          b.id === id ? { ...b, isPublished: !current } : b
        )
      )
    }
  }

  if (status === 'loading' || loading) {
    return (
      <div className={styles.loading}>Loading...</div>
    )
  }

  return (
    <>
      <AdminNavbar />
      <main className={styles.main}>
        <div className={styles.container}>
          <div className={styles.header}>
            <h1 className={styles.title}>Manage Books</h1>
            <Link href="/admin/books/new" className="btn btn-primary">
              Add New Book
            </Link>
          </div>

          {books.length > 0 ? (
            <div className={styles.list}>
              {books.map((book) => (
                <div key={book.id} className={styles.item}>
                  <div className={styles.info}>
                    <span className={styles.bookTitle}>{book.title}</span>
                    <span className={styles.bookAuthor}>by {book.author}</span>
                    <span className={styles.bookMeta}>
                      {(book.chapters || []).length} chapters • ₦{book.price}
                    </span>
                  </div>
                  <div className={styles.actions}>
                    <Link
                      href={`/admin/books/${book.id}/edit`}
                      className="btn btn-ghost btn-sm"
                    >
                      Edit
                    </Link>
                    <button
                      onClick={() => handleTogglePublish(book.id, book.isPublished)}
                      className={`btn btn-sm ${
                        book.isPublished ? 'btn-outline' : 'btn-primary'
                      }`}
                    >
                      {book.isPublished ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      onClick={() => handleDelete(book.id)}
                      className="btn btn-sm btn-outline"
                      style={{ color: 'var(--error)', borderColor: 'var(--error)' }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className={styles.empty}>
              <p>No books yet. Create your first book!</p>
            </div>
          )}
        </div>
      </main>
    </>
  )
}