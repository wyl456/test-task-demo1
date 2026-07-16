import { createHash } from 'crypto'
import { writeFile, mkdir } from 'fs/promises'
import { join } from 'path'

/**
 * Compute SHA-256 hash of input for deduplication.
 */
export function hashInput(input: string): string {
  return createHash('sha256').update(input).digest('hex')
}

/**
 * Compute SHA-256 hash of a buffer (for files).
 */
export function hashBuffer(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex')
}

/**
 * Save an uploaded file buffer to disk and return the public URL.
 */
export async function saveUploadedFile(
  buffer: Buffer,
  fileName: string,
  subDir: string = 'uploads'
): Promise<{ fileUrl: string; filePath: string }> {
  const uploadDir = join(process.cwd(), 'public', subDir)

  await mkdir(uploadDir, { recursive: true })

  const timestamp = Date.now()
  const safeName = fileName.replace(/[^a-zA-Z0-9.\-_]/g, '_')
  const uniqueName = `${timestamp}_${safeName}`
  const filePath = join(uploadDir, uniqueName)

  await writeFile(filePath, buffer)

  return {
    fileUrl: `/${subDir}/${uniqueName}`,
    filePath,
  }
}
