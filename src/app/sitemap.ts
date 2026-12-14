import type { MetadataRoute } from 'next'
import { sql } from '@/lib/neon'

const BASE_URL = (process.env.NEXTAUTH_URL || 'https://www.geestory.com.ng').replace(/\/$/, '')

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let books: { id: string; updatedAt: Date | string | null; createdAt: Date | string | null }[] = []
  try {
    books = (await sql`
      SELECT id, "updatedAt", "createdAt" FROM "Book" WHERE "isPublished" = true
    `) as unknown as typeof books
  } catch {
    books = []
  }
  return [
    { url: `${BASE_URL}/`, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${BASE_URL}/books`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    ...books.map((book) => ({
      url: `${BASE_URL}/books/${book.id}`,
      lastModified: new Date(book.updatedAt || book.createdAt || Date.now()),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ]
}
