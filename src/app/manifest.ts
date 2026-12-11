import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Geestory',
    short_name: 'Geestory',
    description:
      'Read books in every genre — thrillers, romance, fantasy, sci-fi and more, for ₦100 a book. Serial stories from ₦100 a chapter — first chapters free.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F7F3EC',
    theme_color: '#4A6B8A',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
