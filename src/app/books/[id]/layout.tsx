import type { Metadata } from 'next'
import { cache } from 'react'
import { sql } from '@/lib/neon'

const BASE_URL = (process.env.NEXTAUTH_URL || 'https://www.geestory.com.ng').replace(/\/$/, '')

type Props = {
  params: Promise<{ id: string }>
}

const getBook = cache(async (id: string) => {
  try {
    const rows = await sql`
      SELECT title, description, author, genre, tags, "coverImage", price, "isFree"
      FROM "Book" WHERE id = ${id} LIMIT 1
    `
    return rows[0] || null
  } catch {
    return null
  }
})

function truncate(text: string, max = 155): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > 60 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const book = await getBook(id)
  if (!book) {
    return { title: 'Book Not Found' }
  }
  const title = `${book.title} | Geestory`
  const description = book.description
    ? truncate(book.description)
    : `Read ${book.title} on Geestory — Nigerian stories in every genre.`
  const keywords = [
    book.title,
    ...(Array.isArray(book.tags) ? book.tags : []),
    ...(book.genre ? [book.genre] : []),
    'Nigerian books online',
    'read stories online Nigeria',
  ]
  return {
    title: book.title,
    description,
    keywords,
    alternates: {
      canonical: `/books/${id}`,
    },
    openGraph: {
      title,
      description,
      type: 'book',
      url: `${BASE_URL}/books/${id}`,
      images: book.coverImage ? [{ url: book.coverImage, alt: book.title }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: book.coverImage ? [book.coverImage] : undefined,
    },
  }
}

export default async function BookLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const book = await getBook(id)
  const jsonLd = book
    ? JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Book',
        name: book.title,
        author: { '@type': 'Person', name: book.author || 'Geestory' },
        ...(book.description ? { description: book.description } : {}),
        ...(book.coverImage ? { image: book.coverImage } : {}),
        ...(book.genre ? { genre: book.genre } : {}),
        url: `${BASE_URL}/books/${id}`,
        inLanguage: 'en-NG',
        offers: {
          '@type': 'Offer',
          price: book.isFree ? 0 : Number(book.price) || 0,
          priceCurrency: 'NGN',
          availability: 'https://schema.org/InStock',
          url: `${BASE_URL}/books/${id}`,
        },
      }).replace(/</g, '\\u003c')
    : null

  return (
    <>
      {children}
      {jsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      )}
    </>
  )
}
