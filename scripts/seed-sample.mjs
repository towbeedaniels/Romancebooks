// Seeds the 12-book sample shelf (scripts/content/books.json + chapter .md
// files + generated covers) into Neon. Idempotent: a book with the same title
// is deleted first (chapters cascade), so re-running is safe.
//
// Usage: npm run db:seed   (needs DATABASE_URL in .env.local)
import { readFileSync, existsSync } from 'fs'
import { basename, dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { neon } from '@neondatabase/serverless'

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to .env.local and add your Neon connection string.')
}
const sql = neon(process.env.DATABASE_URL)
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { books } = JSON.parse(readFileSync(join(root, 'scripts/content/books.json'), 'utf8'))

function coverPath(slug) {
  for (const ext of ['webp', 'png', 'jpg', 'jpeg', 'svg']) {
    if (existsSync(join(root, 'public/covers', `${slug}.${ext}`))) return `/covers/${slug}.${ext}`
  }
  return null
}

let bookCount = 0
let chapterCount = 0
for (const book of books) {
  await sql`DELETE FROM "Book" WHERE title = ${book.title}`
  const [row] = await sql`
    INSERT INTO "Book" (title, author, description, "coverImage", price, "isPublished", "isFree", genre, "freeChapterCount", tags, "isSerial", "chapterPrice", "serialCap")
    VALUES (${book.title}, ${book.author}, ${book.description}, ${coverPath(book.slug)}, ${book.price}, true, ${book.isFree}, ${book.genre}, ${book.freeChapterCount}, ${book.tags}, ${book.isSerial ?? false}, ${book.chapterPrice ?? 100}, ${book.serialCap ?? 800})
    RETURNING id`
  let n = 0
  for (const ch of book.chapters) {
    n++
    const content = readFileSync(join(root, 'scripts/content', book.slug, basename(ch.file)), 'utf8').trim()
    await sql`INSERT INTO "Chapter" ("bookId", number, title, content) VALUES (${row.id}, ${n}, ${ch.title}, ${content})`
    chapterCount++
  }
  bookCount++
  console.log(`seeded  ${book.title} (${n} chapters)`)
}

const [{ count: booksInDb }] = await sql`SELECT COUNT(*)::int AS count FROM "Book"`
const [{ count: chaptersInDb }] = await sql`SELECT COUNT(*)::int AS count FROM "Chapter"`
console.log(`Done: ${bookCount} books / ${chapterCount} chapters seeded. DB now has ${booksInDb} books, ${chaptersInDb} chapters.`)
