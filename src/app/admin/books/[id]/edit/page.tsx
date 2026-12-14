'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { AdminNavbar } from '@/components/AdminNavbar'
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
  description: string
  price: number
  coverImage: string | null
  genre: string | null
  freeChapterCount: number
  isFree: boolean
  isPublished: boolean
  tags?: string[]
  isSerial?: boolean
  chapterPrice?: number
  serialCap?: number
  chapters: Chapter[]
}

export default function EditBookPage() {
  const params = useParams()
  const id = params.id as string
  const { data: session, status } = useSession()
  const router = useRouter()
  
  const [book, setBook] = useState<Book | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  
  const [formData, setFormData] = useState({
    title: '',
    author: '',
    description: '',
    price: '100',
    coverImage: '',
    genre: '',
    freeChapterCount: '0',
    isFree: false,
    isPublished: false,
    tags: '',
    isSerial: false,
    chapterPrice: '100',
    serialCap: '800',
  })
  
  const [newChapter, setNewChapter] = useState({ title: '', content: '' })
  const [bulkChapters, setBulkChapters] = useState('')
  const [addingChapter, setAddingChapter] = useState(false)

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
      fetch(`/api/books/${id}`)
        .then((res) => res.json())
        .then((data) => {
          setBook(data)
          if (data) {
            setFormData({
              title: data.title || '',
              author: data.author || '',
              description: data.description || '',
              price: String(data.price || 100),
              coverImage: data.coverImage || '',
              genre: data.genre || '',
              freeChapterCount: String(data.freeChapterCount || 0),
              isFree: data.isFree || false,
              isPublished: data.isPublished || false,
              tags: (data.tags || []).join(', '),
              isSerial: data.isSerial || false,
              chapterPrice: String(data.chapterPrice ?? 100),
              serialCap: String(data.serialCap ?? 800),
            })
          }
        })
        .finally(() => setLoading(false))
    }
  }, [id, status, session, router])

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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')

    try {
      const res = await fetch(`/api/books/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          price: parseFloat(formData.price),
          freeChapterCount: parseInt(formData.freeChapterCount, 10) || 0,
          genre: formData.genre.trim() || null,
          tags: formData.tags.split(',').map((t) => t.trim()).filter(Boolean),
          chapterPrice: parseFloat(formData.chapterPrice) || 0,
          serialCap: parseInt(formData.serialCap || '800', 10) || 0,
        }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to save')
      }

      setSuccess('Book saved!')
      setTimeout(() => setSuccess(''), 3000)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleAddChapter = async () => {
    if (!newChapter.title || !newChapter.content) return
    setAddingChapter(true)

    try {
      const res = await fetch(`/api/books/${id}/chapters`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newChapter),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to add chapter')
      }

      setBook({
        ...book!,
        chapters: [...book!.chapters, data],
      })
      setNewChapter({ title: '', content: '' })
    } catch (err: any) {
      setError(err.message)
    } finally {
      setAddingChapter(false)
    }
  }

  const handleBulkImport = async () => {
    if (!bulkChapters) return
    setAddingChapter(true)

    try {
      const res = await fetch(`/api/books/${id}/chapters/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chapters: bulkChapters }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to import chapters')
      }

      setBook({
        ...book!,
        chapters: [...book!.chapters, ...data],
      })
      setBulkChapters('')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setAddingChapter(false)
    }
  }

  const handleDeleteChapter = async (chapterId: string) => {
    if (!confirm('Delete this chapter?')) return

    const res = await fetch(`/api/books/${id}/chapters/${chapterId}`, {
      method: 'DELETE',
    })

    if (res.ok) {
      setBook({
        ...book!,
        chapters: book!.chapters.filter((c) => c.id !== chapterId),
      })
    }
  }

  if (status === 'loading' || loading) {
    return (
      <div className={styles.loading}>Loading...</div>
    )
  }

  if (!book) {
    return (
      <div className={styles.error}>Book not found</div>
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

          <form onSubmit={handleSave} className={styles.form}>
            <h1 className={styles.sectionTitle}>Book Details</h1>
            
            {error && <div className={styles.error}>{error}</div>}
            {success && <div className={styles.success}>{success}</div>}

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
                  placeholder="e.g. Romance, Thriller"
                  value={formData.genre}
                  onChange={handleChange}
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
                />
                <p className={styles.hint}>
                  Chapters 1–N are readable by everyone without buying the book.
                </p>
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
              <p className={styles.hint}>
                Used for trope chips and shelves like Nigerian Voices.
              </p>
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
                name="isPublished"
                id="isPublished"
                checked={formData.isPublished}
                onChange={handleChange}
              />
              <label htmlFor="isPublished">Published</label>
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
                <p className={styles.hint}>
                  Max total a reader pays buying this serial chapter by chapter.
                </p>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Book'}
            </button>
          </form>

          <div className={styles.form}>
            <h1 className={styles.sectionTitle}>Add Single Chapter</h1>
            
            <div className={styles.field}>
              <label className="label">Chapter Title</label>
              <input
                type="text"
                className="input"
                placeholder="Chapter 1: The Beginning"
                value={newChapter.title}
                onChange={(e) =>
                  setNewChapter({ ...newChapter, title: e.target.value })
                }
              />
            </div>

            <div className={styles.field}>
              <label className="label">Content</label>
              <textarea
                className="input"
                rows={8}
                placeholder="Paste chapter content here..."
                value={newChapter.content}
                onChange={(e) =>
                  setNewChapter({ ...newChapter, content: e.target.value })
                }
              />
            </div>

            <button
              onClick={handleAddChapter}
              className="btn btn-primary"
              disabled={addingChapter || !newChapter.title}
            >
              {addingChapter ? 'Adding...' : 'Add Chapter'}
            </button>
          </div>

          <div className={styles.form}>
            <h1 className={styles.sectionTitle}>Bulk Import Chapters</h1>
            <p className={styles.help}>
              Paste your chapters below. We'll automatically detect each
              chapter based on "Chapter X" headings.
            </p>

            <div className={styles.field}>
              <textarea
                className="input"
                rows={12}
                placeholder="Chapter 1: The Beginning&#10;&#10;Once upon a time...&#10;&#10;Chapter 2: The Meeting&#10;&#10;When Sarah walked into the room..."
                value={bulkChapters}
                onChange={(e) => setBulkChapters(e.target.value)}
              />
            </div>

            <button
              onClick={handleBulkImport}
              className="btn btn-primary"
              disabled={addingChapter || !bulkChapters}
            >
              {addingChapter ? 'Importing...' : 'Import Chapters'}
            </button>
          </div>

          <div className={styles.form}>
            <h1 className={styles.sectionTitle}>Existing Chapters</h1>
            
            {(book.chapters || []).length > 0 ? (
              <div className={styles.chapterList}>
                {(book.chapters || [])
                  .sort((a, b) => a.number - b.number)
                  .map((chapter) => (
                    <div key={chapter.id} className={styles.chapterItem}>
                      <span className={styles.chapterNum}>
                        {chapter.number}
                      </span>
                      <span className={styles.chapterTitle}>
                        {chapter.title}
                      </span>
                      <button
                        onClick={() => handleDeleteChapter(chapter.id)}
                        className={styles.deleteBtn}
                      >
                        Delete
                      </button>
                    </div>
                  ))}
              </div>
            ) : (
              <p className={styles.empty}>No chapters yet</p>
            )}
          </div>
        </div>
      </main>
    </>
  )
}