import { ObjectId, type Filter } from 'mongodb'
import { getDb } from './mongodb'

/** The two content collections. `type` on the doc mirrors the kind. */
export type ContentKind = 'articles' | 'blogs'
export type ContentType = 'article' | 'blog' | 'news'
export type ContentStatus = 'draft' | 'published'

/** Content blocks (free preview vs gated). Matches the main app's ContentBlock. */
export type Block =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; text: string }
  | { type: 'list'; items: string[] }

/** Document stored in the `articles` / `blogs` collections. */
export interface ContentDoc {
  _id?: ObjectId
  type: ContentType
  slug: string
  category: string
  categorySlug: string
  regions: string[] // filter chips, e.g. ["Supreme Court"] — only those it truly belongs to
  title: string // H1
  seoTitle: string
  metaDescription: string
  excerpt: string
  author: string
  date: string // "June 22, 2026"
  isoDate: string // "2026-06-22"
  readTime: string // "8 min read"
  tags: string[]
  recommended: string[] // other slugs
  featured: boolean
  image: string // hero image URL (Nano Banana → Cloudinary)
  imageAlt: string
  freeBlocks: Block[] // free preview (~30-40%, keyword-rich)
  gatedBlocks: Block[] // behind the signup gate
  keywords: string[]
  source_job_id: string
  source_bestlaw_id: string
  status: ContentStatus
  published_at: Date | null
  created_at: Date
  updated_at: Date
}

export interface ContentDocJSON
  extends Omit<ContentDoc, '_id' | 'published_at' | 'created_at' | 'updated_at'> {
  _id: string
  published_at: string | null
  created_at: string
  updated_at: string
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
    .replace(/-$/, '')
}

export function blockWordCount(blocks: Block[]): number {
  let n = 0
  for (const b of blocks) {
    if (b.type === 'list') n += b.items.join(' ').split(/\s+/).filter(Boolean).length
    else n += b.text.split(/\s+/).filter(Boolean).length
  }
  return n
}

export function computeReadTime(blocks: Block[]): string {
  const words = blockWordCount(blocks)
  return `${Math.max(1, Math.round(words / 200))} min read`
}

function serialize(doc: ContentDoc): ContentDocJSON {
  return {
    ...doc,
    _id: doc._id?.toString() ?? '',
    published_at: doc.published_at ? doc.published_at.toISOString() : null,
    created_at: doc.created_at.toISOString(),
    updated_at: doc.updated_at.toISOString(),
  }
}

async function collection(kind: ContentKind) {
  const db = await getDb()
  return db.collection<ContentDoc>(kind)
}

export async function ensureContentIndexes(kind: ContentKind): Promise<void> {
  const col = await collection(kind)
  await col.createIndex({ slug: 1 }, { unique: true })
}

export async function getAllContent(
  kind: ContentKind,
  opts: { publishedOnly?: boolean } = {}
): Promise<ContentDocJSON[]> {
  const col = await collection(kind)
  const filter: Filter<ContentDoc> =
    opts.publishedOnly === false ? {} : { status: 'published' }
  const docs = await col.find(filter).sort({ published_at: -1, created_at: -1 }).toArray()
  return docs.map(serialize)
}

export async function getContentSlugs(kind: ContentKind): Promise<string[]> {
  const col = await collection(kind)
  const docs = await col.find({}, { projection: { slug: 1 } }).toArray()
  return docs.map((d) => d.slug)
}

export async function getContentBySlug(
  kind: ContentKind,
  slug: string
): Promise<ContentDocJSON | null> {
  const col = await collection(kind)
  const doc = await col.findOne({ slug })
  return doc ? serialize(doc) : null
}

/** A few recent slugs (excluding one) to populate `recommended`. */
export async function getRecommendedSlugs(
  kind: ContentKind,
  excludeSlug: string,
  limit = 3
): Promise<string[]> {
  const col = await collection(kind)
  const docs = await col
    .find({ slug: { $ne: excludeSlug } }, { projection: { slug: 1 } })
    .sort({ created_at: -1 })
    .limit(limit)
    .toArray()
  return docs.map((d) => d.slug)
}

export async function upsertContent(
  kind: ContentKind,
  input: Omit<ContentDoc, '_id' | 'created_at' | 'updated_at'>
): Promise<{ slug: string; created: boolean }> {
  const col = await collection(kind)
  const now = new Date()
  const result = await col.updateOne(
    { slug: input.slug },
    { $set: { ...input, updated_at: now }, $setOnInsert: { created_at: now } },
    { upsert: true }
  )
  return { slug: input.slug, created: result.upsertedCount > 0 }
}
