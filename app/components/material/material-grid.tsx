'use client'
import { MaterialCard } from './material-card'

interface Material {
  id: string
  name: string
  type: string
  fileUrl: string
  tags: string[]
  keywords: string[]
}

interface MaterialGridProps {
  materials: Material[]
  onEdit?: (id: string) => void
  onDelete?: (id: string) => void
  selectable?: boolean
  selectedId?: string | null
  onSelect?: (id: string) => void
  emptyMessage?: string
}

export function MaterialGrid({ materials, onEdit, onDelete, selectable, selectedId, onSelect, emptyMessage }: MaterialGridProps) {
  if (materials.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>{emptyMessage || '暂无素材'}</p>
        <p className="text-sm mt-1">请先上传素材到素材库</p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
      {materials.map((material) => (
        <MaterialCard
          key={material.id}
          material={material}
          onEdit={onEdit}
          onDelete={onDelete}
          selectable={selectable}
          selected={selectedId === material.id}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}
