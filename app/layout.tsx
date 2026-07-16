import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'AI 字幕分析与素材匹配平台',
  description: '视频制作轻量化平台 —— 上传口播视频/音频或粘贴字幕文本，自动分段并智能匹配素材',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-background antialiased">
        {children}
      </body>
    </html>
  )
}
