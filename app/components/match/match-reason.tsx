'use client'
import { Lightbulb, Tag } from 'lucide-react'

interface MatchReasonProps {
  reason: string
  matchKeywords: string[]
  score: number
  tier?: string
}

const tierLabels: Record<string, string> = {
  llm: 'AI 语义匹配',
  embedding: '向量相似度',
  keyword: '关键词匹配',
  rule: '规则匹配',
}

export function MatchReason({ reason, matchKeywords, score, tier }: MatchReasonProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1">
          <span className="text-xs font-medium">匹配度</span>
          <span className={`text-xs font-bold ${score >= 7 ? 'text-green-500' : score >= 4 ? 'text-yellow-500' : 'text-muted-foreground'}`}>
            {score}/10
          </span>
        </div>
        {tier && (
          <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
            {tierLabels[tier] || tier}
          </span>
        )}
      </div>

      <div className="flex items-start gap-1.5">
        <Lightbulb className="h-3 w-3 text-yellow-500 mt-0.5 shrink-0" />
        <p className="text-xs text-muted-foreground leading-relaxed">{reason}</p>
      </div>

      {matchKeywords.length > 0 && (
        <div className="flex items-start gap-1.5">
          <Tag className="h-3 w-3 text-blue-500 mt-0.5 shrink-0" />
          <div className="flex flex-wrap gap-1">
            {matchKeywords.map((kw) => (
              <span key={kw} className="text-xs bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded dark:bg-blue-900/30 dark:text-blue-300">
                {kw}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
