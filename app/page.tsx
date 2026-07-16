'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import { FileUp, FileText, Library, ListVideo, RefreshCw } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/app/components/ui/tabs'
import { Button } from '@/app/components/ui/button'
import { Badge } from '@/app/components/ui/badge'
import { ScrollArea } from '@/app/components/ui/scroll-area'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/app/components/ui/dialog'

import { FileUploader } from '@/app/components/upload/file-uploader'
import { TextPaster } from '@/app/components/upload/text-paster'
import { TaskProgress } from '@/app/components/upload/task-progress'
import { SegmentEditor } from '@/app/components/subtitle/segment-editor'
import { CandidateList } from '@/app/components/match/candidate-list'
import { MaterialGrid } from '@/app/components/material/material-grid'
import { MaterialUpload } from '@/app/components/material/material-upload'
import { MaterialSearch } from '@/app/components/material/material-search'
import { useSSE } from '@/app/hooks/use-sse'
import { useTask } from '@/app/hooks/use-task'

// ─── Types ───

interface SegmentData {
  id: string
  index: number
  text: string
  keywords: string[]
  topic: string | null
  pickedMaterialId: string | null
  matches: MatchData[]
}

interface MatchData {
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

interface MaterialData {
  id: string
  name: string
  type: string
  fileUrl: string
  tags: string[]
  keywords: string[]
}

interface SubtitleData {
  id: string
  taskId: string
  rawText: string
  task: { id: string; status: string; progress: number; error: string | null }
  segments: SegmentData[]
}

// ─── Main Page ───

export default function Home() {
  const [activeTab, setActiveTab] = useState('input')
  const [inputMode, setInputMode] = useState<'text' | 'file'>('text')
  const [subtitle, setSubtitle] = useState<SubtitleData | null>(null)
  const [materials, setMaterials] = useState<MaterialData[]>([])
  const [materialSearch, setMaterialSearch] = useState('')
  const [materialDialogOpen, setMaterialDialogOpen] = useState(false)
  const [replaceSegmentId, setReplaceSegmentId] = useState<string | null>(null)
  const [matching, setMatching] = useState(false)
  const [saving, setSaving] = useState(false)

  const { taskId, subtitleId, type, isSubmitting, submitError, submitText, submitFile, retryTask, setTaskInfo, reset: resetTask } = useTask()
  const { status, progress, error, message, connected } = useSSE(taskId)

  // When ASR/SEGMENT task completes, fetch the subtitle
  useEffect(() => {
    if (status === 'COMPLETED' && taskId) {
      fetchTaskAndSubtitle(taskId)
    }
  }, [status, taskId])

  const fetchTaskAndSubtitle = async (tid: string) => {
    try {
      const res = await fetch(`/api/tasks/${tid}`)
      const task = await res.json()

      if (task.subtitleId) {
        const subRes = await fetch(`/api/subtitles/${task.subtitleId}`)
        const sub = await subRes.json()
        setSubtitle(sub)
        setTaskInfo((prev: any) => ({ ...prev, subtitleId: sub.id }))
        setActiveTab('subtitle')
      }
    } catch (e) {
      console.error('Failed to fetch subtitle:', e)
    }
  }

  // Refresh subtitle data
  const refreshSubtitle = useCallback(async () => {
    if (!subtitle) return
    try {
      const res = await fetch(`/api/subtitles/${subtitle.id}`)
      const data = await res.json()
      setSubtitle(data)
    } catch (e) {
      console.error('Failed to refresh subtitle:', e)
    }
  }, [subtitle])

  // Load materials
  const loadMaterials = useCallback(async (search?: string) => {
    try {
      const url = search ? `/api/materials?q=${encodeURIComponent(search)}` : '/api/materials'
      const res = await fetch(url)
      const data = await res.json()
      if (Array.isArray(data)) setMaterials(data)
    } catch (e) {
      console.error('Failed to load materials:', e)
    }
  }, [])

  useEffect(() => {
    loadMaterials(materialSearch)
  }, [materialSearch, loadMaterials])

  // Handle text submission
  const handleTextSubmit = async (text: string) => {
    const tid = await submitText(text)
    setTaskInfo((prev: any) => ({ ...prev, taskId: tid }))
  }

  // Handle file upload
  const handleFileUpload = async (file: File) => {
    const tid = await submitFile(file)
    setTaskInfo((prev: any) => ({ ...prev, taskId: tid }))
  }

  // Handle retry
  const handleRetry = async () => {
    if (!taskId) return
    await retryTask(taskId)
  }

  // Handle segment reorder
  const handleReorder = async (segments: SegmentData[]) => {
    if (!subtitle) return
    setSubtitle((prev) => prev ? { ...prev, segments } : null)

    // Save to server
    setSaving(true)
    try {
      await fetch(`/api/subtitles/${subtitle.id}/segments`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          segments: segments.map((s, i) => ({ id: s.id, index: i })),
        }),
      })
    } catch (e) {
      console.error('Failed to save order:', e)
      await refreshSubtitle()
    } finally {
      setSaving(false)
    }
  }

  // Handle segment text update
  const handleUpdateSegment = async (segmentId: string, data: { text?: string; keywords?: string[] }) => {
    if (!subtitle) return
    setSaving(true)
    try {
      await fetch(`/api/subtitles/${subtitle.id}/segments`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          segments: [{ id: segmentId, ...data }],
        }),
      })
      await refreshSubtitle()
    } catch (e) {
      console.error('Failed to update segment:', e)
    } finally {
      setSaving(false)
    }
  }

  // Handle match selection (manual override)
  const handleSelectMatch = async (matchId: string, materialId: string) => {
    if (!subtitle) return
    setSaving(true)
    try {
      await fetch(`/api/match/${matchId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ materialId, isPicked: true }),
      })
      await refreshSubtitle()
    } catch (e) {
      console.error('Failed to select match:', e)
    } finally {
      setSaving(false)
    }
  }

  // Handle batch match
  const handleBatchMatch = async () => {
    if (!subtitle) return
    setMatching(true)
    try {
      const res = await fetch('/api/match/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subtitleId: subtitle.id }),
      })
      const data = await res.json()

      // Poll for match task completion
      if (data.taskId) {
        const checkInterval = setInterval(async () => {
          const taskRes = await fetch(`/api/tasks/${data.taskId}`)
          const task = await taskRes.json()
          if (task.status === 'COMPLETED' || task.status === 'FAILED') {
            clearInterval(checkInterval)
            setMatching(false)
            if (task.status === 'COMPLETED') {
              await refreshSubtitle()
            }
          }
        }, 1000)

        // Timeout after 5 min
        setTimeout(() => {
          clearInterval(checkInterval)
          setMatching(false)
        }, 300000)
      }
    } catch (e) {
      console.error('Batch match failed:', e)
      setMatching(false)
    }
  }

  // Handle material upload
  const handleMaterialUpload = async (data: { name: string; file?: File; tags: string }) => {
    if (data.file) {
      const formData = new FormData()
      formData.append('file', data.file)
      formData.append('name', data.name)
      formData.append('tags', data.tags)
      await fetch('/api/materials', { method: 'POST', body: formData })
    } else {
      await fetch('/api/materials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: data.name, tags: data.tags ? data.tags.split(',').map((t: string) => t.trim()) : [] }),
      })
    }
    await loadMaterials()
  }

  // Handle material replacement from library dialog
  const handleReplaceMaterial = async (materialId: string) => {
    if (!replaceSegmentId || !subtitle) return

    setSaving(true)
    try {
      // Find the match for this segment + material or create new
      const segment = subtitle.segments.find(s => s.id === replaceSegmentId)
      const existingMatch = segment?.matches.find(m => m.materialId === materialId)

      await fetch(`/api/subtitles/${subtitle.id}/segments`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          segments: [{ id: replaceSegmentId, pickedMaterialId: materialId }],
        }),
      })

      await refreshSubtitle()
      setMaterialDialogOpen(false)
      setReplaceSegmentId(null)
    } catch (e) {
      console.error('Failed to replace material:', e)
    } finally {
      setSaving(false)
    }
  }

  // Handle material edit
  const handleMaterialEdit = async (id: string) => {
    const newName = prompt('新名称（取消则不修改）：')
    if (newName === null) return
    const newTags = prompt('新标签（逗号分隔，取消则不修改）：')
    if (newTags === null) return

    try {
      await fetch(`/api/materials/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName || undefined,
          tags: newTags ? newTags.split(',').map((t: string) => t.trim()) : undefined,
        }),
      })
      await loadMaterials()
    } catch (e) {
      console.error('Failed to edit material:', e)
    }
  }

  // Handle material delete
  const handleMaterialDelete = async (id: string) => {
    if (!confirm('确定要删除此素材吗？')) return
    try {
      await fetch(`/api/materials/${id}`, { method: 'DELETE' })
      await loadMaterials()
    } catch (e) {
      console.error('Failed to delete material:', e)
    }
  }

  // Reset everything
  const handleReset = () => {
    resetTask()
    setSubtitle(null)
    setActiveTab('input')
  }

  return (
    <div className="flex flex-col h-screen">
      {/* Header */}
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <ListVideo className="h-6 w-6 text-primary" />
            <div>
              <h1 className="font-semibold text-lg">AI 字幕素材匹配平台</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {subtitle && (
              <Badge variant="outline" className="text-xs">
                {subtitle.segments.length} 个片段
              </Badge>
            )}
            {saving && (
              <Badge variant="secondary" className="text-xs">
                保存中...
              </Badge>
            )}
            <Button variant="ghost" size="sm" onClick={handleReset}>
              重新开始
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden">
        <div className="container mx-auto h-full px-4 py-4">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
            <TabsList className="w-full max-w-md mx-auto mb-4">
              <TabsTrigger value="input" className="flex-1">
                <FileUp className="mr-2 h-4 w-4" />
                内容输入
              </TabsTrigger>
              <TabsTrigger value="subtitle" className="flex-1" disabled={!subtitle}>
                <FileText className="mr-2 h-4 w-4" />
                字幕编辑
              </TabsTrigger>
              <TabsTrigger value="materials" className="flex-1">
                <Library className="mr-2 h-4 w-4" />
                素材库
              </TabsTrigger>
            </TabsList>

            {/* Tab: Input */}
            <TabsContent value="input" className="flex-1 overflow-auto mt-0">
              <div className="max-w-2xl mx-auto space-y-6">
                {/* Mode switcher */}
                <div className="flex gap-2 justify-center">
                  <Button
                    variant={inputMode === 'text' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setInputMode('text')}
                  >
                    <FileText className="mr-2 h-4 w-4" />
                    粘贴字幕文本
                  </Button>
                  <Button
                    variant={inputMode === 'file' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setInputMode('file')}
                  >
                    <FileUp className="mr-2 h-4 w-4" />
                    上传音视频文件
                  </Button>
                </div>

                {inputMode === 'text' ? (
                  <TextPaster onSubmit={handleTextSubmit} disabled={isSubmitting} />
                ) : (
                  <FileUploader onUpload={handleFileUpload} disabled={isSubmitting} />
                )}

                {submitError && (
                  <div className="rounded-md bg-destructive/10 p-4 text-sm text-destructive">
                    {submitError}
                  </div>
                )}

                <TaskProgress
                  status={status}
                  progress={progress}
                  error={error}
                  message={message}
                  connected={connected}
                  onRetry={status === 'FAILED' ? handleRetry : undefined}
                />

                {status === 'COMPLETED' && subtitle && (
                  <div className="text-center">
                    <Button onClick={() => setActiveTab('subtitle')}>
                      查看字幕分段结果 →
                    </Button>
                  </div>
                )}

                {/* API Key notice */}
                {!process.env.NODE_ENV || (
                  <div className="rounded-md bg-amber-50 border border-amber-200 p-4 text-sm text-amber-800 dark:bg-amber-950 dark:border-amber-800 dark:text-amber-200">
                    <strong>提示：</strong>如果未配置 AI API Key（ANTHROPIC_API_KEY / OPENAI_API_KEY），
                    系统将使用规则降级方案进行分段和匹配。粘贴字幕文本入口始终可用。
                  </div>
                )}
              </div>
            </TabsContent>

            {/* Tab: Subtitle Editor */}
            <TabsContent value="subtitle" className="flex-1 overflow-hidden mt-0">
              {subtitle ? (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
                  {/* Left: Segment Editor */}
                  <div className="lg:col-span-2 overflow-auto pr-2">
                    <SegmentEditor
                      segments={subtitle.segments}
                      onReorder={handleReorder}
                      onUpdateSegment={handleUpdateSegment}
                      onBatchMatch={handleBatchMatch}
                      matching={matching}
                      renderMatches={(segmentId) => {
                        const segment = subtitle.segments.find(s => s.id === segmentId)
                        if (!segment) return null

                        return (
                          <div className="mt-3 space-y-3">
                            <CandidateList
                              matches={segment.matches}
                              onSelect={handleSelectMatch}
                            />
                            {/* Replace button */}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="w-full text-xs"
                              onClick={(e) => {
                                e.stopPropagation()
                                setReplaceSegmentId(segmentId)
                                setMaterialDialogOpen(true)
                              }}
                            >
                              <Library className="mr-1 h-3 w-3" />
                              从素材库替换
                            </Button>
                          </div>
                        )
                      }}
                    />
                  </div>

                  {/* Right: Info Panel */}
                  <div className="lg:col-span-1 border-l pl-4 space-y-4 overflow-auto">
                    <div>
                      <h3 className="font-medium text-sm mb-2">原始字幕</h3>
                      <ScrollArea className="h-40 rounded-md border p-3">
                        <p className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">
                          {subtitle.rawText}
                        </p>
                      </ScrollArea>
                    </div>

                    <div>
                      <h3 className="font-medium text-sm mb-2">已选素材总览</h3>
                      <div className="space-y-2">
                        {subtitle.segments.map((seg) => {
                          const pickedMaterial = seg.matches.find(m => m.isPicked)?.material
                          return (
                            <div key={seg.id} className="flex items-center gap-2 text-xs p-2 rounded-md bg-muted/50">
                              <span className="text-muted-foreground shrink-0">#{seg.index + 1}</span>
                              <span className="truncate flex-1">{seg.text.slice(0, 30)}...</span>
                              {pickedMaterial ? (
                                <Badge variant="secondary" className="text-xs shrink-0">
                                  {pickedMaterial.name}
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-xs shrink-0 text-muted-foreground">
                                  未选择
                                </Badge>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={refreshSubtitle}
                    >
                      <RefreshCw className="mr-2 h-3 w-3" />
                      刷新数据
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  <div className="text-center">
                    <FileText className="mx-auto h-12 w-12 mb-4 opacity-50" />
                    <p>暂无字幕数据</p>
                    <p className="text-sm mt-1">请先在"内容输入"中上传或粘贴字幕</p>
                  </div>
                </div>
              )}
            </TabsContent>

            {/* Tab: Material Library */}
            <TabsContent value="materials" className="flex-1 overflow-auto mt-0">
              <div className="max-w-6xl mx-auto space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <MaterialSearch value={materialSearch} onChange={setMaterialSearch} />
                  </div>
                  <Dialog open={materialDialogOpen} onOpenChange={setMaterialDialogOpen}>
                    <DialogTrigger asChild>
                      <Button size="sm">
                        上传素材
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>上传新素材</DialogTitle>
                      </DialogHeader>
                      <MaterialUpload
                        onUpload={async (data) => {
                          await handleMaterialUpload(data)
                          setMaterialDialogOpen(false)
                        }}
                        onClose={() => setMaterialDialogOpen(false)}
                      />
                    </DialogContent>
                  </Dialog>
                </div>

                {/* Replace mode indicator */}
                {replaceSegmentId && materialDialogOpen && (
                  <div className="rounded-md bg-primary/10 p-3 text-sm">
                    正在为片段选择替换素材... 点击素材即可替换
                  </div>
                )}

                <MaterialGrid
                  materials={materials}
                  onEdit={handleMaterialEdit}
                  onDelete={handleMaterialDelete}
                  selectable={materialDialogOpen && !!replaceSegmentId}
                  selectedId={null}
                  onSelect={handleReplaceMaterial}
                  emptyMessage="素材库为空，请上传素材"
                />
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  )
}
