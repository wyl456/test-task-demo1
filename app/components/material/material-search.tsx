'use client'
import { Search } from 'lucide-react'
import { Input } from '@/app/components/ui/input'

interface MaterialSearchProps {
  value: string
  onChange: (value: string) => void
}

export function MaterialSearch({ value, onChange }: MaterialSearchProps) {
  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input
        placeholder="搜索素材名称、标签或关键词..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pl-9"
      />
    </div>
  )
}
