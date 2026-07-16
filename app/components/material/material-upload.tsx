'use client'
import { useState } from 'react'
import { Upload, X } from 'lucide-react'
import { Button } from '@/app/components/ui/button'
import { Input } from '@/app/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/app/components/ui/card'

interface MaterialUploadProps {
  onUpload: (data: { name: string; file?: File; tags: string }) => Promise<void>
  onClose?: () => void
}

export function MaterialUpload({ onUpload, onClose }: MaterialUploadProps) {
  const [name, setName] = useState('')
  const [tags, setTags] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)

  const handleSubmit = async () => {
    if (!name.trim() && !file) return
    setUploading(true)
    try {
      await onUpload({ name: name || (file?.name || '未命名'), file: file || undefined, tags })
      setName('')
      setTags('')
      setFile(null)
    } catch {
      // Error handled by parent
    } finally {
      setUploading(false)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base">上传素材</CardTitle>
        {onClose && (
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <label className="text-sm font-medium">素材名称</label>
          <Input
            placeholder="输入素材名称（留空则使用文件名）"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label className="text-sm font-medium">标签（逗号分隔）</label>
          <Input
            placeholder="如：自然, 风景, 户外（留空则AI自动生成）"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
          />
        </div>
        <div>
          <label className="text-sm font-medium">素材文件</label>
          <div className="mt-1">
            <Input
              type="file"
              accept="image/*,video/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>
          {file && (
            <p className="text-xs text-muted-foreground mt-1">
              {file.name} ({(file.size / 1024 / 1024).toFixed(1)} MB)
            </p>
          )}
        </div>
        <Button onClick={handleSubmit} disabled={uploading || (!name.trim() && !file)} className="w-full">
          <Upload className="mr-2 h-4 w-4" />
          {uploading ? '上传中...' : '上传素材'}
        </Button>
      </CardContent>
    </Card>
  )
}
