/**
 * Device-local reading progress (`reading-progress` in localStorage),
 * keyed by bookId. Book ids change when the catalogue is reseeded, which
 * would orphan every saved entry behind a dead "Unable to load chapter"
 * link — so entries are reconciled against the live catalogue: resolved
 * to the current id by book title when possible, pruned when the book
 * no longer exists.
 */

export interface LocalProgressEntry {
  chapterNumber: number
  chapterTitle: string
  bookTitle: string
  updatedAt: string
}

export const READING_PROGRESS_KEY = 'reading-progress'

export function normalizeBookTitle(title: unknown): string {
  return typeof title === 'string' ? title.normalize('NFC').trim().toLowerCase() : ''
}

export function findBookByTitle<T extends { id: string; title: string }>(
  books: T[],
  title: unknown
): T | undefined {
  const wanted = normalizeBookTitle(title)
  if (!wanted) return undefined
  return books.find((b) => normalizeBookTitle(b.title) === wanted)
}

export function readLocalReadingProgress(): Record<string, LocalProgressEntry> {
  try {
    const raw = localStorage.getItem(READING_PROGRESS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return {}
    return parsed as Record<string, LocalProgressEntry>
  } catch {
    return {}
  }
}

function writeLocalReadingProgress(progress: Record<string, LocalProgressEntry>): void {
  try {
    localStorage.setItem(READING_PROGRESS_KEY, JSON.stringify(progress))
  } catch {}
}

/** Remove one saved entry (e.g. the reader hit a 404 for it). */
export function pruneLocalProgressEntry(bookId: string): void {
  const progress = readLocalReadingProgress()
  if (!(bookId in progress)) return
  delete progress[bookId]
  writeLocalReadingProgress(progress)
}

/** Move a saved entry to a book's current id, preserving its place/chapter. */
export function migrateLocalProgressEntry(oldBookId: string, newBookId: string): void {
  if (oldBookId === newBookId) return
  const progress = readLocalReadingProgress()
  const entry = progress[oldBookId]
  if (!entry) return
  delete progress[oldBookId]
  // Keep whichever entry was touched most recently for the new id.
  const existing = progress[newBookId]
  if (!existing || String(entry.updatedAt) > String(existing.updatedAt)) {
    progress[newBookId] = entry
  }
  writeLocalReadingProgress(progress)
}

/**
 * Reconcile every locally saved entry against the live catalogue.
 * Call only with a successfully fetched, authoritative book list:
 * entries whose id is gone are remapped by title, or pruned if the
 * title matches nothing. Returns true when localStorage changed.
 */
export function resolveStaleLocalProgress(books: { id: string; title: string }[]): boolean {
  if (books.length === 0) return false
  const validIds = new Set(books.map((b) => b.id))
  const progress = readLocalReadingProgress()
  let changed = false
  for (const [bookId, entry] of Object.entries(progress)) {
    if (validIds.has(bookId)) continue
    changed = true
    delete progress[bookId]
    const replacement = findBookByTitle(books, entry?.bookTitle)
    if (replacement) {
      const existing = progress[replacement.id]
      if (!existing || String(entry.updatedAt) > String(existing.updatedAt)) {
        progress[replacement.id] = entry
      }
    }
  }
  if (changed) writeLocalReadingProgress(progress)
  return changed
}

/** Resolve a saved bookId to a live one: itself if valid, else by title. */
export function resolveBookId(
  books: { id: string; title: string }[],
  bookId: string,
  bookTitle: unknown
): string | null {
  if (books.some((b) => b.id === bookId)) return bookId
  return findBookByTitle(books, bookTitle)?.id ?? null
}
