'use client'
import { useState, useCallback } from 'react'

interface TaskInfo {
  taskId: string | null
  subtitleId: string | null
  type: string | null
  status: string | null
}

export function useTask() {
  const [taskInfo, setTaskInfo] = useState<TaskInfo>({
    taskId: null,
    subtitleId: null,
    type: null,
    status: null,
  })

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const submitText = useCallback(async (text: string) => {
    setIsSubmitting(true)
    setSubmitError(null)

    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '提交失败')

      setTaskInfo({
        taskId: data.taskId,
        subtitleId: data.subtitleId || null,
        type: data.type,
        status: data.status,
      })

      return data.taskId
    } catch (error: any) {
      setSubmitError(error.message)
      throw error
    } finally {
      setIsSubmitting(false)
    }
  }, [])

  const submitFile = useCallback(async (file: File) => {
    setIsSubmitting(true)
    setSubmitError(null)

    try {
      const formData = new FormData()
      formData.append('file', file)

      const res = await fetch('/api/tasks', {
        method: 'POST',
        body: formData,
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '上传失败')

      setTaskInfo({
        taskId: data.taskId,
        subtitleId: data.subtitleId || null,
        type: data.type,
        status: data.status,
      })

      return data.taskId
    } catch (error: any) {
      setSubmitError(error.message)
      throw error
    } finally {
      setIsSubmitting(false)
    }
  }, [])

  const retryTask = useCallback(async (taskId: string) => {
    setIsSubmitting(true)
    setSubmitError(null)

    try {
      const res = await fetch(`/api/tasks/${taskId}`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '重试失败')
      return true
    } catch (error: any) {
      setSubmitError(error.message)
      throw error
    } finally {
      setIsSubmitting(false)
    }
  }, [])

  const reset = useCallback(() => {
    setTaskInfo({ taskId: null, subtitleId: null, type: null, status: null })
    setSubmitError(null)
  }, [])

  return {
    ...taskInfo,
    isSubmitting,
    submitError,
    submitText,
    submitFile,
    retryTask,
    reset,
    setTaskInfo,
  }
}
