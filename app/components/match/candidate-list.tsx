'use client'
import { CandidateCard } from './candidate-card'

interface MatchItem {
  id: string
  materialId: string
  material: {
    id: string
    name: string
    type: string
    fileUrl: string
    tags: string[]
    keywords: string[]
  }
  score: number
  matchKeywords: string[]
  reason: string
  isPicked: boolean
}

interface CandidateListProps {
  matches: MatchItem[]
  onSelect?: (matchId: string, materialId: string) => void
}

export function CandidateList({ matches, onSelect }: CandidateListProps) {
  // Show picked match first, then top 3 by score
  const picked = matches.filter(m => m.isPicked)
  const unpicked = matches.filter(m => !m.isPicked).slice(0, 3)

  const displayMatches = [...picked, ...unpicked]

  if (displayMatches.length === 0) {
    return (
      <div className="text-xs text-muted-foreground py-2">
        暂无匹配素材，请点击"智能匹配素材"
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground font-medium">
        推荐素材 ({displayMatches.length} 个候选)
      </p>
      {displayMatches.map((match) => (
        <CandidateCard
          key={match.id}
          match={match}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}
