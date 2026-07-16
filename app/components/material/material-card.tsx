'use client'
import { Image, Video, Pencil, Trash2 } from 'lucide-react'
import { Card, CardContent } from '@/app/components/ui/card'
import { Badge } from '@/app/components/ui/badge'
import { Button } from '@/app/components/ui/button'

interface MaterialCardProps {
  material: {
    id: string
    name: string
    type: string
    fileUrl: string
    tags: string[]
    keywords: string[]
  }
  onEdit?: (id: string) => void
  onDelete?: (id: string) => void
  selectable?: boolean
  selected?: boolean
  onSelect?: (id: string) => void
}

export function MaterialCard({ material, onEdit, onDelete, selectable, selected, onSelect }: MaterialCardProps) {
  return (
    <Card
      className={`overflow-hidden group transition-all ${
        selectable ? 'cursor-pointer hover:ring-2 hover:ring-primary/50' : ''
      } ${selected ? 'ring-2 ring-primary' : ''}`}
      onClick={() => selectable && onSelect?.(material.id)}
    >
      <div className="aspect-video bg-muted relative overflow-hidden">
        {material.fileUrl ? (
          <img
            src={material.fileUrl}
            alt={material.name}
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).src = `https://placehold.co/600x400?text=${encodeURIComponent(material.name)}`
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            {material.type === 'VIDEO' ? (
              <Video className="h-8 w-8 text-muted-foreground" />
            ) : (
              <Image className="h-8 w-8 text-muted-foreground" />
            )}
          </div>
        )}

        {selected && (
          <div className="absolute top-2 right-2 bg-primary text-primary-foreground rounded-full p-1">
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
        )}

        <div className="absolute top-2 left-2">
          <Badge variant="secondary" className="text-xs bg-background/80 backdrop-blur-sm">
            {material.type === 'VIDEO' ? '视频' : '图片'}
          </Badge>
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="flex gap-1 justify-end">
            {onEdit && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-white hover:bg-white/20"
                onClick={(e) => { e.stopPropagation(); onEdit(material.id) }}
              >
                <Pencil className="h-3 w-3" />
              </Button>
            )}
            {onDelete && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-white hover:bg-red-500/50"
                onClick={(e) => { e.stopPropagation(); onDelete(material.id) }}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
      </div>

      <CardContent className="p-3 space-y-2">
        <p className="font-medium text-sm truncate">{material.name}</p>
        <div className="flex flex-wrap gap-1">
          {material.tags.slice(0, 3).map((tag) => (
            <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
