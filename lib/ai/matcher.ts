import { getAnthropicClient } from './client'
import { getEmbedding, cosineSimilarity } from './embedding'
import { logAiCall } from './audit'
import prisma from '@/lib/db'
import type { Material } from '@prisma/client'
import type Anthropic from '@anthropic-ai/sdk'

export interface MatchCandidate {
  materialId: string
  score: number
  reason: string
  matchKeywords: string[]
  tier: 'embedding' | 'keyword' | 'rule' | 'llm'
}

/**
 * Match a segment against all materials using 3-tier strategy:
 * Tier 1: Embedding similarity + LLM reranking (best)
 * Tier 2: Keyword overlap matching (fallback)
 * Tier 3: Rule-based topic mapping (last resort)
 */
export async function matchSegment(
  segmentText: string,
  segmentKeywords: string[],
  segmentTopic: string | null,
): Promise<MatchCandidate[]> {
  // Fetch all materials
  const materials = await prisma.material.findMany()

  if (materials.length === 0) {
    return []
  }

  const client = getAnthropicClient()

  // Try Tier 1: Embedding + LLM
  if (client) {
    try {
      return await embeddingMatch(segmentText, segmentKeywords, materials, client)
    } catch (error: any) {
      console.error('[Matcher] Tier 1 failed:', error.message)
    }
  }

  // Try Tier 2: Keyword overlap
  try {
    return keywordMatch(segmentText, segmentKeywords, materials)
  } catch (error: any) {
    console.error('[Matcher] Tier 2 failed:', error.message)
  }

  // Tier 3: Rule-based fallback
  return ruleBasedMatch(segmentText, segmentTopic, materials)
}

async function embeddingMatch(
  segmentText: string,
  segmentKeywords: string[],
  materials: Material[],
  client: Anthropic,
): Promise<MatchCandidate[]> {
  // Step 1: Compute embedding for segment
  const segmentEmbedding = await getEmbedding(segmentText)

  // Step 2: Ensure all materials have embeddings
  const scoredMaterials = await Promise.all(
    materials.map(async (m: Material) => {
      let embedding: number[]
      if (m.embedding) {
        embedding = JSON.parse(m.embedding)
      } else {
        const textToEmbed = `${m.name} ${JSON.parse(m.tags || '[]').join(' ')} ${JSON.parse(m.keywords || '[]').join(' ')}`
        embedding = await getEmbedding(textToEmbed)
        // Cache embedding in DB
        await prisma.material.update({
          where: { id: m.id },
          data: { embedding: JSON.stringify(embedding) },
        })
      }

      const similarity = cosineSimilarity(segmentEmbedding, embedding)
      return { material: m, similarity }
    })
  )

  // Step 3: Get top 5 by similarity
  const top5 = scoredMaterials
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5)

  // Step 4: LLM reranking + explanation
  const materialDescriptions = top5.map((m, i) =>
    `${i + 1}. ${m.material.name} - 标签: ${JSON.parse(m.material.tags || '[]').join(', ')} - 关键词: ${JSON.parse(m.material.keywords || '[]').join(', ')}`
  ).join('\n')

  const prompt = `你是一个视频素材匹配助手。给定以下字幕片段和候选素材，请为每个素材打分（1-10）并说明匹配理由。

字幕片段: "${segmentText}"
片段关键词: ${segmentKeywords.join(', ')}

候选素材:
${materialDescriptions}

请返回严格的JSON数组格式（不要包含markdown代码块标记），每个元素包含:
- materialIndex: 候选素材序号(1-5)
- score: 匹配分数(1-10)
- reason: 匹配理由（用中文，20-50字，说明为什么这个素材适合该字幕片段）
- matchKeywords: 匹配上的关键词数组

只返回分数>=3的素材，按分数降序排列。`

  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1024,
    messages: [{ role: 'user', content: prompt }],
  })

  const content = response.content[0]
  if (content.type !== 'text') throw new Error('Unexpected response type')

  let jsonStr = content.text.trim()
  if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '')
  }

  const rankings: Array<{ materialIndex: number; score: number; reason: string; matchKeywords: string[] }> = JSON.parse(jsonStr)

  return rankings.map(r => ({
    materialId: top5[r.materialIndex - 1].material.id,
    score: r.score,
    reason: r.reason,
    matchKeywords: r.matchKeywords,
    tier: 'llm' as const,
  }))
}

function keywordMatch(
  segmentText: string,
  segmentKeywords: string[],
  materials: Material[],
): MatchCandidate[] {
  const results: MatchCandidate[] = []

  for (const material of materials) {
    const materialKeywords: string[] = JSON.parse(material.keywords || '[]')
    const materialTags: string[] = JSON.parse(material.tags || '[]')
    const allMaterialWords = [...materialKeywords, ...materialTags, material.name]

    // Calculate keyword overlap
    const matchedKeywords: string[] = []
    for (const kw of segmentKeywords) {
      for (const mw of allMaterialWords) {
        if (mw.includes(kw) || kw.includes(mw)) {
          matchedKeywords.push(kw)
          break
        }
      }
    }

    // Also check if segment text contains material keywords
    for (const mkw of materialKeywords) {
      if (segmentText.includes(mkw) && !matchedKeywords.includes(mkw)) {
        matchedKeywords.push(mkw)
      }
    }

    if (matchedKeywords.length > 0) {
      const score = Math.min(10, matchedKeywords.length * 3)
      results.push({
        materialId: material.id,
        score,
        reason: `关键词匹配: ${matchedKeywords.join('、')}`,
        matchKeywords: [...new Set(matchedKeywords)],
        tier: 'keyword',
      })
    }
  }

  // If no keyword matches, add all with low score
  if (results.length === 0) {
    for (const material of materials) {
      results.push({
        materialId: material.id,
        score: 1,
        reason: '通用匹配（无特定关键词匹配）',
        matchKeywords: [],
        tier: 'keyword',
      })
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 5)
}

function ruleBasedMatch(
  segmentText: string,
  segmentTopic: string | null,
  materials: Material[],
): MatchCandidate[] {
  // Topic -> material tag mapping
  const topicMap: Record<string, string[]> = {
    '开场': ['生活', '日常', '商务'],
    '要点一': ['科技', '商务', '抽象'],
    '要点二': ['自然', '科技', '生活'],
    '总结': ['抽象', '生活', '自然'],
    '内容': ['科技', '商务', '生活'],
  }

  const preferredTags = topicMap[segmentTopic || ''] || ['生活', '科技', '自然']

  const results: MatchCandidate[] = materials.map((m: Material) => {
    const tags: string[] = JSON.parse(m.tags || '[]')
    const overlap = tags.filter(t => preferredTags.includes(t))
    const score = overlap.length > 0 ? overlap.length * 3 : 1

    return {
      materialId: m.id,
      score,
      reason: overlap.length > 0
        ? `主题匹配: 该片段主题为"${segmentTopic}"，素材标签包含 ${overlap.join('、')}`
        : '通用匹配',
      matchKeywords: overlap,
      tier: 'rule' as const,
    }
  })

  return results.sort((a, b) => b.score - a.score).slice(0, 5)
}

export { getEmbedding }
