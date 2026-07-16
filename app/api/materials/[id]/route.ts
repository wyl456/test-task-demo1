import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const material = await prisma.material.findUnique({
      where: { id: params.id },
    })

    if (!material) {
      return NextResponse.json({ error: '素材不存在' }, { status: 404 })
    }

    return NextResponse.json({
      id: material.id,
      name: material.name,
      type: material.type,
      fileUrl: material.fileUrl,
      tags: JSON.parse(material.tags || '[]'),
      keywords: JSON.parse(material.keywords || '[]'),
      createdAt: material.createdAt,
      updatedAt: material.updatedAt,
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json()
    const { name, tags, keywords } = body

    const updateData: Record<string, unknown> = {}
    if (name !== undefined) updateData.name = name
    if (tags !== undefined) updateData.tags = JSON.stringify(tags)
    if (keywords !== undefined) updateData.keywords = JSON.stringify(keywords)

    const material = await prisma.material.update({
      where: { id: params.id },
      data: updateData,
    })

    return NextResponse.json({
      id: material.id,
      name: material.name,
      type: material.type,
      fileUrl: material.fileUrl,
      tags: JSON.parse(material.tags || '[]'),
      keywords: JSON.parse(material.keywords || '[]'),
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const existing = await prisma.material.findUnique({ where: { id: params.id } })
    if (!existing) {
      return NextResponse.json({ error: '素材不存在' }, { status: 404 })
    }

    // Clean up references: remove pickedMaterialId from segments that reference this material
    await prisma.subtitleSegment.updateMany({
      where: { pickedMaterialId: params.id },
      data: { pickedMaterialId: null },
    })

    // MatchResult will be cascade-deleted; we're good
    await prisma.material.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
