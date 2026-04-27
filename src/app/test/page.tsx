'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

export default function TestPage() {
  const [status, setStatus] = useState('Testing...')
  const [users, setUsers] = useState<any[]>([])

  useEffect(() => {
    async function testConnection() {
      try {
        const { data, error } = await supabase.from('User').select('*').limit(5)
        if (error) {
          setStatus(`Error: ${error.message}`)
        } else {
          setStatus('Connected!')
          setUsers(data || [])
        }
      } catch (err: any) {
        setStatus(`Error: ${err.message}`)
      }
    }
    testConnection()
  }, [])

  return (
    <div style={{ padding: '2rem', fontFamily: 'system-ui' }}>
      <h1>Supabase Connection Test</h1>
      <p>Status: {status}</p>
      {users.length > 0 && (
        <div>
          <h2>Users:</h2>
          <pre>{JSON.stringify(users, null, 2)}</pre>
        </div>
      )}
    </div>
  )
}