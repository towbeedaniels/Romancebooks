'use client'

import { useEffect, useRef, useState } from 'react'
import styles from './ListenBar.module.css'

const RATES = [0.85, 1, 1.15, 1.35]
const SLEEPS = [0, 15, 30] // minutes; 0 = off

function chunkText(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return []
  const sentences = clean.match(/[^.!?]+[.!?]+["')\]]*\s*/g) || [clean]
  const chunks: string[] = []
  let current = ''
  for (const s of sentences) {
    if ((current + s).trim().length > 180 && current.trim()) {
      chunks.push(current.trim())
      current = s
    } else {
      current += s
    }
  }
  if (current.trim()) chunks.push(current.trim())
  return chunks
}

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices()
  return (
    voices.find((v) => v.lang?.toLowerCase().startsWith('en-ng')) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith('en'))
  )
}

export function ListenBar({ text }: { text: string }) {
  const [status, setStatus] = useState<'idle' | 'playing' | 'paused'>('idle')
  const [rateIdx, setRateIdx] = useState(1)
  const [sleepIdx, setSleepIdx] = useState(0)

  const chunksRef = useRef<string[]>([])
  const idxRef = useRef(0)
  const runRef = useRef(0)
  const rateRef = useRef(RATES[1])
  const sleepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const statusRef = useRef(status)
  statusRef.current = status
  rateRef.current = RATES[rateIdx]

  const clearSleep = () => {
    if (sleepTimerRef.current) {
      clearTimeout(sleepTimerRef.current)
      sleepTimerRef.current = null
    }
  }

  const stop = () => {
    runRef.current += 1
    clearSleep()
    window.speechSynthesis.cancel()
    idxRef.current = 0
    setStatus('idle')
  }

  const speakNext = (runId: number) => {
    if (runRef.current !== runId) return
    const chunks = chunksRef.current
    if (idxRef.current >= chunks.length) {
      setStatus('idle')
      clearSleep()
      return
    }
    const utter = new SpeechSynthesisUtterance(chunks[idxRef.current])
    utter.rate = rateRef.current
    const voice = pickVoice()
    if (voice) utter.voice = voice
    utter.onend = () => {
      if (runRef.current !== runId) return
      idxRef.current += 1
      speakNext(runId)
    }
    utter.onerror = () => {
      if (runRef.current !== runId) return
      idxRef.current += 1
      speakNext(runId)
    }
    window.speechSynthesis.speak(utter)
  }

  const start = () => {
    chunksRef.current = chunkText(text)
    if (chunksRef.current.length === 0) return
    window.speechSynthesis.cancel()
    runRef.current += 1
    idxRef.current = 0
    setStatus('playing')
    speakNext(runRef.current)
  }

  const togglePause = () => {
    if (statusRef.current === 'playing') {
      window.speechSynthesis.pause()
      setStatus('paused')
    } else if (statusRef.current === 'paused') {
      window.speechSynthesis.resume()
      setStatus('playing')
    }
  }

  const cycleSleep = () => {
    const next = (sleepIdx + 1) % SLEEPS.length
    setSleepIdx(next)
    clearSleep()
    const mins = SLEEPS[next]
    if (mins > 0) {
      sleepTimerRef.current = setTimeout(() => stop(), mins * 60 * 1000)
    }
  }

  useEffect(() => {
    return () => {
      runRef.current += 1
      clearSleep()
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (status === 'idle') {
    return (
      <button type="button" className={styles.listenBtn} onClick={start} aria-label="Listen to this chapter">
        ▶ Listen
      </button>
    )
  }

  return (
    <div className={styles.listenBar} role="group" aria-label="Listen controls">
      <button type="button" className={styles.listenCtl} onClick={togglePause} aria-label={status === 'playing' ? 'Pause narration' : 'Resume narration'}>
        {status === 'playing' ? '❚❚ Pause' : '▶ Resume'}
      </button>
      <button
        type="button"
        className={styles.listenCtl}
        onClick={() => setRateIdx((i) => (i + 1) % RATES.length)}
        aria-label="Narration speed"
      >
        {RATES[rateIdx]}× speed
      </button>
      <button type="button" className={styles.listenCtl} onClick={cycleSleep} aria-label="Sleep timer">
        {SLEEPS[sleepIdx] === 0 ? 'Sleep: off' : `💤 ${SLEEPS[sleepIdx]} min`}
      </button>
      <button type="button" className={styles.listenCtl} onClick={stop} aria-label="Stop narration">
        ✕ Stop
      </button>
    </div>
  )
}
