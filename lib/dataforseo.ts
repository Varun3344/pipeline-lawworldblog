const BASE_URL = 'https://api.dataforseo.com/v3'

export interface KeywordResult {
  keyword: string
  searchVolume: number | null
  competition: string | null
  cpc: number | null
}

// Minimal typing for the slice of the DataForSEO response we consume.
interface DfsKeywordItem {
  keyword?: string
  search_volume?: number | null
  competition?: string | null
  cpc?: number | null
}
interface DfsTask {
  status_code?: number
  status_message?: string
  result?: DfsKeywordItem[] | null
}
interface DfsResponse {
  tasks?: DfsTask[]
}

function authHeader(): string {
  const login = process.env.DATAFORSEO_LOGIN
  const password = process.env.DATAFORSEO_PASSWORD
  if (!login || !password) {
    throw new Error('Missing DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD in .env.local')
  }
  return 'Basic ' + Buffer.from(`${login}:${password}`).toString('base64')
}

/**
 * Fetch related keywords (with search volume) for a set of seed terms using the
 * Google Ads "Keywords for Keywords" live endpoint, sorted by search volume.
 */
export async function fetchKeywords(
  seeds: string[],
  opts: { limit?: number; locationName?: string; languageName?: string } = {}
): Promise<KeywordResult[]> {
  const { limit = 10, locationName = 'India', languageName = 'English' } = opts

  const payload = [
    {
      keywords: seeds.filter(Boolean).slice(0, 20),
      location_name: locationName,
      language_name: languageName,
      sort_by: 'search_volume',
    },
  ]

  const res = await fetch(
    `${BASE_URL}/keywords_data/google_ads/keywords_for_keywords/live`,
    {
      method: 'POST',
      headers: {
        Authorization: authHeader(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      cache: 'no-store', // Next 16: fetch is uncached by default, but be explicit
    }
  )

  if (!res.ok) {
    throw new Error(`DataForSEO HTTP ${res.status}: ${await res.text()}`)
  }

  const json = (await res.json()) as DfsResponse
  const task = json.tasks?.[0]
  const items = task?.result ?? []

  return items
    .filter((it): it is DfsKeywordItem & { keyword: string } => Boolean(it?.keyword))
    .map((it) => ({
      keyword: it.keyword,
      searchVolume: it.search_volume ?? null,
      competition: it.competition ?? null,
      cpc: it.cpc ?? null,
    }))
    .sort((a, b) => (b.searchVolume ?? 0) - (a.searchVolume ?? 0))
    .slice(0, limit)
}
