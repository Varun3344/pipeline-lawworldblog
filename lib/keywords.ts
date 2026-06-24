import { fetchKeywords as fetchDataForSeoKeywords, type KeywordResult } from './dataforseo'

export type { KeywordResult }

export interface KeywordOptions {
  limit?: number
  locationName?: string // DataForSEO only
  languageName?: string // DataForSEO only
}

/**
 * Free provider: Google Autocomplete (no API key, no cost).
 * Returns real search suggestions but no search-volume/CPC data.
 */
async function fetchFreeKeywords(
  seeds: string[],
  opts: KeywordOptions = {}
): Promise<KeywordResult[]> {
  const { limit = 10 } = opts
  const collected = new Map<string, KeywordResult>()
  const rawSuggestions: string[] = []

  for (const seed of seeds.filter(Boolean)) {
    const url =
      'https://suggestqueries.google.com/complete/search?client=firefox&q=' +
      encodeURIComponent(seed)
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        cache: 'no-store',
      })
      if (!res.ok) continue
      // Endpoint returns `["query", ["s1", "s2", ...]]` as text/javascript.
      const parsed = JSON.parse(await res.text()) as [string, string[]]
      const suggestions = Array.isArray(parsed?.[1]) ? parsed[1] : []
      for (const s of suggestions) {
        const keyword = s.trim()
        if (keyword) rawSuggestions.push(keyword)
      }
    } catch {
      // Ignore a failing seed and continue with the rest.
    }
  }

  // Dedupe near-duplicates: prefer shorter (head) terms, and drop any phrase that
  // merely contains an already-kept phrase (e.g. keep "supreme court road safety",
  // drop "supreme court road safety committee chairman name").
  const byLength = [...new Set(rawSuggestions.map((s) => s.replace(/\s+/g, ' ')))].sort(
    (a, b) => a.length - b.length
  )
  for (const phrase of byLength) {
    const lower = phrase.toLowerCase()
    const isRedundant = [...collected.keys()].some((kept) => lower.includes(kept))
    if (!isRedundant) {
      collected.set(lower, { keyword: phrase, searchVolume: null, competition: null, cpc: null })
    }
    if (collected.size >= limit) break
  }

  return Array.from(collected.values()).slice(0, limit)
}

/**
 * Fetch SEO keywords using the provider chosen by KEYWORD_PROVIDER:
 *   - 'free'       (default) → Google Autocomplete, no cost, no volume data
 *   - 'dataforseo'           → real search volume/CPC (uses DataForSEO creds)
 */
export async function fetchKeywords(
  seeds: string[],
  opts: KeywordOptions = {}
): Promise<KeywordResult[]> {
  const provider = (process.env.KEYWORD_PROVIDER || 'free').toLowerCase()
  if (provider === 'dataforseo') {
    return fetchDataForSeoKeywords(seeds, opts)
  }
  return fetchFreeKeywords(seeds, opts)
}
