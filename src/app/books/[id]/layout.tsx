import type { Metadata } from 'next'
import { sql } from '@/lib/neon'

const BASE_URL = process.env.NEXTAUTH_URL || 'https://geestory.vercel.app'

type Props = {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  try {
    const rows = await sql`
      SELECT title, description, "coverImage" FROM "Book" WHERE id = ${id} LIMIT 1
    `
    if (rows.length === 0) {
      return { title: 'Book Not Found' }
    }
    const book = rows[0]
    const title = `${book.title} | Geestory`
    const description = book.description
      ? book.description.slice(0, 160)
      : `Read ${book.title} on Geestory.`
    return {
      title: book.title,
      description,
      openGraph: {
        title,
        description,
        type: 'book',
        url: `${BASE_URL}/books/${id}`,
        images: book.coverImage ? [{ url: book.coverImage }] : undefined,
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: book.coverImage ? [book.coverImage] : undefined,
      },
    }
  } catch {
    return {}
  }
}

export default function BookLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
