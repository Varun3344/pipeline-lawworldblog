/**
 * Judgement -> article + blog pipeline runner.
 *
 *   npm run judgement -- <job_id>
 *   npm run judgement -- <job_id> --draft     # save as draft instead of published
 *
 * Steps: fetch judgement by job_id -> AI plan -> keywords -> AI generate
 *        -> gpt-image-1 + Cloudinary -> save into articles + blogs.
 *
 * IMPORTANT: load env BEFORE importing lib/ modules (lazy mongodb/openai clients).
 */
import 'dotenv/config'
import dotenv from 'dotenv'
import { resolve } from 'node:path'

dotenv.config({ path: resolve(process.cwd(), '.env.local') })

function log(step: string, message: string) {
  console.log(`[${step}] ${message}`)
}

async function main() {
  const args = process.argv.slice(2)
  const jobId = args.find((a) => !a.startsWith('-'))
  const status = args.includes('--draft') ? 'draft' : 'published'

  if (!jobId) {
    throw new Error('Usage: npm run judgement -- <job_id> [--draft]')
  }

  const { runJudgementPipeline } = await import('../lib/pipeline')
  const { closeConnection } = await import('../lib/mongodb')

  log('start', `job_id=${jobId} status=${status}`)
  const result = await runJudgementPipeline(jobId, { status, log })

  await closeConnection()

  console.log('\n── Result ─────────────────────────────')
  console.log('source     :', result.source_label)
  console.log('keywords   :', result.keywords.join(', ') || '(none)')
  console.log('image_url  :', result.image_url || '(none)')
  if (result.article) console.log('article    :', `/articles/${result.article.slug}`)
  if (result.blog) console.log('blog       :', `/blogs/${result.blog.slug}`)
  if (result.warnings.length) console.log('warnings   :', result.warnings.join(' | '))
}

main().catch((err) => {
  console.error('[pipeline] FAILED:', err)
  process.exit(1)
})
