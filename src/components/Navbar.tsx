'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useSession, signOut } from 'next-auth/react'
import { usePathname } from 'next/navigation'
import styles from './Navbar.module.css'
import { Logo } from '@/components/Logo'

export function Navbar() {
  const { data: session, status } = useSession()
  const [isScrolled, setIsScrolled] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const navRef = useRef<HTMLElement>(null)
  const pathname = usePathname()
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

  // Close the mobile dropdown on route change, Escape, tap outside the
  // navbar, or when the viewport grows past the mobile breakpoint.
  useEffect(() => {
    setShowMobileMenu(false)
  }, [pathname])

  useEffect(() => {
    if (!showMobileMenu) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMobileMenu(false)
    }
    const onResize = () => {
      if (window.innerWidth > 768) setShowMobileMenu(false)
    }
    const onClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setShowMobileMenu(false)
      }
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClickOutside)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClickOutside)
      window.removeEventListener('resize', onResize)
    }
  }, [showMobileMenu])

  const userInitial = session?.user?.name?.charAt(0)?.toUpperCase() ||
    session?.user?.email?.charAt(0)?.toUpperCase() || 'U'

  return (
    <nav ref={navRef} className={`${styles.navbar} ${isScrolled ? styles.scrolled : ''}`}>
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
              <Link href="/auth?mode=register" className="btn btn-primary btn-sm">Get Started</Link>
            </>
          )}
        </div>

        <button
          type="button"
          className={styles.mobileMenuBtn}
          onClick={() => setShowMobileMenu(!showMobileMenu)}
          aria-expanded={showMobileMenu}
          aria-controls="mobile-menu"
          aria-label={showMobileMenu ? 'Close menu' : 'Open menu'}
        >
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
          <div className={styles.mobileMenu} id="mobile-menu" role="menu" aria-label="Mobile">
            {status === 'loading' ? (
              <span className={styles.loading}>Loading...</span>
            ) : session ? (
              <>
                <div className={styles.mobileUser}>
                  <div className={styles.avatar}>{userInitial}</div>
                  <div className={styles.mobileUserText}>
                    <span className={styles.mobileUserName}>{session.user?.name || 'User'}</span>
                    {session.user?.email && <span className={styles.mobileUserEmail}>{session.user.email}</span>}
                  </div>
                </div>
                <Link href="/books" className={styles.mobileNavLink} onClick={() => setShowMobileMenu(false)}>Browse Books</Link>
                <Link href="/dashboard" className={styles.mobileNavLink} onClick={() => setShowMobileMenu(false)}>My Dashboard</Link>
                <Link href="/dashboard" className={styles.mobileNavLink} onClick={() => setShowMobileMenu(false)}>
                  <span className={styles.walletIcon}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg></span>
                  GeeWallet: {Number((session.user as any)?.walletBalance || 0).toFixed(0)}
                </Link>
                {notifItems.map((n: any) => (
                  <Link key={n.bookId} href={`/read/${n.bookId}?chapter=${n.latestNumber}`} className={styles.mobileNavLink} onClick={() => setShowMobileMenu(false)}>
                    {n.count} new chapter{n.count === 1 ? '' : 's'} in {n.title}
                  </Link>
                ))}
                {(session.user?.role || '') === 'ADMIN' && (
                  <Link href="/admin/books" className={styles.mobileNavLink} onClick={() => setShowMobileMenu(false)}>Admin Panel</Link>
                )}
                <div className={styles.mobileDivider} />
                <button type="button" onClick={() => { signOut(); setShowMobileMenu(false) }} className={`${styles.mobileNavLink} ${styles.mobileDanger}`}>
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link href="/books" className={styles.mobileNavLink} onClick={() => setShowMobileMenu(false)}>Browse Books</Link>
                <div className={styles.mobileDivider} />
                <Link href="/auth?mode=register" className={`${styles.mobileNavLink} ${styles.mobilePrimary}`} onClick={() => setShowMobileMenu(false)}>Create Account</Link>
                <Link href="/auth" className={`${styles.mobileNavLink} ${styles.mobileOutline}`} onClick={() => setShowMobileMenu(false)}>Sign In</Link>
              </>
            )}
          </div>
        )}
      </div>
    </nav>
  )
}
