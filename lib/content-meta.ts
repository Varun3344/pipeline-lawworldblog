import type { Metadata } from 'next'
import { getContentBySlug, type ContentKind } from './content'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

/** Build SEO metadata for an articles/blogs detail page. */
export async function contentMetadata(kind: ContentKind, slug: string): Promise<Metadata> {
  const item = await getContentBySlug(kind, slug).catch(() => null)
  if (!item) return { title: 'Not found' }

  const url = `${SITE_URL}/${kind}/${item.slug}`
  const images = item.image ? [item.image] : []

  return {
    title: item.seoTitle || item.title,
    description: item.metaDescription,
    keywords: item.tags,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      title: item.seoTitle || item.title,
      description: item.metaDescription,
      url,
      images,
      publishedTime: item.published_at ?? undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: item.seoTitle || item.title,
      description: item.metaDescription,
      images,
    },
  }
}
