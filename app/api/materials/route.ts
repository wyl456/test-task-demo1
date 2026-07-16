import { NextRequest, NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
import prisma from '@/lib/db'
import { saveUploadedFile } from '@/lib/server-utils'
import { autoTagMaterial } from '@/lib/ai/tagger'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const q = searchParams.get('q') || ''
    const type = searchParams.get('type') || ''

    const where: Prisma.MaterialWhereInput = {}

    if (type && (type === 'IMAGE' || type === 'VIDEO')) {
      where.type = type
    }

    let materials = await prisma.material.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    })

    // Filter by search query (client-side since SQLite)
    if (q) {
      const lowerQ = q.toLowerCase()
      materials = materials.filter(m => {
        const name = m.name.toLowerCase()
        const tags = JSON.parse(m.tags || '[]').join(' ').toLowerCase()
        const keywords = JSON.parse(m.keywords || '[]').join(' ').toLowerCase()
        return name.includes(lowerQ) || tags.includes(lowerQ) || keywords.includes(lowerQ)
      })
    }

    return NextResponse.json(materials.map(m => ({
      id: m.id,
      name: m.name,
      type: m.type,
      fileUrl: m.fileUrl,
      tags: JSON.parse(m.tags || '[]'),
      keywords: JSON.parse(m.keywords || '[]'),
      createdAt: m.createdAt,
    })))
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get('content-type') || ''

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData()
      const file = formData.get('file') as File | null
      const name = formData.get('name') as string || (file?.name || '未命名素材')
      const tags = formData.get('tags') as string || ''

      if (!file) {
        return NextResponse.json({ error: '请上传文件' }, { status: 400 })
      }

      const buffer = Buffer.from(await file.arrayBuffer())
      const { fileUrl } = await saveUploadedFile(buffer, file.name, 'materials')

      // Auto-generate tags if not provided
      let tagsArray: string[] = tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : []
      let keywords: string[] = []

      if (tagsArray.length === 0) {
        const autoResult = await autoTagMaterial(name)
        tagsArray = autoResult.tags
        keywords = autoResult.keywords
      }

      const material = await prisma.material.create({
        data: {
          name,
          type: file.type.startsWith('video/') ? 'VIDEO' : 'IMAGE',
          fileUrl,
          tags: JSON.stringify(tagsArray),
          keywords: JSON.stringify(keywords),
        },
      })

      return NextResponse.json({
        id: material.id,
        name: material.name,
        type: material.type,
        fileUrl: material.fileUrl,
        tags: tagsArray,
        keywords,
      })
    } else {
      // JSON mode: create material with external URL or placeholder
      const body = await request.json()
      const { name, fileUrl, type = 'IMAGE' } = body

      if (!name) {
        return NextResponse.json({ error: '素材名称不能为空' }, { status: 400 })
      }

      const autoResult = await autoTagMaterial(name)

      const material = await prisma.material.create({
        data: {
          name,
          type,
          fileUrl: fileUrl || `https://placehold.co/600x400?text=${encodeURIComponent(name)}`,
          tags: JSON.stringify(autoResult.tags),
          keywords: JSON.stringify(autoResult.keywords),
        },
      })

      return NextResponse.json({
        id: material.id,
        name: material.name,
        type: material.type,
        fileUrl: material.fileUrl,
        tags: autoResult.tags,
        keywords: autoResult.keywords,
      })
    }
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
