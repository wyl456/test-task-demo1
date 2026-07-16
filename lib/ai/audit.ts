import prisma from '@/lib/db'

export interface AuditLogEntry {
  model: string
  inputHash: string
  inputPreview?: string
  output?: string
  tokens?: number
  latency?: number
  success: boolean
  error?: string
}

export async function logAiCall(entry: AuditLogEntry) {
  try {
    await prisma.aiAuditLog.create({
      data: {
        model: entry.model,
        inputHash: entry.inputHash,
        inputPreview: entry.inputPreview || '',
        output: entry.output || null,
        tokens: entry.tokens || null,
        latency: entry.latency || null,
        success: entry.success,
        error: entry.error || null,
      },
    })
  } catch (e) {
    console.error('[Audit] Failed to log AI call:', e)
  }
}
