'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import styles from './GistRoom.module.css'

interface GistComment {
  id: string
  body: string
  createdAt: string
  userId: string
  userName: string | null
}

interface GistRoomProps {
  bookId: string
  chapterId: string
  userId: string | null
  userName: string | null
}

export function GistRoom({ bookId, chapterId, userId, userName }: GistRoomProps) {
  const [comments, setComments] = useState<GistComment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [body, setBody] = useState('')
  const [posting, setPosting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/books/${bookId}/chapters/${chapterId}/gist`)
      if (!res.ok) throw new Error('unavailable')
      const data = await res.json()
      setComments(data.comments || [])
      setError('')
    } catch {
      setError('Could not load the gist room right now.')
    } finally {
      setLoading(false)
    }
  }, [bookId, chapterId])

  useEffect(() => {
    load()
  }, [load])

  const post = async () => {
    const text = body.trim()
    if (!text || posting) return
    setPosting(true)
    try {
      const res = await fetch(`/api/books/${bookId}/chapters/${chapterId}/gist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: text }),
      })
      if (!res.ok) throw new Error('post failed')
      const data = await res.json()
      if (data.comment) setComments((prev) => [data.comment, ...prev])
      setBody('')
    } catch {
      setError('Your gist could not be posted. Try again.')
    } finally {
      setPosting(false)
    }
  }

  const remove = async (commentId: string) => {
    try {
      const res = await fetch(
        `/api/books/${bookId}/chapters/${chapterId}/gist?commentId=${encodeURIComponent(commentId)}`,
        { method: 'DELETE' }
      )
      if (!res.ok) throw new Error('delete failed')
      setComments((prev) => prev.filter((c) => c.id !== commentId))
    } catch {
      setError('Could not delete that gist.')
    }
  }

  return (
    <section className={styles.gist} aria-label="Chapter gist room">
      <h2 className={styles.gistTitle}>Chapter Gist Room</h2>
      <p className={styles.gistNote}>
        Spoiler-safe: only this chapter is discussed here.
      </p>

      {userId ? (
        <form
          className={styles.gistForm}
          onSubmit={(e) => {
            e.preventDefault()
            post()
          }}
        >
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder={userName ? `Gist as ${userName}…` : 'Drop your gist…'}
            aria-label="Write a gist comment"
          />
          <div className={styles.gistFormRow}>
            <span className={styles.gistCount}>{body.trim().length}/500</span>
            <button type="submit" className={styles.gistPostBtn} disabled={posting || !body.trim()}>
              {posting ? 'Posting…' : 'Post gist'}
            </button>
          </div>
        </form>
      ) : (
        <p className={styles.gistSignIn}>
          <Link href="/auth">Sign in</Link> to join the gist.
        </p>
      )}

      {error && <p className={styles.gistError}>{error}</p>}

      {loading ? (
        <p className={styles.gistEmpty}>Loading gists…</p>
      ) : comments.length === 0 ? (
        <p className={styles.gistEmpty}>No gists yet — be the first to drop yours.</p>
      ) : (
        <ul className={styles.gistList}>
          {comments.map((c) => (
            <li key={c.id} className={styles.gistItem}>
              <div className={styles.gistMeta}>
                <span className={styles.gistName}>{c.userName || 'Reader'}</span>
                <time dateTime={c.createdAt}>
                  {new Date(c.createdAt).toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </time>
                {userId && c.userId === userId && (
                  <button
                    type="button"
                    className={styles.gistDelete}
                    onClick={() => remove(c.id)}
                    aria-label="Delete your gist"
                  >
                    Delete
                  </button>
                )}
              </div>
              <p className={styles.gistBody}>{c.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
