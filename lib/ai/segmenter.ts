import { getAnthropicClient } from './client'
import { logAiCall } from './audit'

export interface Segment {
  text: string
  keywords: string[]
  topic?: string
}

export async function segmentText(rawText: string): Promise<Segment[]> {
  const client = getAnthropicClient()

  if (!client) {
    return ruleBasedSegment(rawText)
  }

  const inputHash = await hashString(rawText)
  const startTime = Date.now()

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      system: `你是一个专业的字幕分析助手。你的任务是将字幕文本按语义切分成多个片段，并为每个片段提取关键词。

规则：
1. 按语义完整性和主题切换来切分，不要按标点符号机械切分
2. 每个片段应该是1-3句话，表达一个相对完整的子主题
3. 为每个片段提取3-5个关键词
4. 为每个片段标注一个主题（如：开场、产品介绍、技术讲解、总结等）
5. 保持原文内容不变，只做切分

返回严格的JSON数组格式（不要包含markdown代码块标记）：
[{"text": "片段原文", "keywords": ["关键词1", "关键词2"], "topic": "主题"}]`,
      messages: [{ role: 'user', content: rawText }],
    })

    const content = response.content[0]
    if (content.type !== 'text') {
      throw new Error('Unexpected response type')
    }

    const latency = Date.now() - startTime
    await logAiCall({
      model: 'claude-sonnet-4-20250514',
      inputHash,
      inputPreview: rawText.slice(0, 200),
      output: content.text,
      tokens: response.usage?.output_tokens,
      latency,
      success: true,
    })

    // Parse JSON, handling possible markdown code blocks
    let jsonStr = content.text.trim()
    if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '')
    }
    return JSON.parse(jsonStr) as Segment[]
  } catch (error: any) {
    console.error('[Segmenter] AI segmentation failed:', error.message)

    const latency = Date.now() - startTime
    await logAiCall({
      model: 'claude-sonnet-4-20250514',
      inputHash,
      inputPreview: rawText.slice(0, 200),
      latency,
      success: false,
      error: error.message,
    })

    console.log('[Segmenter] Falling back to rule-based segmentation')
    return ruleBasedSegment(rawText)
  }
}

function ruleBasedSegment(rawText: string): Segment[] {
  // Split by sentence-ending punctuation or double newlines
  const chunks = rawText
    .split(/(?<=[。！？\n\n])/g)
    .map(s => s.trim())
    .filter(s => s.length > 0)

  // Merge very short chunks and split very long ones
  const segments: Segment[] = []
  let buffer = ''

  for (const chunk of chunks) {
    buffer += chunk
    if (buffer.length >= 30 || chunks.indexOf(chunk) === chunks.length - 1) {
      if (buffer.trim()) {
        segments.push({
          text: buffer.trim(),
          keywords: extractKeywords(buffer.trim()),
          topic: guessTopic(buffer.trim()),
        })
      }
      buffer = ''
    }
  }

  return segments.length > 0 ? segments : [{ text: rawText, keywords: [], topic: '未分类' }]
}

function extractKeywords(text: string): string[] {
  // Simple keyword extraction based on common Chinese words
  const keywordDict: Record<string, string[]> = {
    'AI|人工智能|智能': ['AI', '人工智能'],
    '视频|制作|剪辑': ['视频', '制作'],
    '字幕|语音|识别': ['字幕', '语音识别'],
    '素材|图片|画面': ['素材', '图片'],
    '科技|技术': ['科技', '技术'],
    '效率|工作|时间': ['效率', '工作'],
    '创作|创意|制作': ['创作', '创意'],
    '自然|风景|环境': ['自然', '风景'],
  }

  const found: string[] = []
  for (const [pattern, kws] of Object.entries(keywordDict)) {
    if (new RegExp(pattern).test(text)) {
      found.push(...kws)
    }
  }
  return [...new Set(found)].slice(0, 5)
}

function guessTopic(text: string): string {
  if (text.includes('欢迎') || text.includes('大家好') || text.includes('今天')) return '开场'
  if (text.includes('首先') || text.includes('第一')) return '要点一'
  if (text.includes('其次') || text.includes('第二') || text.includes('另外')) return '要点二'
  if (text.includes('最后') || text.includes('总结') || text.includes('感谢')) return '总结'
  return '内容'
}

async function hashString(input: string): Promise<string> {
  const { createHash } = await import('crypto')
  return createHash('sha256').update(input).digest('hex').slice(0, 16)
}
