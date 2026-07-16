import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { cancelTask, executeTask } from '@/lib/task-manager'
import { segmentText } from '@/lib/ai/segmenter'
import { transcribeAudio } from '@/lib/ai/asr'
import { readFileSync } from 'fs'
import { join } from 'path'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const task = await prisma.task.findUnique({
      where: { id: params.id },
      include: {
        subtitle: {
          select: { id: true },
        },
      },
    })

    if (!task) {
      return NextResponse.json({ error: '任务不存在' }, { status: 404 })
    }

    return NextResponse.json({
      id: task.id,
      type: task.type,
      status: task.status,
      progress: task.progress,
      error: task.error,
      subtitleId: task.subtitle?.id || null,
      input: task.input,
      output: task.output,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const task = await prisma.task.findUnique({
      where: { id: params.id },
    })

    if (!task) {
      return NextResponse.json({ error: '任务不存在' }, { status: 404 })
    }

    if (task.status === 'PROCESSING') {
      // Cancel the in-progress task and wait for it to finish rolling back
      cancelTask(params.id)
      // Poll until the task is no longer PROCESSING (cancelled → FAILED)
      for (let i = 0; i < 30; i++) {
        await new Promise(resolve => setTimeout(resolve, 200))
        const current = await prisma.task.findUnique({ where: { id: params.id } })
        if (current?.status !== 'PROCESSING') break
      }
      // Force-reset if still stuck
      const stillRunning = await prisma.task.findUnique({ where: { id: params.id } })
      if (stillRunning?.status === 'PROCESSING') {
        await prisma.task.update({
          where: { id: params.id },
          data: { status: 'FAILED', error: '任务被中断后重试', progress: 0 },
        })
      }
    }

    // Reset task status
    await prisma.task.update({
      where: { id: params.id },
      data: { status: 'PENDING', progress: 0, error: null },
    })

    const input = JSON.parse(task.input || '{}')

    // Re-execute based on task type
    if (task.type === 'SEGMENT') {
      // Find associated subtitle
      const subtitle = await prisma.subtitle.findUnique({
        where: { taskId: params.id },
      })

      if (!subtitle) {
        return NextResponse.json({ error: '字幕数据丢失' }, { status: 400 })
      }

      // Delete existing segments
      await prisma.subtitleSegment.deleteMany({
        where: { subtitleId: subtitle.id },
      })

      executeTask(params.id, async (progressCb) => {
        progressCb(10, '正在重新分析字幕...')
        const segments = await segmentText(subtitle.rawText)

        progressCb(50, '正在保存分段结果...')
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
        progressCb(100, '重新分段完成')
      }).catch(console.error)
    } else if (task.type === 'ASR') {
      // Re-run ASR
      executeTask(params.id, async (progressCb) => {
        const fileName = input.fileName
        const fileUrl = input.fileUrl
        if (!fileUrl) throw new Error('文件已丢失，请重新上传')

        const filePath = join(process.cwd(), 'public', fileUrl)
        const buffer = readFileSync(filePath)

        progressCb(10, '正在重新语音识别...')
        const asrResult = await transcribeAudio(buffer, fileName)

        progressCb(50, '正在语义分段...')
        const segments = await segmentText(asrResult.text)

        // Delete existing subtitle + segments
        const oldSubtitle = await prisma.subtitle.findUnique({ where: { taskId: params.id } })
        if (oldSubtitle) {
          await prisma.subtitleSegment.deleteMany({ where: { subtitleId: oldSubtitle.id } })
          await prisma.subtitle.delete({ where: { id: oldSubtitle.id } })
        }

        // Save new
        const subtitle = await prisma.subtitle.create({
          data: { taskId: params.id, rawText: asrResult.text },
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

        await prisma.task.update({
          where: { id: params.id },
          data: {
            output: JSON.stringify({ asrText: asrResult.text, segmentCount: segments.length }),
          },
        })

        progressCb(100, '重新处理完成')
      }).catch(console.error)
    }

    return NextResponse.json({ success: true, taskId: params.id })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
