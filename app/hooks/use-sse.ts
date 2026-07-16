'use client'
import { useEffect, useState, useRef, useCallback } from 'react'

interface SSEMessage {
  type: string
  status?: string
  progress?: number
  error?: string
  message?: string
  taskId?: string
}

export function useSSE(taskId: string | null) {
  const [status, setStatus] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [connected, setConnected] = useState(false)
  const eventSourceRef = useRef<EventSource | null>(null)

  useEffect(() => {
    if (!taskId) return

    const es = new EventSource(`/api/tasks/sse?taskId=${taskId}`)
    eventSourceRef.current = es

    es.onopen = () => {
      setConnected(true)
    }

    es.onmessage = (event) => {
      try {
        const data: SSEMessage = JSON.parse(event.data)

        if (data.type === 'connected') {
          setConnected(true)
        } else if (data.type === 'status') {
          setStatus(data.status || null)
          if (data.error) setError(data.error)
          if (data.progress !== undefined) setProgress(data.progress)
          if (data.status === 'PROCESSING') setError(null)
        } else if (data.type === 'progress') {
          setProgress(data.progress || 0)
          if (data.message) setMessage(data.message)
        }
      } catch (e) {
        // Ignore parse errors
      }
    }

    es.onerror = () => {
      setConnected(false)
      // SSE will auto-reconnect
    }

    return () => {
      es.close()
      eventSourceRef.current = null
    }
  }, [taskId])

  const reset = useCallback(() => {
    setStatus(null)
    setProgress(0)
    setError(null)
    setMessage(null)
    setConnected(false)
  }, [])

  return { status, progress, error, message, connected, reset }
}
