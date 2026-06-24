import Link from "next/link";
import { listJudgements, type JudgementSummary } from "@/lib/judgements";
import GenerateForm from "@/components/GenerateForm";

// Always read the latest judgements list at request time.
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  let judgements: JudgementSummary[] = [];
  let error: string | null = null;
  try {
    judgements = await listJudgements();
  } catch (err) {
    error = (err as Error).message;
  }

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-16">
      <div className="mb-8">
        <Link href="/" className="text-sm text-blue-600 hover:underline dark:text-blue-400">
          ← Back to site
        </Link>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Generate content
        </h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">
          Enter a judgement <code>job_id</code> and press Generate. Only then is the
          judgement fetched from the database and run end-to-end (plan → keywords →
          article + blog → image → publish).
        </p>
      </div>

      {error ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          Could not load judgements: {error}. Check <code>MONGODB_URI</code>.
        </div>
      ) : (
        <GenerateForm judgements={judgements} />
      )}
    </main>
  );
}
