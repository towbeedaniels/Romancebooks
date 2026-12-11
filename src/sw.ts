import { CacheFirst, ExpirationPlugin, Serwist, StaleWhileRevalidate } from 'serwist'

declare const self: any & { __SW_MANIFEST: Array<{ url: string; revision?: string | null }> }

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  runtimeCaching: [
    {
      matcher: ({ url }: { url: URL }) => url.pathname.startsWith('/covers/'),
      handler: new StaleWhileRevalidate({
        cacheName: 'geestory-covers-v2',
        plugins: [new ExpirationPlugin({ maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 })],
      }),
      method: 'GET',
    },
    {
      matcher: ({ url }: { url: URL }) =>
        url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
      handler: new CacheFirst({
        cacheName: 'geestory-fonts',
        plugins: [new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 365 })],
      }),
      method: 'GET',
    },
  ],
})

serwist.addEventListeners()
