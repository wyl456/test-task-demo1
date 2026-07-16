import { getAnthropicClient } from './client'

export interface AutoTagResult {
  tags: string[]
  keywords: string[]
}

export async function autoTagMaterial(name: string): Promise<AutoTagResult> {
  const client = getAnthropicClient()

  if (!client) {
    // Rule-based fallback
    return ruleBasedTag(name)
  }

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 256,
      messages: [{
        role: 'user',
        content: `请为以下素材生成标签和关键词。

素材名称: "${name}"

返回严格的JSON格式（不要包含markdown代码块标记）：
{"tags": ["标签1", "标签2", "标签3"], "keywords": ["关键词1", "关键词2", "关键词3", "关键词4", "关键词5"]}

标签是宽泛的分类（如：自然、科技、商务、生活、城市、抽象）
关键词是具体的描述词汇（如：山峰、电脑、咖啡、会议）`,
      }],
    })

    const content = response.content[0]
    if (content.type !== 'text') throw new Error('Unexpected response type')

    let jsonStr = content.text.trim()
    if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '')
    }
    return JSON.parse(jsonStr)
  } catch (error: any) {
    console.error('[Tagger] AI tagging failed:', error.message)
    return ruleBasedTag(name)
  }
}

function ruleBasedTag(name: string): AutoTagResult {
  const mapping: Record<string, { tags: string[]; keywords: string[] }> = {
    '山': { tags: ['自然', '风景'], keywords: ['山', '自然', '户外', '风景', '登山'] },
    '海': { tags: ['自然', '风景'], keywords: ['海', '度假', '放松', '日落', '沙滩'] },
    '森林': { tags: ['自然', '风景'], keywords: ['森林', '自然', '树木', '绿色', '户外'] },
    '办公': { tags: ['商务', '城市'], keywords: ['办公', '工作', '商务', '会议', '职业'] },
    '会议': { tags: ['商务', '城市'], keywords: ['会议', '商务', '团队', '企业', '协作'] },
    '电脑': { tags: ['科技', '数码'], keywords: ['电脑', '科技', '编程', '数字', '工作'] },
    '手机': { tags: ['科技', '数码'], keywords: ['手机', '科技', '通讯', '智能', '应用'] },
    '咖啡': { tags: ['生活', '日常'], keywords: ['咖啡', '休闲', '早晨', '生活', '放松'] },
    '通勤': { tags: ['生活', '日常'], keywords: ['通勤', '城市', '交通', '上班', '日常'] },
    '成长': { tags: ['抽象', '概念'], keywords: ['成长', '成功', '目标', '进步', '未来'] },
  }

  for (const [key, value] of Object.entries(mapping)) {
    if (name.includes(key)) return value
  }

  return { tags: ['其他'], keywords: [name] }
}
