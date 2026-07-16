'use client'
import { Check, Image as ImageIcon, Video } from 'lucide-react'
import { Card, CardContent } from '@/app/components/ui/card'
import { Badge } from '@/app/components/ui/badge'
import { Button } from '@/app/components/ui/button'
import { MatchReason } from './match-reason'

interface CandidateCardProps {
  match: {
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
  onSelect?: (matchId: string, materialId: string) => void
}

export function CandidateCard({ match, onSelect }: CandidateCardProps) {
  const isPicked = match.isPicked

  return (
    <Card
      className={`overflow-hidden transition-all ${
        isPicked ? 'ring-2 ring-primary bg-primary/5' : 'hover:bg-accent/50'
      }`}
    >
      <CardContent className="p-3">
        <div className="flex gap-3">
          {/* Thumbnail */}
          <div className="w-20 h-14 rounded overflow-hidden bg-muted shrink-0">
            {match.material.fileUrl ? (
              <img
                src={match.material.fileUrl}
                alt={match.material.name}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none'
                }}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                {match.material.type === 'VIDEO' ? (
                  <Video className="h-5 w-5 text-muted-foreground" />
                ) : (
                  <ImageIcon className="h-5 w-5 text-muted-foreground" />
                )}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium text-sm truncate">{match.material.name}</p>
              <div className="flex items-center gap-1 shrink-0">
                <Badge variant="secondary" className="text-xs">
                  {match.material.type === 'VIDEO' ? '视频' : '图片'}
                </Badge>
                {isPicked && (
                  <Badge className="text-xs bg-primary">
                    <Check className="h-3 w-3 mr-0.5" />
                    已选
                  </Badge>
                )}
              </div>
            </div>

            <div className="mt-2">
              <MatchReason
                reason={match.reason}
                matchKeywords={match.matchKeywords}
                score={match.score}
                tier={(match as any).tier}
              />
            </div>

            {!isPicked && onSelect && (
              <Button
                variant="outline"
                size="sm"
                className="mt-2 w-full"
                onClick={() => onSelect(match.id, match.materialId)}
              >
                选择此素材
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
