'use client'

import { useEffect, useRef, useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { Logo } from '@/components/Logo'
import styles from './page.module.css'

export default function AuthPage() {
  const router = useRouter()
  const { addToast } = useToast()
  const [isRegister, setIsRegister] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const leftPanelRef = useRef<HTMLDivElement>(null)

  // Land on the form the caller asked for (e.g. /register or "Get Started"
  // links to /auth?mode=register) instead of always showing Sign In.
  useEffect(() => {
    const mode = new URLSearchParams(window.location.search).get('mode')
    if (mode === 'register' || mode === 'signup') setIsRegister(true)
  }, [])

  const switchMode = (register: boolean) => {
    setIsRegister(register)
    const url = new URL(window.location.href)
    url.searchParams.set('mode', register ? 'register' : 'login')
    window.history.replaceState(null, '', url)
    leftPanelRef.current?.scrollTo({ top: 0 })
  }

  const [loginData, setLoginData] = useState({ identifier: '', password: '' })
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState('')

  const [registerData, setRegisterData] = useState({
    username: '',
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [registerLoading, setRegisterLoading] = useState(false)
  const [registerError, setRegisterError] = useState('')

  // Social providers actually configured on the server (their buttons stay
  // hidden until GOOGLE_*/FACEBOOK_* credentials exist in .env.local).
  const [oauthProviders, setOauthProviders] = useState<string[]>([])
  useEffect(() => {
    fetch('/api/auth/providers')
      .then((res) => res.json())
      .then((data) => {
        if (data && typeof data === 'object') {
          setOauthProviders(Object.keys(data).filter((id) => id === 'google' || id === 'facebook'))
        }
      })
      .catch(() => {})
  }, [])
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle')
  const [usernameSuggestions, setUsernameSuggestions] = useState<string[]>([])

  const checkUsername = async (username: string) => {
    if (!username || username.length < 3) {
      setUsernameStatus('idle')
      setUsernameSuggestions([])
      return
    }

    setUsernameStatus('checking')

    try {
      const res = await fetch(`/api/auth/check-username?username=${encodeURIComponent(username)}`)
      const data = await res.json()

      if (data.available) {
        setUsernameStatus('available')
        setUsernameSuggestions([])
      } else {
        setUsernameStatus('taken')
        setUsernameSuggestions(data.suggestions || [])
      }
    } catch (err) {
      setUsernameStatus('idle')
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoginError('')
    setLoginLoading(true)

    if (!loginData.identifier || !loginData.password) {
      setLoginError('Please fill in all fields')
      setLoginLoading(false)
      return
    }

    const isEmail = loginData.identifier.includes('@')
    
    try {
      const result = await signIn('credentials', {
        redirect: false,
        email: isEmail ? loginData.identifier : undefined,
        name: !isEmail ? loginData.identifier : undefined,
        password: loginData.password,
      })

      if (result?.error) {
        setLoginError('Invalid email or password')
        addToast('error', 'Login failed')
      } else {
        addToast('success', 'Welcome back!')
        const dest = new URLSearchParams(window.location.search).get('callbackUrl')
        router.push(dest && dest.startsWith('/') && !dest.startsWith('//') ? dest : '/dashboard')
      }
    } catch (err) {
      setLoginError('Something went wrong')
      addToast('error', 'An error occurred')
    } finally {
      setLoginLoading(false)
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setRegisterError('')
    setRegisterLoading(true)

    if (!registerData.username || !registerData.name || !registerData.email || !registerData.password) {
      setRegisterError('Please fill in all fields')
      setRegisterLoading(false)
      return
    }

    if (registerData.username.length < 3) {
      setRegisterError('Username must be at least 3 characters')
      setRegisterLoading(false)
      return
    }

    if (registerData.password !== registerData.confirmPassword) {
      setRegisterError('Passwords do not match')
      setRegisterLoading(false)
      return
    }

    if (registerData.password.length < 6) {
      setRegisterError('Password must be at least 6 characters')
      setRegisterLoading(false)
      return
    }

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: registerData.name,
          username: registerData.username,
          email: registerData.email,
          password: registerData.password,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Registration failed')
      }

      addToast('success', 'Account created!')

      const result = await signIn('credentials', {
        redirect: false,
        email: registerData.email,
        password: registerData.password,
      })

      if (result?.error) {
        setIsRegister(false)
      } else {
        const dest = new URLSearchParams(window.location.search).get('callbackUrl')
        router.push(dest && dest.startsWith('/') && !dest.startsWith('//') ? dest : '/dashboard')
      }
    } catch (err: any) {
      setRegisterError(err.message || 'Registration failed')
      addToast('error', err.message)
    } finally {
      setRegisterLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      <Link href="/" className={styles.backLink}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
        Back to Home
      </Link>

      <div className={styles.container}>
        <div className={`${styles.slider} ${isRegister ? styles.slideRight : ''}`}>
          
          {/* Left Panel */}
          <div className={styles.leftPanel} ref={leftPanelRef}>
            <div className={styles.panelContent}>
              <div className={styles.panelHeader}>
                <div className={styles.logo}><Logo size={32} /></div>
                <h1 className={styles.title}>
                  {isRegister ? 'Create Account' : 'Welcome Back'}
                </h1>
                <p className={styles.subtitle}>
                  {isRegister 
                    ? 'Join readers across Nigeria'
                    : 'Sign in to continue reading'}
                </p>
              </div>

              {oauthProviders.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
                  {oauthProviders.includes('google') && (
                    <button
                      type="button"
                      onClick={() => signIn('google', { callbackUrl: '/dashboard' })}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, height: 46, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', fontWeight: 600, fontSize: 15, cursor: 'pointer', color: 'var(--text-primary)' }}
                    >
                      <span style={{ fontWeight: 800, color: '#EA4335', fontSize: 18 }}>G</span>
                      Continue with Google
                    </button>
                  )}
                  {oauthProviders.includes('facebook') && (
                    <button
                      type="button"
                      onClick={() => signIn('facebook', { callbackUrl: '/dashboard' })}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, height: 46, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface)', fontWeight: 600, fontSize: 15, cursor: 'pointer', color: 'var(--text-primary)' }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 20, height: 20, borderRadius: 6, background: '#1877F2', color: '#fff', fontWeight: 800, fontSize: 14 }}>f</span>
                      Continue with Facebook
                    </button>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'var(--text-tertiary)', fontSize: 13, marginTop: 2 }}>
                    <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                    or with email
                    <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                  </div>
                </div>
              )}

              {isRegister ? (
                <form className={styles.form} onSubmit={handleRegister}>
                  {registerError && (
                    <div className={styles.error}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="15" y1="9" x2="9" y2="15" />
                        <line x1="9" y1="9" x2="15" y2="15" />
                      </svg>
                      {registerError}
                    </div>
                  )}

                  <div className={styles.formGroup}>
                    <label className={styles.label}>Username</label>
                    <div className={styles.inputWrapper}>
                      <span className={styles.inputIcon}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="4" />
                          <path d="M16 8v5a3 3 0 0 0 6 0v-7a9 9 0 1 0-3.75 6.75" />
                        </svg>
                      </span>
                      <input
                        type="text"
                        className={styles.input}
                        placeholder="Choose a username"
                        value={registerData.username}
                        onChange={(e) => {
                          const val = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')
                          setRegisterData({ ...registerData, username: val })
                          checkUsername(val)
                        }}
                        required
                      />
                      {usernameStatus === 'checking' && (
                        <span className={styles.inputStatus}>
                          <span className={styles.spinner} />
                        </span>
                      )}
                      {usernameStatus === 'available' && (
                        <span className={styles.inputStatus + ' ' + styles.success}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </span>
                      )}
                      {usernameStatus === 'taken' && (
                        <span className={styles.inputStatus + ' ' + styles.error}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </span>
                      )}
                    </div>
                    {usernameStatus === 'taken' && usernameSuggestions.length > 0 && (
                      <div className={styles.suggestions}>
                        <span className={styles.suggestionsLabel}>Try:</span>
                        {usernameSuggestions.slice(0, 3).map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            className={styles.suggestionBtn}
                            onClick={() => {
                              setRegisterData({ ...registerData, username: suggestion })
                              checkUsername(suggestion)
                            }}
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label}>Full Name</label>
                    <div className={styles.inputWrapper}>
                      <span className={styles.inputIcon}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                          <circle cx="12" cy="7" r="4" />
                        </svg>
                      </span>
                      <input
                        type="text"
                        className={styles.input}
                        placeholder="John Doe"
                        value={registerData.name}
                        onChange={(e) => setRegisterData({ ...registerData, name: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label}>Email</label>
                    <div className={styles.inputWrapper}>
                      <span className={styles.inputIcon}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                          <polyline points="22,6 12,13 2,6" />
                        </svg>
                      </span>
                      <input
                        type="email"
                        className={styles.input}
                        placeholder="you@example.com"
                        value={registerData.email}
                        onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label}>Password</label>
                    <div className={styles.inputWrapper}>
                      <span className={styles.inputIcon}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className={styles.input}
                        placeholder="••••••••"
                        value={registerData.password}
                        onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                        required
                      />
                      <button
                        type="button"
                        className={styles.passwordToggle} aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                          </svg>
                        ) : (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label}>Confirm Password</label>
                    <div className={styles.inputWrapper}>
                      <span className={styles.inputIcon}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        </svg>
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className={styles.input}
                        placeholder="••••••••"
                        value={registerData.confirmPassword}
                        onChange={(e) => setRegisterData({ ...registerData, confirmPassword: e.target.value })}
                        required
                      />
                      <button
                        type="button"
                        className={styles.passwordToggle} aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                          </svg>
                        ) : (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  <Button type="submit" className={styles.submitBtn} loading={registerLoading} size="lg">
                    Create Account
                  </Button>
                </form>
              ) : (
                <form className={styles.form} onSubmit={handleLogin}>
                  {loginError && (
                    <div className={styles.error}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="15" y1="9" x2="9" y2="15" />
                        <line x1="9" y1="9" x2="15" y2="15" />
                      </svg>
                      {loginError}
                    </div>
                  )}

                  <div className={styles.formGroup}>
                    <label className={styles.label}>Email or Username</label>
                    <div className={styles.inputWrapper}>
                      <span className={styles.inputIcon}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                          <circle cx="12" cy="7" r="4" />
                        </svg>
                      </span>
                      <input
                        type="text"
                        className={styles.input}
                        placeholder="you@example.com or username"
                        value={loginData.identifier}
                        onChange={(e) => setLoginData({ ...loginData, identifier: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label}>Password</label>
                    <div className={styles.inputWrapper}>
                      <span className={styles.inputIcon}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className={styles.input}
                        placeholder="••••••••"
                        value={loginData.password}
                        onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                        required
                      />
                      <button
                        type="button"
                        className={styles.passwordToggle} aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                          </svg>
                        ) : (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', marginBottom: 12 }}>
                    <Link href="/forgot-password" style={{ fontSize: 14, color: 'var(--primary)', fontWeight: 600 }}>
                      Forgot password?
                    </Link>
                  </div>

                  <Button type="submit" className={styles.submitBtn} loading={loginLoading} size="lg">
                    Sign In
                  </Button>
                </form>
              )}

              {/* Switch between Sign In / Register. On desktop the overlay
                  panel does this; it is hidden on mobile, so this is the
                  only way to reach Register there (see .mobileSwitch). */}
              <p className={`${styles.switchText} ${styles.mobileSwitch}`}>
                {isRegister ? (
                  <>
                    Already have an account?{' '}
                    <button type="button" className={styles.switchBtn} onClick={() => switchMode(false)}>
                      Sign In
                    </button>
                  </>
                ) : (
                  <>
                    New here?{' '}
                    <button type="button" className={styles.switchBtn} onClick={() => switchMode(true)}>
                      Create an account
                    </button>
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Right Panel - Gradient overlay */}
          <div className={styles.rightPanel}>
            <div className={styles.overlayContent}>
              {isRegister ? (
                <>
                  <h2 className={styles.overlayTitle}>Welcome Back!</h2>
                  <p className={styles.overlayText}>
                    Sign in to access your books and continue reading where you left off.
                  </p>
                  <button
                    type="button"
                    className={styles.overlayBtn}
                    onClick={() => switchMode(false)}
                  >
                    Sign In
                  </button>
                </>
              ) : (
                <>
                  <h2 className={styles.overlayTitle}>New Here?</h2>
                  <p className={styles.overlayText}>
                    Create an account to discover amazing stories in every genre and start your reading journey.
                  </p>
                  <button
                    type="button"
                    className={styles.overlayBtn}
                    onClick={() => switchMode(true)}
                  >
                    Create Account
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}