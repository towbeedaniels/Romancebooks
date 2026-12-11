import Dexie, { type Table } from 'dexie'

export interface OfflineBookMeta {
  id: string
  title: string
  author: string
  coverImage: string | null
  genre: string | null
  savedAt: number
}

export interface OfflineChapter {
  key: string
  bookId: string
  chapterId: string
  number: number
  title: string
  content: string
  wordCount?: number
  readMinutes?: number
  savedAt: number
}

class GeestoryOfflineDB extends Dexie {
  books!: Table<OfflineBookMeta, string>
  chapters!: Table<OfflineChapter, string>

  constructor() {
    super('geestory-offline')
    this.version(1).stores({
      books: 'id, savedAt',
      chapters: 'key, bookId, savedAt',
    })
  }
}

const db = new GeestoryOfflineDB()

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length
}

export async function saveBookOffline(bookId: string): Promise<{ chapters: number; bytes: number }> {
  const res = await fetch(`/api/books/${bookId}`)
  if (!res.ok) throw new Error('Could not fetch this book for offline saving')
  const data = await res.json()
  const book = data.book || data
  const chapters = (book.chapters || []).filter((c: any) => c.content)
  if (chapters.length === 0) throw new Error('No readable chapters available to save yet')

  const now = Date.now()
  await db.books.put({
    id: book.id,
    title: book.title,
    author: book.author,
    coverImage: book.coverImage || null,
    genre: book.genre || null,
    savedAt: now,
  })
  await db.chapters.where('bookId').equals(book.id).delete()
  let bytes = 0
  for (const c of chapters) {
    bytes += byteLength(c.content)
    await db.chapters.put({
      key: `${book.id}:${c.id}`,
      bookId: book.id,
      chapterId: c.id,
      number: c.number,
      title: c.title,
      content: c.content,
      wordCount: c.wordCount,
      readMinutes: c.readMinutes,
      savedAt: now,
    })
  }
  try {
    await navigator.storage?.persist()
  } catch {
    // persistence is best-effort; storage can still be evicted under pressure
  }
  return { chapters: chapters.length, bytes }
}

export async function listOfflineBooks(): Promise<OfflineBookMeta[]> {
  return db.books.orderBy('savedAt').reverse().toArray()
}

export async function getOfflineBook(
  bookId: string
): Promise<{ book: OfflineBookMeta; chapters: OfflineChapter[] } | null> {
  const book = await db.books.get(bookId)
  if (!book) return null
  const chapters = await db.chapters.where('bookId').equals(bookId).sortBy('number')
  return { book, chapters }
}

export async function deleteOfflineBook(bookId: string): Promise<void> {
  await db.books.delete(bookId)
  await db.chapters.where('bookId').equals(bookId).delete()
}

export async function offlineBookInfo(bookId: string): Promise<{ chapters: number; bytes: number } | null> {
  const chapters = await db.chapters.where('bookId').equals(bookId).toArray()
  if (chapters.length === 0) return null
  return {
    chapters: chapters.length,
    bytes: chapters.reduce((sum, c) => sum + byteLength(c.content), 0),
  }
}

export async function offlineEstimate(): Promise<{ usage: number; quota: number } | null> {
  try {
    if (!navigator.storage?.estimate) return null
    const est = await navigator.storage.estimate()
    return { usage: est.usage || 0, quota: est.quota || 0 }
  } catch {
    return null
  }
}
