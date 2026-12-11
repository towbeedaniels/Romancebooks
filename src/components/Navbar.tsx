'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useSession, signOut } from 'next-auth/react'
import styles from './Navbar.module.css'
import { Logo } from '@/components/Logo'

export function Navbar() {
  const { data: session, status } = useSession()
  const [isScrolled, setIsScrolled] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const [notifItems, setNotifItems] = useState<any[]>([])
  const [totalNew, setTotalNew] = useState(0)
  const [showBell, setShowBell] = useState(false)

  useEffect(() => {
    if (!(session?.user as any)?.id) return
    fetch('/api/notifications')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setNotifItems(d.notifications || [])
          setTotalNew(d.totalNewChapters || 0)
        }
      })
      .catch(() => {})
  }, [session])

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (showMobileMenu) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => { document.body.style.overflow = 'unset' }
  }, [showMobileMenu])

  const userInitial = session?.user?.name?.charAt(0)?.toUpperCase() ||
    session?.user?.email?.charAt(0)?.toUpperCase() || 'U'

  return (
    <nav className={`${styles.navbar} ${isScrolled ? styles.scrolled : ''}`}>
      <div className={styles.container}>
        <Link href="/" className={styles.logo}>
          <span className={styles.logoIcon}><Logo size={36} /></span>
          <span className={styles.logoText} style={{ fontFamily: 'var(--font-display)' }}>Gee<span style={{ color: 'var(--primary)' }}>Story</span></span>
        </Link>

        <div className={styles.nav}>
          <Link href="/books" className={styles.navLink}>
            Browse Books
          </Link>
          {session && (
            <Link href="/dashboard" className={styles.navLink}>
              My Dashboard
            </Link>
          )}
        </div>

        <div className={styles.actions}>
          {status === 'loading' ? (
            <span className={styles.loading}>Loading...</span>
          ) : session ? (
            <>
              <div className={styles.bellWrap}><button type="button" className={styles.bellBtn} aria-label="New chapters" onClick={()=>setShowBell(v=>!v)}>🔔{totalNew>0 && <span className={styles.bellBadge}>{totalNew}</span>}</button>{showBell && (<div className={styles.bellPanel}>{notifItems.length===0 ? <p className={styles.bellEmpty}>No new chapters right now. We’ll let you know when your books update.</p> : notifItems.map((n:any)=>(<Link key={n.bookId} href={`/read/${n.bookId}?chapter=${n.latestNumber}`} className={styles.bellItem} onClick={()=>setShowBell(false)}><strong>{n.count} new chapter{n.count===1?'':'s'}</strong> in {n.title}</Link>))}</div>)}</div><Link href="/dashboard" className={styles.wallet}>
                <span className={styles.walletIcon}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg></span>
                <span className={styles.walletBalance}>
                  {Number((session.user as any)?.walletBalance || 0).toFixed(0)}
                </span>
              </Link>
              <div className={styles.divider} />
              <div className={styles.userMenu} ref={dropdownRef}>
                <button className={styles.userButton} onClick={() => setShowDropdown(!showDropdown)}>
                  <div className={styles.avatar}>{userInitial}</div>
                  <span className={styles.userName}>{session.user?.name || 'User'}</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
                {showDropdown && (
                  <div className={styles.dropdown}>
                    {(session.user?.role || '') === 'ADMIN' && (
                      <>
                        <Link href="/admin/books" className={styles.dropdownItem}>Admin Panel</Link>
                        <div className={styles.divider} />
                      </>
                    )}
                    <Link href="/dashboard" className={styles.dropdownItem}>My Profile</Link>
                    <button onClick={() => signOut()} className={`${styles.dropdownItem} ${styles.danger}`}>
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link href="/auth" className="btn btn-ghost btn-sm">Sign In</Link>
              <Link href="/auth" className="btn btn-primary btn-sm">Get Started</Link>
            </>
          )}
        </div>

        <button className={styles.mobileMenuBtn} onClick={() => setShowMobileMenu(!showMobileMenu)} aria-label="Toggle menu">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {showMobileMenu ? (
              <>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </>
            ) : (
              <>
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </>
            )}
          </svg>
        </button>

        {showMobileMenu && (
          <div className={styles.mobileMenu} onClick={(e) => { if (e.target === e.currentTarget) setShowMobileMenu(false) }}>
            <div className={styles.mobileMenuContent} onClick={(e) => e.stopPropagation()}>
              <button className={styles.mobileCloseBtn} onClick={() => setShowMobileMenu(false)}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
              <Link href="/books" className={styles.mobileNavLink} onClick={() => setShowMobileMenu(false)}>Browse Books</Link>
              {session && (
                <Link href="/dashboard" className={styles.mobileNavLink} onClick={() => setShowMobileMenu(false)}>My Dashboard</Link>
              )}
              <div className={styles.mobileDivider} />
              {status === 'loading' ? (
                <span className={styles.loading}>Loading...</span>
              ) : session ? (
                <>
                  <Link href="/dashboard" className={styles.mobileNavLink} onClick={() => setShowMobileMenu(false)}>
                    <span className={styles.walletIcon}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg></span>
                    Wallet: {Number((session.user as any)?.walletBalance || 0).toFixed(0)}
                  </Link>
                  <button onClick={() => { signOut(); setShowMobileMenu(false) }} className={`${styles.mobileNavLink} ${styles.mobileDanger}`}>
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link href="/auth" className={styles.mobileNavLink} onClick={() => setShowMobileMenu(false)}>Sign In</Link>
                  <Link href="/auth" className={`${styles.mobileNavLink} ${styles.mobilePrimary}`} onClick={() => setShowMobileMenu(false)}>Get Started</Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  )
}
