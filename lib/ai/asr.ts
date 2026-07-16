import { getOpenAIClient } from './client'
import { createHash } from 'crypto'

export interface AsrResult {
  text: string
  language?: string
  duration?: number
}

/**
 * Transcribe audio/video file to text using OpenAI Whisper.
 * Falls back to a mock result if API key is not configured.
 */
export async function transcribeAudio(fileBuffer: Buffer, fileName: string): Promise<AsrResult> {
  const client = getOpenAIClient()

  if (!client) {
    // Mock fallback for demo without API key
    console.log('[ASR] No OpenAI key, returning mock transcription')
    return getMockTranscription(fileName)
  }

  try {
    // Create a File-like object from buffer
    const blob = new Blob([new Uint8Array(fileBuffer)], {
      type: fileName.endsWith('.mp3') ? 'audio/mpeg' :
            fileName.endsWith('.mp4') ? 'video/mp4' :
            fileName.endsWith('.wav') ? 'audio/wav' : 'audio/mpeg'
    })
    const file = new File([blob], fileName)

    const response = await client.audio.transcriptions.create({
      model: 'whisper-1',
      file: file,
      response_format: 'verbose_json',
    })

    return {
      text: response.text,
      language: response.language,
      duration: response.duration,
    }
  } catch (error: any) {
    console.error('[ASR] Transcription failed:', error.message)
    throw new Error(`语音识别失败: ${error.message}`)
  }
}

function getMockTranscription(fileName: string): AsrResult {
  return {
    text: `大家好，欢迎收看今天的视频。今天我们来聊一聊人工智能在视频制作中的应用。
随着AI技术的飞速发展，越来越多的创作者开始使用AI工具来提升工作效率。
首先，我们来看看AI如何帮助字幕生成。传统的字幕制作需要人工逐字逐句地听写，耗时耗力。
而现在，通过语音识别技术，我们可以在几分钟内完成一整段视频的字幕生成。

其次，AI还能帮助我们对字幕进行语义分析。它能够理解每一段文字在说什么主题，
从而自动将长文本切分成有意义的片段。这对于后期制作来说非常有价值。

另外，AI还可以根据字幕内容自动匹配合适的素材。比如当我们提到"大自然"的时候，
系统会自动推荐风景类的图片或视频。当说到"科技"时，则会推荐科技相关的素材。
这大大节省了创作者寻找素材的时间。

当然，AI只是一个辅助工具。最终的选择和判断还是需要创作者自己来把控。
好的工具加上好的创意，才能制作出优秀的视频内容。

感谢大家的观看，我们下期再见！`,
    language: 'zh',
    duration: 45,
  }
}
