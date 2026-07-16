import prisma from '@/lib/db'

type TaskType = 'ASR' | 'SEGMENT' | 'MATCH' | 'PREVIEW'
type TaskStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
type ProgressCallback = (progress: number, message?: string) => void

// In-memory SSE clients store: taskId → Set of controllers
const sseClients = new Map<string, Set<ReadableStreamController<Uint8Array>>>()

// In-memory running tasks for cancellation
const runningTasks = new Map<string, AbortController>()

export function getTaskSSE(taskId: string): ReadableStream {
  return new ReadableStream({
    start(controller) {
      if (!sseClients.has(taskId)) {
        sseClients.set(taskId, new Set())
      }
      sseClients.get(taskId)!.add(controller)

      // Send initial connection event
      const event = `data: ${JSON.stringify({ type: 'connected', taskId })}\n\n`
      controller.enqueue(new TextEncoder().encode(event))
    },
    cancel() {
      const clients = sseClients.get(taskId)
      if (clients) {
        clients.forEach(c => {
          try { c.close() } catch {}
        })
        sseClients.delete(taskId)
      }
    },
  })
}

function broadcast(taskId: string, data: Record<string, unknown>) {
  const clients = sseClients.get(taskId)
  if (!clients) return

  const event = `data: ${JSON.stringify(data)}\n\n`
  const encoded = new TextEncoder().encode(event)

  for (const controller of clients) {
    try {
      controller.enqueue(encoded)
    } catch {
      clients.delete(controller)
    }
  }
}

export async function createTask(type: TaskType, input: Record<string, unknown> = {}): Promise<string> {
  const task = await prisma.task.create({
    data: {
      type,
      status: 'PENDING',
      progress: 0,
      input: JSON.stringify(input),
    },
  })
  return task.id
}

export async function updateTaskStatus(taskId: string, status: TaskStatus, error?: string) {
  await prisma.task.update({
    where: { id: taskId },
    data: {
      status,
      error: error || null,
      ...(status === 'COMPLETED' ? { progress: 100 } : {}),
    },
  })

  broadcast(taskId, {
    type: 'status',
    status,
    error: error || null,
    progress: status === 'COMPLETED' ? 100 : undefined,
  })

  // Cleanup SSE clients on completion or failure
  if (status === 'COMPLETED' || status === 'FAILED') {
    setTimeout(() => {
      const clients = sseClients.get(taskId)
      if (clients) {
        clients.forEach(c => {
          try { c.close() } catch {}
        })
        sseClients.delete(taskId)
      }
      runningTasks.delete(taskId)
    }, 5000)
  }
}

export async function updateTaskProgress(taskId: string, progress: number, message?: string) {
  await prisma.task.update({
    where: { id: taskId },
    data: { progress: Math.min(99, Math.max(0, Math.round(progress))) },
  })

  broadcast(taskId, {
    type: 'progress',
    progress: Math.min(99, Math.max(0, Math.round(progress))),
    message: message || null,
  })
}

/**
 * Execute a task handler asynchronously, managing status and progress updates.
 */
export async function executeTask(
  taskId: string,
  handler: (progressCb: ProgressCallback, abortSignal: AbortSignal) => Promise<void>
): Promise<void> {
  const abortController = new AbortController()
  runningTasks.set(taskId, abortController)

  try {
    await updateTaskStatus(taskId, 'PROCESSING')
    await updateTaskProgress(taskId, 0)

    await handler(
      (progress: number, message?: string) => updateTaskProgress(taskId, progress, message),
      abortController.signal
    )

    await updateTaskStatus(taskId, 'COMPLETED')
  } catch (error: any) {
    console.error(`[TaskManager] Task ${taskId} failed:`, error.message)
    await updateTaskStatus(taskId, 'FAILED', error.message || '未知错误')
  } finally {
    runningTasks.delete(taskId)
  }
}

export function cancelTask(taskId: string): boolean {
  const controller = runningTasks.get(taskId)
  if (controller) {
    controller.abort()
    return true
  }
  return false
}

export function getRunningTaskIds(): string[] {
  return Array.from(runningTasks.keys())
}

// Helper: encode SSE event
export function encodeSSE(data: Record<string, unknown>): string {
  return `data: ${JSON.stringify(data)}\n\n`
}

/**
 * Recover stale tasks marked as PROCESSING after server restart.
 * Call once at application startup.
 */
export async function recoverStaleTasks(): Promise<number> {
  const stale = await prisma.task.findMany({
    where: { status: 'PROCESSING' },
  })
  for (const task of stale) {
    await updateTaskStatus(task.id, 'FAILED', '服务器重启，任务中断')
  }
  return stale.length
}
