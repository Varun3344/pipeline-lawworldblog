const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta'

interface GeminiPart {
  text?: string
  inlineData?: { mimeType: string; data: string }
}
interface GeminiResponse {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[]
  error?: { code: number; message: string }
}

/**
 * Generate an image with Nano Banana (Gemini 2.5 Flash Image) and return it as
 * a PNG Buffer. Uses the REST endpoint with the X-goog-api-key header.
 */
export async function generateImage(prompt: string): Promise<Buffer> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error('Missing GEMINI_API_KEY in .env.local')
  const model = process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image'

  const res = await fetch(`${BASE_URL}/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ['IMAGE'] },
    }),
    cache: 'no-store',
  })

  if (!res.ok) {
    throw new Error(`Gemini image HTTP ${res.status}: ${await res.text()}`)
  }

  const json = (await res.json()) as GeminiResponse
  if (json.error) throw new Error(`Gemini image error ${json.error.code}: ${json.error.message}`)

  const parts = json.candidates?.[0]?.content?.parts ?? []
  const imagePart = parts.find((p) => p.inlineData?.data)
  if (!imagePart?.inlineData) throw new Error('Nano Banana returned no image data')

  return Buffer.from(imagePart.inlineData.data, 'base64')
}
