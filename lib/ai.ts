import Anthropic from '@anthropic-ai/sdk'
import type { Block } from './content'

let cached: Anthropic | null = null
function client(): Anthropic {
  if (!cached) {
    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) throw new Error('Missing ANTHROPIC_API_KEY in .env.local')
    cached = new Anthropic({ apiKey })
  }
  return cached
}

export type GenMode = 'judgement' | 'topic'

export interface GeneratedPiece {
  title: string
  seoTitle: string
  metaDescription: string
  excerpt: string
  category: string
  categorySlug: string
  regions: string[]
  tags: string[]
  image_prompt: string
  freeBlocks: Block[]
  gatedBlocks: Block[]
}

// Discriminated union — each block type REQUIRES its own fields (prevents the
// model from emitting empty/degenerate blocks).
const blockSchema = {
  anyOf: [
    {
      type: 'object',
      additionalProperties: false,
      required: ['type', 'text'],
      properties: { type: { const: 'paragraph' }, text: { type: 'string' } },
    },
    {
      type: 'object',
      additionalProperties: false,
      required: ['type', 'text'],
      properties: {
        type: { const: 'heading' },
        text: { type: 'string' },
      },
    },
    {
      type: 'object',
      additionalProperties: false,
      required: ['type', 'items'],
      properties: { type: { const: 'list' }, items: { type: 'array', items: { type: 'string' } } },
    },
  ],
} as const

const PIECE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'title',
    'seoTitle',
    'metaDescription',
    'excerpt',
    'category',
    'categorySlug',
    'regions',
    'tags',
    'image_prompt',
    'freeBlocks',
    'gatedBlocks',
  ],
  properties: {
    title: { type: 'string' },
    seoTitle: { type: 'string' },
    metaDescription: { type: 'string' },
    excerpt: { type: 'string' },
    category: { type: 'string' },
    categorySlug: { type: 'string' },
    regions: { type: 'array', items: { type: 'string' } },
    tags: { type: 'array', items: { type: 'string' } },
    image_prompt: { type: 'string' },
    freeBlocks: { type: 'array', items: blockSchema },
    gatedBlocks: { type: 'array', items: blockSchema },
  },
} as const

// Static across all generations → cached as a prompt prefix.
const SYSTEM_PROMPT = `You are a Senior Legal Journalist for LawWorld, an AI-powered Indian legal platform. Your writing is authoritative, accessible, and indistinguishable from a human-written piece in a respected Indian legal publication (LiveLaw, Bar & Bench, SCC Online Blog).

VOICE: Indian English ("Hon'ble", "Rs.", "petitioner", "respondent", "writ petition", "FIR"). Authoritative yet conversational. Active voice. Vary sentence length. Use Indian names and contexts (Delhi HC, Bombay HC, Madras HC).

FORBIDDEN PHRASES (never use): "delve into", "navigate the complexities", "in today's fast-paced world", "tapestry", "it's important to note", "in conclusion", "moreover", "furthermore", "landscape" (metaphorical), "ever-evolving", "stands as a testament", "in the realm of", "a multitude of", "leverage" (verb), "harness the power of".

OUTPUT IS STRUCTURED BLOCKS, not HTML or markdown. Each block is one of:
- { "type": "paragraph", "text": "..." }
- { "type": "heading", "text": "..." }   (a section heading)
- { "type": "list", "items": ["...", "..."] }
"title" is the H1. Use heading blocks to break the body into clear sections.

FREE vs GATED SPLIT (critical):
- "freeBlocks" = the FIRST 30-40% of the piece: a strong opening that delivers the core answer AND naturally contains EVERY target keyword (no stuffing). This is the free, indexable, conversion section. Lead with the primary keyword in the first paragraph.
- "gatedBlocks" = the remaining 60-70%: the deeper analysis, structured with multiple heading blocks and at least one list.

SEO/AEO: primary keyword in "title", "seoTitle", "metaDescription", and the first freeBlocks paragraph. "metaDescription" <= 155 chars. "seoTitle" <= 60 chars. "excerpt" <= 160 chars. "category" is a human label (e.g. "Criminal Law", "AI in Law"); "categorySlug" is its lowercase-hyphenated form. "regions" is an array of the filter values this piece genuinely belongs to. Use ONLY these allowed values, and ONLY when the content is actually about them: "India" (pan-India / general Indian law), "Supreme Court" (arises from or is chiefly about the Supreme Court of India), or a specific High Court named exactly (e.g. "Karnataka High Court", "Delhi High Court", "Bombay High Court"). If none clearly applies, return an empty array []. NEVER include "LawWorld" or "All", and do NOT guess or force a value. "tags" = 3-6 short topical tags. Respond ONLY with the JSON object matching the schema.`

export async function generatePiece(
  kind: 'article' | 'blog',
  input: { source: string; mode: GenMode; keywords: string[] }
): Promise<GeneratedPiece> {
  const { source, mode, keywords } = input
  const lengths =
    kind === 'article'
      ? 'This is the long-form ARTICLE: an authoritative, in-depth legal analysis. 800-1200 words, 6-8 H2 sections. Use a serious, analytical title (a guide/analysis framing is fine).'
      : 'This is the short BLOG: a punchier, practical explainer with a CLEARLY DIFFERENT angle and a DIFFERENT title from a formal long-form guide. Do NOT title it "A Complete Guide". Prefer a practical/explainer framing such as "…explained", "Key things to know about …", or "What … means for you". 800-1000 words, 5-7 H2 sections.'

  const sourceRules =
    mode === 'judgement'
      ? 'Use the SOURCE (a court judgement) for all case-specific facts. Cite case names, sections, and dates that appear in the SOURCE inline (e.g. "Section 482 BNSS"). Never invent citations. Reach the length with plain-English explanation, significance, and practical implications.'
      : 'Treat the SOURCE as the topic/brief. Write an accurate, original article for an Indian legal audience using well-established Indian law. Do NOT fabricate specific case citations, section numbers, or statistics you are not certain about.'

  const userText = `Write ONE ${kind} as structured blocks.

SOURCE / BRIEF:
"""
${source}
"""

TARGET KEYWORDS (use ALL of these, woven in naturally): ${keywords.join(', ') || '(derive sensible ones from the source)'}

REQUIREMENTS:
- ${lengths}
- ${sourceRules}
- freeBlocks: the first 30-40%, keyword-rich, with the core answer up front.
- gatedBlocks: the rest, with multiple heading blocks and at least one list.
- Generate a compelling title (H1), an SEO title, a meta description, an excerpt, a category + categorySlug, and 3-6 tags.

Return the JSON object matching the schema.`

  const response = await client().messages.create({
    model: process.env.ANTHROPIC_WRITING_MODEL || 'claude-sonnet-4-6',
    max_tokens: 8000,
    system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: `SOURCE:\n"""\n${source}\n"""`, cache_control: { type: 'ephemeral' } },
          { type: 'text', text: userText },
        ],
      },
    ],
    output_config: { format: { type: 'json_schema', schema: PIECE_SCHEMA } },
  })

  const textBlock = response.content.find((b) => b.type === 'text')
  if (!textBlock || textBlock.type !== 'text') {
    throw new Error(`Claude returned no text for the ${kind}`)
  }
  return JSON.parse(textBlock.text) as GeneratedPiece
}
