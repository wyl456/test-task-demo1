import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import prisma from '@/lib/db'
import { createTask, executeTask, updateTaskProgress } from '@/lib/task-manager'
import { hashBuffer, saveUploadedFile } from '@/lib/server-utils'
import { transcribeAudio } from '@/lib/ai/asr'
import { segmentText } from '@/lib/ai/segmenter'

const TextSubmitSchema = z.object({
  text: z.string().min(1, '字幕文本不能为空').max(50000, '文本长度不能超过50000字'),
})

const ALLOWED_AUDIO_TYPES = [
  'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav',
  'video/mp4', 'video/webm', 'video/x-msvideo',
] as const

const ALLOWED_EXTENSIONS = ['.mp3', '.mp4', '.wav', '.webm', '.avi', '.m4a', '.ogg']

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get('content-type') || ''

    // Text paste mode
    if (contentType.includes('application/json')) {
      const body = await request.json()
      const parsed = TextSubmitSchema.safeParse(body)

      if (!parsed.success) {
        const firstError = parsed.error.flatten().fieldErrors.text?.[0] || '输入无效'
        return NextResponse.json({ error: firstError }, { status: 400 })
      }

      const { text } = parsed.data

      const taskId = await createTask('SEGMENT', { type: 'text', length: text.length })

      // Execute segmentation asynchronously
      executeTask(taskId, async (progressCb) => {
        progressCb(10, '正在分析字幕内容...')

        const segments = await segmentText(text.trim())

        progressCb(50, '正在保存分段结果...')

        // Save subtitle + segments to DB
        const subtitle = await prisma.subtitle.create({
          data: {
            taskId,
            rawText: text.trim(),
          },
        })

        for (let i = 0; i < segments.length; i++) {
          const seg = segments[i]
          await prisma.subtitleSegment.create({
            data: {
              subtitleId: subtitle.id,
              index: i,
              text: seg.text,
              keywords: JSON.stringify(seg.keywords),
              topic: seg.topic || null,
            },
          })
        }

        progressCb(100, '分段完成')
      }).catch(console.error)

      return NextResponse.json({ taskId, type: 'SEGMENT', status: 'PENDING' })
    }

    // File upload mode (multipart/form-data)
    const formData = await request.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({ error: '请上传文件或粘贴字幕文本' }, { status: 400 })
    }

    // Validate file extension
    const ext = '.' + file.name.split('.').pop()?.toLowerCase()
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return NextResponse.json({
        error: `不支持的文件格式: ${ext}，支持: ${ALLOWED_EXTENSIONS.join(', ')}`,
      }, { status: 400 })
    }

    // 50MB limit
    const MAX_SIZE = 50 * 1024 * 1024
    if (file.size > MAX_SIZE) {
      return NextResponse.json({
        error: `文件过大（${(file.size / 1024 / 1024).toFixed(1)}MB），最大支持 50MB`,
      }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const hash = hashBuffer(buffer)
    const fileName = file.name

    // Check for duplicate (same file already processed)
    const existingTask = await prisma.task.findFirst({
      where: { inputHash: hash, status: 'COMPLETED', type: 'ASR' },
      include: { subtitle: true },
    })

    if (existingTask && existingTask.subtitle) {
      // Return existing result directly
      return NextResponse.json({
        taskId: existingTask.id,
        type: 'ASR',
        status: 'COMPLETED',
        subtitleId: existingTask.subtitle.id,
        cached: true,
      })
    }

    // Save file
    const { fileUrl } = await saveUploadedFile(buffer, fileName)

    const taskId = await createTask('ASR', {
      type: 'file',
      fileName,
      fileUrl,
      hash,
      size: buffer.length,
    })

    // Execute ASR + segmentation asynchronously
    executeTask(taskId, async (progressCb) => {
      progressCb(10, '正在语音识别...')

      const asrResult = await transcribeAudio(buffer, fileName)

      progressCb(50, '正在语义分段...')

      const segments = await segmentText(asrResult.text)

      progressCb(70, '正在保存结果...')

      // Update task with output
      await prisma.task.update({
        where: { id: taskId },
        data: {
          inputHash: hash,
          output: JSON.stringify({ asrText: asrResult.text, segmentCount: segments.length }),
        },
      })

      // Save subtitle + segments
      const subtitle = await prisma.subtitle.create({
        data: {
          taskId,
          rawText: asrResult.text,
        },
      })

      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i]
        await prisma.subtitleSegment.create({
          data: {
            subtitleId: subtitle.id,
            index: i,
            text: seg.text,
            keywords: JSON.stringify(seg.keywords),
            topic: seg.topic || null,
          },
        })
      }

      progressCb(100, '处理完成')
    }).catch(console.error)

    return NextResponse.json({ taskId, type: 'ASR', status: 'PENDING' })
  } catch (error: any) {
    console.error('[Tasks API] Error:', error)
    return NextResponse.json({ error: error.message || '处理失败' }, { status: 500 })
  }
}

export async function GET() {
  try {
    const tasks = await prisma.task.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        subtitle: {
          select: { id: true },
        },
      },
    })

    return NextResponse.json(tasks.map(t => ({
      id: t.id,
      type: t.type,
      status: t.status,
      progress: t.progress,
      error: t.error,
      subtitleId: t.subtitle?.id || null,
      input: t.input,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    })))
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
