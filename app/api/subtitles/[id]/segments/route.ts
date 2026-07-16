import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json()
    const { segments } = body

    if (!Array.isArray(segments)) {
      return NextResponse.json({ error: 'segments 必须是数组' }, { status: 400 })
    }

    // Verify subtitle exists
    const subtitle = await prisma.subtitle.findUnique({
      where: { id: params.id },
    })

    if (!subtitle) {
      return NextResponse.json({ error: '字幕不存在' }, { status: 404 })
    }

    // Update each segment
    for (const seg of segments) {
      const updateData: Record<string, unknown> = {}

      if (typeof seg.index === 'number') updateData.index = seg.index
      if (typeof seg.text === 'string') updateData.text = seg.text
      if (seg.keywords !== undefined) updateData.keywords = JSON.stringify(seg.keywords)
      if (seg.topic !== undefined) updateData.topic = seg.topic
      if (seg.pickedMaterialId !== undefined) {
        updateData.pickedMaterialId = seg.pickedMaterialId || null
      }

      if (Object.keys(updateData).length > 0) {
        await prisma.subtitleSegment.update({
          where: { id: seg.id },
          data: updateData,
        })

        // If picking a material, update MatchResult
        if (seg.pickedMaterialId) {
          // Unpick all matches for this segment
          await prisma.matchResult.updateMany({
            where: { segmentId: seg.id },
            data: { isPicked: false },
          })
          // Pick the selected one (create or update)
          const existing = await prisma.matchResult.findFirst({
            where: { segmentId: seg.id, materialId: seg.pickedMaterialId },
          })
          if (existing) {
            await prisma.matchResult.update({
              where: { id: existing.id },
              data: { isPicked: true },
            })
          } else {
            await prisma.matchResult.create({
              data: {
                segmentId: seg.id,
                materialId: seg.pickedMaterialId,
                score: 10,
                reason: '人工选择',
                matchKeywords: '[]',
                isPicked: true,
              },
            })
          }
        } else if (seg.pickedMaterialId === null) {
          await prisma.matchResult.updateMany({
            where: { segmentId: seg.id },
            data: { isPicked: false },
          })
        }
      }
    }

    // Return updated subtitle
    const updated = await prisma.subtitle.findUnique({
      where: { id: params.id },
      include: {
        segments: {
          orderBy: { index: 'asc' },
          include: {
            matches: {
              include: { material: true },
              orderBy: [{ isPicked: 'desc' }, { score: 'desc' }],
            },
          },
        },
      },
    })

    if (!updated) {
      return NextResponse.json({ error: '更新失败' }, { status: 500 })
    }

    return NextResponse.json({
      segments: updated.segments.map(seg => ({
        id: seg.id,
        index: seg.index,
        text: seg.text,
        keywords: JSON.parse(seg.keywords || '[]'),
        topic: seg.topic,
        pickedMaterialId: seg.pickedMaterialId,
        matches: seg.matches.map(m => ({
          id: m.id,
          materialId: m.materialId,
          material: {
            id: m.material.id,
            name: m.material.name,
            type: m.material.type,
            fileUrl: m.material.fileUrl,
            tags: JSON.parse(m.material.tags || '[]'),
            keywords: JSON.parse(m.material.keywords || '[]'),
          },
          score: m.score,
          matchKeywords: JSON.parse(m.matchKeywords || '[]'),
          reason: m.reason,
          isPicked: m.isPicked,
        })),
      })),
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
