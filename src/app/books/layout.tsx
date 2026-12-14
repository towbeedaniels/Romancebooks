import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Browse Nigerian Books',
  description:
    'Browse romance, thrillers, fantasy, sci-fi, business and more from Nigerian authors. First chapters free — read online, pay per book or per chapter on serials.',
  alternates: {
    canonical: '/books',
  },
  openGraph: {
    title: 'Browse Nigerian Books | Geestory',
    description:
      'Romance, thrillers, fantasy, business and more from Nigerian authors. First chapters free.',
    url: '/books',
  },
}

export default function BooksLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
