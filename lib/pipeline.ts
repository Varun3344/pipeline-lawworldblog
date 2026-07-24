import { getJudgementByJobId, getJudgementText } from './judgements'
import { fetchKeywords } from './keywords'
import { generatePiece, type GenMode } from './ai'
import { generateImage } from './gemini-image'
import { uploadImage } from './cloudinary'
import {
  upsertContent,
  ensureContentIndexes,
  getRecommendedSlugs,
  slugify,
  computeReadTime,
  type ContentKind,
  type ContentStatus,
} from './content'

export type OutputKind = 'article' | 'blog' | 'both'

export interface SavedPiece {
  slug: string
  created: boolean
  title: string
  regions: string[]
}

export interface PipelineResult {
  source_label: string
  keywords: string[]
  image_url: string
  article?: SavedPiece
  blog?: SavedPiece
  warnings: string[]
}

export interface PipelineOptions {
  status?: ContentStatus // default 'published'
  output?: OutputKind // default 'both'
  log?: (step: string, message: string) => void
}

const noop = () => {}

function imagePrompt(p: string): string {
  return (
    `${p}. Clean, modern, professional editorial illustration, vibrant, high detail. ` +
    'No text, no words, no letters, no logos, no watermark. Wide 3:2 landscape hero banner.'
  )
}

function source_idSafe(s: string): string {
  return s.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80)
}

function seedFrom(text: string, n: number): string {
  return text.trim().split(/\s+/).slice(0, n).join(' ')
}

/** Normalise filter regions: trim, drop blanks/UI-only values, dedupe. */
function cleanRegions(regions: string[]): string[] {
  const drop = new Set(['', 'all', 'lawworld'])
  return [...new Set(regions.map((r) => (r || '').trim()).filter((r) => !drop.has(r.toLowerCase())))]
}

/** A few seeds of varying breadth so DataForSEO returns more related keywords. */
function keywordSeeds(hint: string): string[] {
  return [...new Set([seedFrom(hint, 8), seedFrom(hint, 4), seedFrom(hint, 2)])].filter(Boolean)
}

async function runGeneration(
  input: { seedHint: string; source: string; mode: GenMode; source_job_id: string; source_bestlaw_id: string; court?: string },
  options: PipelineOptions
): Promise<PipelineResult> {
  const log = options.log ?? noop
  const status = options.status ?? 'published'
  const output = options.output ?? 'both'
  const wantArticle = output !== 'blog'
  const wantBlog = output !== 'article'
  const warnings: string[] = []
  const baseId = source_idSafe(input.source_job_id)

  // 1) Keywords (DataForSEO, top by search volume)
  let keywords: string[] = []
  try {
    const results = await fetchKeywords(keywordSeeds(input.seedHint), { limit: 10 })
    keywords = results.map((k) => k.keyword)
    log('keywords', `${keywords.length}: ${keywords.slice(0, 6).join(', ')}`)
  } catch (err) {
    warnings.push(`keywords: ${(err as Error).message}`)
    log('keywords', `skipped — ${(err as Error).message}`)
  }

  const makeImage = async (prompt: string, publicId: string): Promise<string> => {
    try {
      log('image', `generating ${publicId}...`)
      const buffer = await generateImage(imagePrompt(prompt))
      const uploaded = await uploadImage(buffer, { folder: 'laworld-blog/rich', publicId })
      return uploaded.url
    } catch (err) {
      warnings.push(`image (${publicId}): ${(err as Error).message}`)
      log('image', `skipped ${publicId} — ${(err as Error).message}`)
      return ''
    }
  }

  const now = new Date()
  const date = now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
  const isoDate = now.toISOString().slice(0, 10)

  // Produce one piece (article or blog): write → image → save.
  const produce = async (kind: ContentKind): Promise<SavedPiece> => {
    const which = kind === 'articles' ? 'article' : 'blog'
    log('write', `writing ${which} with Claude...`)
    const piece = await generatePiece(which, { source: input.source, mode: input.mode, keywords })
    // Judgement court is authoritative; topic mode uses Claude's classification
    // (empty when the content doesn't clearly belong to a specific court).
    const regions = cleanRegions(input.court ? [input.court] : piece.regions)
    const image = await makeImage(piece.image_prompt, `${baseId}-${which}`)
    await ensureContentIndexes(kind)
    const slug = slugify(piece.title)
    const recommended = await getRecommendedSlugs(kind, slug).catch(() => [])
    const { created } = await upsertContent(kind, {
      type: which,
      slug,
      category: piece.category,
      categorySlug: slugify(piece.categorySlug || piece.category),
      regions,
      title: piece.title,
      seoTitle: piece.seoTitle,
      metaDescription: piece.metaDescription,
      excerpt: piece.excerpt,
      author: 'LawWorld Editorial',
      date,
      isoDate,
      readTime: computeReadTime([...piece.freeBlocks, ...piece.gatedBlocks]),
      tags: piece.tags,
      recommended,
      featured: false,
      image,
      imageAlt: piece.title,
      freeBlocks: piece.freeBlocks,
      gatedBlocks: piece.gatedBlocks,
      keywords,
      source_job_id: input.source_job_id,
      source_bestlaw_id: input.source_bestlaw_id,
      status,
      published_at: status === 'published' ? now : null,
    })
    log('db', `${created ? 'Created' : 'Updated'} ${kind}/${slug} [${regions.join(', ')}]`)
    return { slug, created, title: piece.title, regions }
  }

  // Run the requested type(s) in parallel.
  const [article, blog] = await Promise.all([
    wantArticle ? produce('articles') : Promise.resolve(undefined),
    wantBlog ? produce('blogs') : Promise.resolve(undefined),
  ])

  return {
    source_label: input.source_bestlaw_id,
    keywords,
    image_url: '',
    ...(article && { article }),
    ...(blog && { blog }),
    warnings,
  }
}

/** Generate article and/or blog from a seeded judgement (by job_id). */
export async function runJudgementPipeline(
  jobId: string,
  options: PipelineOptions = {}
): Promise<PipelineResult> {
  const judgement = await getJudgementByJobId(jobId)
  if (!judgement) throw new Error(`No judgement found for job_id "${jobId}"`)
  const text = getJudgementText(judgement)
  if (!text.trim()) throw new Error(`Judgement "${jobId}" has no usable text`)
  ;(options.log ?? noop)('fetch', `Loaded "${judgement.title}" (${judgement.bestlaw_id})`)

  return runGeneration(
    {
      seedHint: judgement.title,
      source: text,
      mode: 'judgement',
      source_job_id: jobId,
      source_bestlaw_id: judgement.bestlaw_id,
      court: judgement.court,
    },
    options
  )
}

/** Generate article and/or blog from a free-text topic / pasted content. */
export async function runTopicPipeline(
  topic: string,
  options: PipelineOptions = {}
): Promise<PipelineResult> {
  if (!topic.trim()) throw new Error('topic is required')
  ;(options.log ?? noop)('topic', seedFrom(topic, 8))

  return runGeneration(
    {
      seedHint: topic,
      source: topic.trim(),
      mode: 'topic',
      source_job_id: `topic-${slugify(seedFrom(topic, 8))}`,
      source_bestlaw_id: 'TOPIC',
    },
    options
  )
}
