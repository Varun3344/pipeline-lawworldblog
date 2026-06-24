import { ObjectId, type UpdateFilter } from 'mongodb'
import { getDb } from './mongodb'

const COLLECTION = 'judgements'

/**
 * Shape stored in MongoDB `judgements` collection.
 *
 * Modeled on the real extracted documents: the judgement body lives in
 * `complete_text` (raw HTML) and/or `complete_text_annotated`, there is no
 * top-level `title`, and the documents carry extra pipeline metadata. Known
 * fields are typed; any others are preserved via the index signature.
 */
export interface Judgement {
  _id?: ObjectId
  job_id: string // unique lookup key
  bestlaw_id: string // e.g. "LAWWORLD 2025 SC 1023"
  title: string // case title, populated explicitly in the seed data
  court: string // e.g. "Supreme Court"
  year: number // e.g. 2025
  month: string // e.g. "October"

  // Judgement body variants seen on real docs:
  //  - complete_text:           full text (case title + headnotes + citations + judgment)
  //  - complete_text_body:      judgment/order body only (no headnotes/citations/counsel)
  //  - complete_text_annotated: annotated full text
  // `text` kept as an alias for older data.
  complete_text?: string
  complete_text_body?: string
  complete_text_annotated?: string
  text?: string

  // Optional metadata seen on real documents.
  state?: string | null
  judgment_number?: number
  pdf_name?: string
  pdf_url?: string
  status?: string

  createdAt?: Date
  updatedAt?: Date
}

// Known fields stay typed (e.g. job_id: string); `& Record<string, unknown>`
// allows preserving any other source fields verbatim on upsert.
export type JudgementInput = Omit<Judgement, '_id' | 'createdAt' | 'updatedAt'> &
  Record<string, unknown>

/** The judgement body to send to the AI, preferring raw text over annotated. */
export function getJudgementText(j: Judgement): string {
  return j.complete_text ?? j.text ?? j.complete_text_annotated ?? ''
}

let indexEnsured = false

async function collection() {
  const db = await getDb()
  const col = db.collection<Judgement>(COLLECTION)
  if (!indexEnsured) {
    await col.createIndex({ job_id: 1 }, { unique: true })
    indexEnsured = true
  }
  return col
}

export async function getJudgementByJobId(jobId: string): Promise<Judgement | null> {
  const col = await collection()
  return col.findOne({ job_id: jobId })
}

export interface JudgementSummary {
  job_id: string
  bestlaw_id: string
  title: string
  court: string
  year: number
  month: string
}

/** Lightweight list of all judgements for the admin picker (no body text). */
export async function listJudgements(): Promise<JudgementSummary[]> {
  const col = await collection()
  const docs = await col
    .find(
      {},
      { projection: { _id: 0, job_id: 1, bestlaw_id: 1, title: 1, court: 1, year: 1, month: 1 } }
    )
    .sort({ bestlaw_id: 1 })
    .toArray()
  return docs as unknown as JudgementSummary[]
}

/** Upsert a judgement by job_id, preserving all provided fields. */
export async function upsertJudgementByJobId(
  doc: JudgementInput
): Promise<{ job_id: string; created: boolean }> {
  const col = await collection()
  const now = new Date()

  // Strip a source _id so it can't collide with the existing document's _id.
  const rest = { ...doc } as Record<string, unknown>
  delete rest._id

  const update = {
    $set: { ...rest, updatedAt: now },
    $setOnInsert: { createdAt: now },
  } as UpdateFilter<Judgement>

  const result = await col.updateOne({ job_id: doc.job_id }, update, { upsert: true })
  return { job_id: doc.job_id, created: result.upsertedCount > 0 }
}
