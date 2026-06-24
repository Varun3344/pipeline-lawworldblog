/**
 * Content gating helpers. Pure functions (no 'use client') so they run on both
 * the server (JSON-LD sampling) and the client (SignupGate).
 *
 * Content is treated as paragraphs separated by blank lines.
 */

export const VISIBLE_PERCENT = 0.3

export interface SplitResult {
  visible: string // paragraphs shown for free
  hidden: string // paragraphs behind the signup gate
  totalWords: number
  visibleWords: number
  /** Actual fraction of words shown (used for JSON-LD sampling). */
  visibleFraction: number
  isGated: boolean
}

export function toParagraphs(content: string): string[] {
  return content
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

/**
 * Split content so roughly `percent` of the words are visible. We never split a
 * paragraph in half — we include whole paragraphs until the target is reached,
 * so the actual visible fraction is returned for accurate JSON-LD sampling.
 */
export interface HtmlSplitResult {
  visibleHtml: string
  hiddenHtml: string
  isGated: boolean
  visibleFraction: number
}

/**
 * Split HTML content (e.g. AI-generated <h2>/<p>/<ul> blocks) at roughly
 * `percent` of the text, on whole block boundaries so tags are never broken.
 * The visible portion carries the keyword-rich lead; the rest is gated.
 */
export function splitHtmlContent(
  html: string,
  percent: number = 0.35
): HtmlSplitResult {
  const blockRe = /<(h2|h3|h4|p|ul|ol|blockquote)\b[^>]*>[\s\S]*?<\/\1>/gi
  const blocks = html.match(blockRe) ?? []
  const strip = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

  if (blocks.length === 0) {
    return { visibleHtml: html, hiddenHtml: '', isGated: false, visibleFraction: 1 }
  }

  const totalLen = strip(blocks.join(' ')).length
  const target = Math.max(1, Math.floor(totalLen * percent))

  const visible: string[] = []
  let acc = 0
  for (const b of blocks) {
    if (acc >= target && visible.length > 0) break
    visible.push(b)
    acc += strip(b).length
  }

  const hiddenHtml = blocks.slice(visible.length).join('')
  return {
    visibleHtml: visible.join(''),
    hiddenHtml,
    isGated: hiddenHtml.length > 0,
    visibleFraction: totalLen > 0 ? acc / totalLen : 1,
  }
}

export function splitContent(content: string, percent: number = VISIBLE_PERCENT): SplitResult {
  const paragraphs = toParagraphs(content)
  const totalWords = countWords(content)
  const target = Math.max(1, Math.floor(totalWords * percent))

  const visibleParts: string[] = []
  let acc = 0
  for (const p of paragraphs) {
    if (acc >= target && visibleParts.length > 0) break
    visibleParts.push(p)
    acc += countWords(p)
  }

  const visible = visibleParts.join('\n\n')
  const hidden = paragraphs.slice(visibleParts.length).join('\n\n')
  const visibleWords = countWords(visible)

  return {
    visible,
    hidden,
    totalWords,
    visibleWords,
    visibleFraction: totalWords > 0 ? visibleWords / totalWords : 1,
    isGated: hidden.length > 0,
  }
}
