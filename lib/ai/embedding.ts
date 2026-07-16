import { getOpenAIClient } from './client'

export async function getEmbedding(text: string): Promise<number[]> {
  const client = getOpenAIClient()

  if (!client) {
    // Return mock embedding (zero vector of 1536 dims)
    console.log('[Embedding] No OpenAI key, returning zero vector')
    return new Array(1536).fill(0)
  }

  try {
    const response = await client.embeddings.create({
      model: 'text-embedding-3-small',
      input: text,
    })
    return response.data[0].embedding
  } catch (error: any) {
    console.error('[Embedding] Failed:', error.message)
    // Return zero vector on failure
    return new Array(1536).fill(0)
  }
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0

  let dotProduct = 0
  let normA = 0
  let normB = 0

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }

  if (normA === 0 || normB === 0) return 0
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB))
}
