'use client'

import { useState } from 'react'
import Link from 'next/link'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Something went wrong')
      setSent(true)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px 16px' }}>
      <div style={{ width: '100%', maxWidth: 420, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 'clamp(16px, 5vw, 32px)' }}>
        <h1 style={{ fontSize: 28, marginBottom: 8 }}>Forgot your password?</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
          Enter the email you signed up with and we&apos;ll send you a link to reset it. The link expires in 1 hour.
        </p>

        {sent ? (
          <>
            <p style={{ marginBottom: 20 }}>
              If an account exists for that email, a password reset link is on its way. Check your inbox (and spam folder).
            </p>
            <Link href="/auth" className="btn btn-primary" style={{ display: 'inline-block' }}>
              Back to sign in
            </Link>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            {error && (
              <div style={{ background: 'var(--error-light)', color: 'var(--text-primary)', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 14 }}>
                {error}
              </div>
            )}
            <div style={{ marginBottom: 20 }}>
              <label className="label" htmlFor="email">Email address</label>
              <input
                id="email"
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Sending...' : 'Send reset link'}
            </button>
            <p style={{ textAlign: 'center', marginTop: 20, fontSize: 14 }}>
              Remembered it?{' '}
              <Link href="/auth" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                Sign in
              </Link>
            </p>
          </form>
        )}
      </div>
    </main>
  )
}
