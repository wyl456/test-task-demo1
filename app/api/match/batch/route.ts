import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { createTask, executeTask } from '@/lib/task-manager'
import { matchSegment, getEmbedding } from '@/lib/ai/matcher'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { subtitleId } = body

    if (!subtitleId) {
      return NextResponse.json({ error: 'subtitleId 不能为空' }, { status: 400 })
    }

    // Check materials exist before starting
    const materialCount = await prisma.material.count()
    if (materialCount === 0) {
      return NextResponse.json({ error: '素材库为空，请先在「素材库」页面上传素材' }, { status: 400 })
    }

    const subtitle = await prisma.subtitle.findUnique({
      where: { id: subtitleId },
      include: {
        segments: { orderBy: { index: 'asc' } },
      },
    })

    if (!subtitle) {
      return NextResponse.json({ error: '字幕不存在' }, { status: 404 })
    }

    const totalSegments = subtitle.segments.length

    // Create a match task
    const taskId = await createTask('MATCH', { subtitleId, segmentCount: totalSegments })

    // Execute matching asynchronously
    executeTask(taskId, async (progressCb, signal) => {
      for (let i = 0; i < subtitle.segments.length; i++) {
        if (signal.aborted) throw new Error('任务已取消')

        const seg = subtitle.segments[i]
        const segmentKeywords: string[] = JSON.parse(seg.keywords || '[]')

        progressCb(
          Math.round((i / totalSegments) * 100),
          `正在匹配第 ${i + 1}/${totalSegments} 个片段...`
        )

        // Delete existing matches for this segment
        await prisma.matchResult.deleteMany({
          where: { segmentId: seg.id },
        })

        // Match segment against all materials
        const candidates = await matchSegment(
          seg.text,
          segmentKeywords,
          seg.topic
        )

        // Save match results
        for (const candidate of candidates) {
          await prisma.matchResult.create({
            data: {
              segmentId: seg.id,
              materialId: candidate.materialId,
              score: candidate.score,
              matchKeywords: JSON.stringify(candidate.matchKeywords),
              reason: candidate.reason,
              isPicked: false,
            },
          })
        }

        // If no candidates found by AI, create placeholder matches
        if (candidates.length === 0) {
          const allMaterials = await prisma.material.findMany({ take: 5 })
          for (const mat of allMaterials) {
            await prisma.matchResult.create({
              data: {
                segmentId: seg.id,
                materialId: mat.id,
                score: 1,
                matchKeywords: '[]',
                reason: '请手动选择合适素材',
                isPicked: false,
              },
            })
          }
        }
      }

      // Compute embeddings for all materials in background (for next time)
      const materials = await prisma.material.findMany({ where: { embedding: null } })
      for (const mat of materials) {
        try {
          const textToEmbed = `${mat.name} ${JSON.parse(mat.tags || '[]').join(' ')} ${JSON.parse(mat.keywords || '[]').join(' ')}`
          const embedding = await getEmbedding(textToEmbed)
          await prisma.material.update({
            where: { id: mat.id },
            data: { embedding: JSON.stringify(embedding) },
          })
        } catch (e) {
          // Non-critical, continue
        }
      }

      progressCb(100, '匹配完成')
    }).catch(console.error)

    return NextResponse.json({ taskId, status: 'PENDING' })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
