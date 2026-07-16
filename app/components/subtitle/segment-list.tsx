'use client'
import { useState, useCallback } from 'react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import { SegmentCard } from './segment-card'

interface Segment {
  id: string
  index: number
  text: string
  keywords: string[]
  topic: string | null
  pickedMaterialId: string | null
  matches?: any[]
}

interface SegmentListProps {
  segments: Segment[]
  onReorder?: (segments: any[]) => void
  onUpdateSegment?: (id: string, data: { text?: string; keywords?: string[] }) => void
  renderMatches?: (segmentId: string) => React.ReactNode
}

function SortableSegment({ segment, onUpdate, children }: {
  segment: Segment
  onUpdate?: (id: string, data: { text?: string; keywords?: string[] }) => void
  children?: React.ReactNode
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: segment.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <SegmentCard
        segment={segment}
        isDragging={isDragging}
        onUpdate={onUpdate}
        dragHandle={
          <span {...listeners}>
            <GripVertical className="h-5 w-5" />
          </span>
        }
      >
        {children}
      </SegmentCard>
    </div>
  )
}

export function SegmentList({ segments, onReorder, onUpdateSegment, renderMatches }: SegmentListProps) {
  const [items, setItems] = useState(segments)

  // Sync items when segments prop changes
  if (segments !== items && segments.map(s => s.id).join(',') !== items.map(s => s.id).join(',')) {
    setItems(segments)
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = items.findIndex((item) => item.id === active.id)
    const newIndex = items.findIndex((item) => item.id === over.id)

    const newItems = arrayMove(items, oldIndex, newIndex).map((item, i) => ({
      ...item,
      index: i,
    }))

    setItems(newItems)
    onReorder?.(newItems)
  }, [items, onReorder])

  if (items.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>暂无字幕片段</p>
        <p className="text-sm mt-1">请先上传或粘贴字幕内容</p>
      </div>
    )
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={items.map(s => s.id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-3">
          {items.map((segment, idx) => (
            <div key={segment.id} className="relative">
              <span className="absolute -left-1 -top-2 text-xs text-muted-foreground bg-background px-2 py-0.5 rounded-full border">
                #{idx + 1}
              </span>
              <SortableSegment
                segment={segment}
                onUpdate={onUpdateSegment}
              >
                {renderMatches?.(segment.id)}
              </SortableSegment>
            </div>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}
