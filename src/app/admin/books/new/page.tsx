'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AdminNavbar } from '@/components/AdminNavbar'
import styles from './page.module.css'

export default function NewBookPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [formData, setFormData] = useState({
    title: '',
    author: '',
    description: '',
    price: '100',
    coverImage: '',
    genre: '',
    freeChapterCount: '0',
    isFree: false,
    tags: '',
    isSerial: false,
    chapterPrice: '100',
    serialCap: '800',
  })

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login')
      return
    }

    if (status === 'authenticated' && (session.user as any)?.role !== 'ADMIN') {
      router.push('/')
    }
  }, [status, session, router])

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target
    const checked = (e.target as HTMLInputElement).checked
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value,
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          price: parseFloat(formData.price),
          freeChapterCount: parseInt(formData.freeChapterCount || '0', 10) || 0,
          genre: formData.genre.trim() || null,
          tags: formData.tags.split(',').map((t) => t.trim()).filter(Boolean),
          chapterPrice: parseFloat(formData.chapterPrice) || 0,
          serialCap: parseInt(formData.serialCap || '800', 10) || 0,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to create book')
      }

      router.push(`/admin/books/${data.id}/edit`)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (status === 'loading') {
    return (
      <div className={styles.loading}>Loading...</div>
    )
  }

  return (
    <>
      <AdminNavbar />
      <main className={styles.main}>
        <div className={styles.container}>
          <Link href="/admin/books" className={styles.back}>
            ← Back to Books
          </Link>
          <h1 className={styles.title}>Add New Book</h1>

          <form onSubmit={handleSubmit} className={styles.form}>
            {error && <div className={styles.error}>{error}</div>}

            <div className={styles.field}>
              <label className="label">Title</label>
              <input
                type="text"
                name="title"
                className="input"
                value={formData.title}
                onChange={handleChange}
                required
              />
            </div>

            <div className={styles.field}>
              <label className="label">Author</label>
              <input
                type="text"
                name="author"
                className="input"
                value={formData.author}
                onChange={handleChange}
                required
              />
            </div>

            <div className={styles.field}>
              <label className="label">Description</label>
              <textarea
                name="description"
                className="input"
                rows={4}
                value={formData.description}
                onChange={handleChange}
                required
              />
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label className="label">Price (₦)</label>
                <input
                  type="number"
                  name="price"
                  className="input"
                  value={formData.price}
                  onChange={handleChange}
                  min="0"
                  required
                />
              </div>

              <div className={styles.field}>
                <label className="label">Cover Image URL</label>
                <input
                  type="url"
                  name="coverImage"
                  className="input"
                  value={formData.coverImage}
                  onChange={handleChange}
                  placeholder="https://..."
                />
              </div>
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label className="label">Genre</label>
                <input
                  type="text"
                  name="genre"
                  className="input"
                  value={formData.genre}
                  onChange={handleChange}
                  placeholder="e.g. Contemporary, Historical, Billionaire"
                />
              </div>

              <div className={styles.field}>
                <label className="label">Free Preview Chapters</label>
                <input
                  type="number"
                  name="freeChapterCount"
                  className="input"
                  value={formData.freeChapterCount}
                  onChange={handleChange}
                  min="0"
                  step="1"
                />
                <small>Number of opening chapters anyone can read free (0 = none).</small>
              </div>
            </div>

            <div className={styles.field}>
              <label className="label">Tags (comma-separated)</label>
              <input
                type="text"
                name="tags"
                className="input"
                value={formData.tags}
                onChange={handleChange}
                placeholder="e.g. Lagos, New Release, Billionaire Romance"
              />
              <small>Used for trope chips and shelves like Nigerian Voices.</small>
            </div>

            <div className={styles.checkbox}>
              <input
                type="checkbox"
                name="isFree"
                id="isFree"
                checked={formData.isFree}
                onChange={handleChange}
              />
              <label htmlFor="isFree">Free book (entire book free)</label>
            </div>

            <div className={styles.checkbox}>
              <input
                type="checkbox"
                name="isSerial"
                id="isSerial"
                checked={formData.isSerial}
                onChange={handleChange}
              />
              <label htmlFor="isSerial">Serialised story (sold per chapter)</label>
            </div>

            <div className={styles.row}>
              <div className={styles.field}>
                <label className="label">Price per Chapter (₦)</label>
                <input
                  type="number"
                  name="chapterPrice"
                  className="input"
                  value={formData.chapterPrice}
                  onChange={handleChange}
                  min="0"
                />
              </div>

              <div className={styles.field}>
                <label className="label">Serial Cap (₦, 0 = no cap)</label>
                <input
                  type="number"
                  name="serialCap"
                  className="input"
                  value={formData.serialCap}
                  onChange={handleChange}
                  min="0"
                  step="1"
                />
                <small>Max total a reader pays buying this serial chapter by chapter.</small>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={loading}
            >
              {loading ? 'Creating...' : 'Create Book'}
            </button>
          </form>
        </div>
      </main>
    </>
  )
}