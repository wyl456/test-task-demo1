import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'

export async function PUT(
  request: NextRequest,
  { params }: { params: { matchId: string } }
) {
  try {
    const body = await request.json()
    const { materialId, isPicked } = body

    // Update the specific match result
    const match = await prisma.matchResult.update({
      where: { id: params.matchId },
      data: {
        materialId: materialId || undefined,
        isPicked: isPicked !== undefined ? isPicked : true,
      },
    })

    // If picking this match, update the segment's pickedMaterialId
    if (isPicked === true || isPicked === undefined) {
      await prisma.matchResult.updateMany({
        where: { segmentId: match.segmentId, id: { not: params.matchId } },
        data: { isPicked: false },
      })

      await prisma.subtitleSegment.update({
        where: { id: match.segmentId },
        data: { pickedMaterialId: match.materialId },
      })
    }

    return NextResponse.json({
      id: match.id,
      materialId: match.materialId,
      score: match.score,
      reason: match.reason,
      isPicked: match.isPicked,
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
