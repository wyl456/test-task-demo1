import Anthropic from '@anthropic-ai/sdk'
import OpenAI from 'openai'

let anthropicClient: Anthropic | null = null
let openaiClient: OpenAI | null = null

export function getAnthropicClient(): Anthropic | null {
  if (anthropicClient) return anthropicClient
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    console.warn('ANTHROPIC_API_KEY not set. Claude features will be unavailable.')
    return null
  }
  anthropicClient = new Anthropic({ apiKey })
  return anthropicClient
}

export function getOpenAIClient(): OpenAI | null {
  if (openaiClient) return openaiClient
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    console.warn('OPENAI_API_KEY not set. OpenAI features will be unavailable.')
    return null
  }
  openaiClient = new OpenAI({ apiKey })
  return openaiClient
}

export function hasAI(): boolean {
  return !!(process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY)
}
