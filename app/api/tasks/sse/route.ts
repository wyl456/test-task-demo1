import { NextRequest } from 'next/server'
import { getTaskSSE } from '@/lib/task-manager'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const taskId = searchParams.get('taskId')

  if (!taskId) {
    return new Response('taskId required', { status: 400 })
  }

  const stream = getTaskSSE(taskId)

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}
