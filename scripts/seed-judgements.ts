/**
 * Seed the `judgements` collection from a JSON file.
 *
 *   npm run seed -- ./scripts/sample-judgements.json
 *
 * The file must be a JSON array of judgement objects matching the real extracted
 * shape: required job_id, bestlaw_id, title, court, year (number), month, plus a
 * body (complete_text and/or complete_text_annotated). All other fields are kept.
 * Invalid records are skipped with a warning; valid ones are upserted by job_id.
 *
 * IMPORTANT: load env BEFORE importing lib/ modules — lib/mongodb.ts reads
 * MONGODB_URI lazily, and a standalone tsx process does not auto-load .env.local.
 */
import 'dotenv/config'
import dotenv from 'dotenv'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

dotenv.config({ path: resolve(process.cwd(), '.env.local') })

type RawRecord = Record<string, unknown>

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0
}

/** Returns a reason string if invalid, or null if the record is valid. */
function validate(rec: RawRecord): string | null {
  if (!rec || typeof rec !== 'object') return 'not an object'
  if (!isNonEmptyString(rec.job_id)) return 'missing/invalid "job_id"'
  if (!isNonEmptyString(rec.bestlaw_id)) return 'missing/invalid "bestlaw_id"'
  if (!isNonEmptyString(rec.title)) return 'missing/invalid "title"'
  if (!isNonEmptyString(rec.court)) return 'missing/invalid "court"'
  if (typeof rec.year !== 'number' || !Number.isFinite(rec.year)) {
    return 'missing/invalid "year" (must be a number)'
  }
  if (!isNonEmptyString(rec.month)) return 'missing/invalid "month"'
  const hasBody =
    isNonEmptyString(rec.complete_text) ||
    isNonEmptyString(rec.complete_text_annotated) ||
    isNonEmptyString(rec.text)
  if (!hasBody) {
    return 'missing judgement body ("complete_text", "complete_text_annotated", or "text")'
  }
  return null
}

function log(step: string, msg: string) {
  console.log(`[${step}] ${msg}`)
}

function loadRecords(): RawRecord[] {
  const fileArg = process.argv[2]
  if (!fileArg) {
    throw new Error('Usage: npm run seed -- ./path/to/judgements.json')
  }
  const path = resolve(process.cwd(), fileArg)
  const parsed = JSON.parse(readFileSync(path, 'utf8')) as unknown
  if (!Array.isArray(parsed)) {
    throw new Error(`${fileArg} must be a JSON array of judgement objects`)
  }
  log('input', `Loaded ${parsed.length} record${parsed.length === 1 ? '' : 's'} from ${fileArg}`)
  return parsed as RawRecord[]
}

async function main() {
  // Dynamic import so dotenv runs first (see header note).
  const { upsertJudgementByJobId } = await import('../lib/judgements')
  const { closeConnection } = await import('../lib/mongodb')

  const records = loadRecords()

  let inserted = 0
  let updated = 0
  let skipped = 0

  for (let i = 0; i < records.length; i++) {
    const rec = records[i]
    const reason = validate(rec)
    if (reason) {
      skipped++
      log('skip', `Record ${i + 1}/${records.length} skipped — ${reason}`)
      continue
    }

    // Persist the whole record (extra fields preserved; _id stripped in upsert).
    const { created } = await upsertJudgementByJobId(rec as Parameters<typeof upsertJudgementByJobId>[0])
    if (created) inserted++
    else updated++
    log('ok', `Record ${i + 1}/${records.length} ${created ? 'inserted' : 'updated'} — job_id "${String(rec.job_id)}"`)
  }

  await closeConnection()
  log('summary', `Done. Inserted: ${inserted}, Updated: ${updated}, Skipped: ${skipped}.`)
}

main().catch((err) => {
  console.error('[seed] FAILED:', err)
  process.exit(1)
})
