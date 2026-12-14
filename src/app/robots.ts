import type { MetadataRoute } from 'next'

const BASE_URL = (process.env.NEXTAUTH_URL || 'https://www.geestory.com.ng').replace(/\/$/, '')

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api', '/dashboard', '/read'],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
  }
}
