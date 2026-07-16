'use client'
import { useState, useCallback, useRef } from 'react'
import { Upload, FileAudio, FileVideo } from 'lucide-react'
import { Button } from '@/app/components/ui/button'
import { Card, CardContent } from '@/app/components/ui/card'

interface FileUploaderProps {
  onUpload: (file: File) => Promise<void>
  disabled?: boolean
}

export function FileUploader({ onUpload, disabled }: FileUploaderProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) {
      setSelectedFile(file)
    }
  }, [])

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setSelectedFile(file)
    }
  }, [])

  const handleUpload = useCallback(async () => {
    if (!selectedFile) return
    setUploading(true)
    try {
      await onUpload(selectedFile)
    } catch {
      // Error handled by parent
    } finally {
      setUploading(false)
    }
  }, [selectedFile, onUpload])

  const FileIcon = selectedFile?.type.startsWith('video/') ? FileVideo : FileAudio

  return (
    <Card>
      <CardContent className="p-6">
        <div
          className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer
            ${isDragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'}
            ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            accept="video/*,audio/*"
            className="hidden"
            onChange={handleFileChange}
          />

          {selectedFile ? (
            <div className="space-y-4">
              <FileIcon className="mx-auto h-12 w-12 text-primary" />
              <div>
                <p className="font-medium">{selectedFile.name}</p>
                <p className="text-sm text-muted-foreground">
                  {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                </p>
              </div>
              <Button onClick={(e) => { e.stopPropagation(); handleUpload() }} disabled={uploading || disabled}>
                <Upload className="mr-2 h-4 w-4" />
                {uploading ? '上传中...' : '开始上传'}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <Upload className="mx-auto h-12 w-12 text-muted-foreground" />
              <div>
                <p className="font-medium">拖拽视频或音频文件到此处</p>
                <p className="text-sm text-muted-foreground mt-1">
                  支持 MP4, MOV, MP3, WAV 等常见格式
                </p>
              </div>
              <Button variant="outline" type="button" disabled={disabled}>
                选择文件
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
