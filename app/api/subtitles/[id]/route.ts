import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const subtitle = await prisma.subtitle.findUnique({
      where: { id: params.id },
      include: {
        segments: {
          orderBy: { index: 'asc' },
          include: {
            matches: {
              include: {
                material: true,
              },
              orderBy: { score: 'desc' },
            },
          },
        },
        task: {
          select: { id: true, status: true, progress: true, error: true },
        },
      },
    })

    if (!subtitle) {
      return NextResponse.json({ error: '字幕不存在' }, { status: 404 })
    }

    // Parse JSON strings
    const result = {
      id: subtitle.id,
      taskId: subtitle.taskId,
      rawText: subtitle.rawText,
      task: subtitle.task,
      createdAt: subtitle.createdAt,
      segments: subtitle.segments.map(seg => ({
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
    }

    return NextResponse.json(result)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
