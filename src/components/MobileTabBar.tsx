'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import styles from './MobileTabBar.module.css'

const TABS = [
  {
    href: '/',
    label: 'Home',
    isActive: (p: string) => p === '/',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9v11h14V9" />
        <path d="M9.5 20v-6h5v6" />
      </svg>
    ),
  },
  {
    href: '/books',
    label: 'Explore',
    isActive: (p: string) => p.startsWith('/books'),
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4H6.5A2.5 2.5 0 0 0 4 6.5v13Z" />
        <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
      </svg>
    ),
  },
  {
    href: '/dashboard',
    label: 'My Shelf',
    isActive: (p: string) => p.startsWith('/dashboard'),
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16Z" />
      </svg>
    ),
  },
  {
    href: '/dashboard',
    label: 'Wallet',
    isActive: () => false,
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
        <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
        <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
      </svg>
    ),
  },
]

export function MobileTabBar() {
  const pathname = usePathname() || '/'

  // The reader has its own sticky prev/next footer — don't stack two bars.
  if (pathname.startsWith('/read')) return null

  return (
    <nav className={styles.tabBar} aria-label="Mobile">
      {TABS.map((tab) => (
        <Link
          key={tab.label}
          href={tab.href}
          className={`${styles.tab} ${tab.isActive(pathname) ? styles.tabActive : ''}`}
          aria-current={tab.isActive(pathname) ? 'page' : undefined}
        >
          {tab.icon}
          <span>{tab.label}</span>
        </Link>
      ))}
    </nav>
  )
}
