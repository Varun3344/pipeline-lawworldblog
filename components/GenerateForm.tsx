"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import type { JudgementSummary } from "@/lib/judgements";
import type { PipelineResult } from "@/lib/pipeline";

type Mode = "judgement" | "topic";

export default function GenerateForm({ judgements }: { judgements: JudgementSummary[] }) {
  const [mode, setMode] = useState<Mode>("judgement");
  const [output, setOutput] = useState<"article" | "blog" | "both">("both");
  const [jobId, setJobId] = useState("");
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    const payload =
      mode === "topic"
        ? { mode, output, topic: topic.trim() }
        : { mode, output, job_id: jobId.trim() };
    if (mode === "topic" ? !topic.trim() : !jobId.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || `Request failed (${res.status})`);
      setResult(data.result as PipelineResult);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const tabCls = (active: boolean) =>
    `rounded-lg px-4 py-2 text-sm font-medium transition ${
      active
        ? "bg-blue-600 text-white"
        : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
    }`;
  const inputCls =
    "flex-1 rounded-lg border border-zinc-300 px-4 py-2.5 text-sm text-zinc-900 outline-none focus:border-blue-500 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50";

  return (
    <div className="space-y-8">
      <div className="flex gap-2">
        <button type="button" className={tabCls(mode === "judgement")} onClick={() => setMode("judgement")}>
          From judgement
        </button>
        <button type="button" className={tabCls(mode === "topic")} onClick={() => setMode("topic")}>
          From topic
        </button>
      </div>

      <div>
        <span className="mr-3 text-sm font-medium text-zinc-700 dark:text-zinc-300">Create:</span>
        <div className="mt-2 inline-flex gap-2">
          {(["article", "blog", "both"] as const).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => setOutput(o)}
              className={tabCls(output === o)}
            >
              {o === "article" ? "Article only" : o === "blog" ? "Blog only" : "Both"}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        {mode === "judgement" ? (
          <input
            value={jobId}
            onChange={(e) => setJobId(e.target.value)}
            placeholder="Enter judgement job_id"
            disabled={loading}
            className={`${inputCls} font-mono`}
          />
        ) : (
          <textarea
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            rows={6}
            placeholder="Enter a topic, or paste content/paragraphs to turn into an SEO article + blog. e.g. Anticipatory bail under Section 482 BNSS"
            disabled={loading}
            className={inputCls}
          />
        )}
        <button
          type="submit"
          disabled={loading || (mode === "topic" ? !topic.trim() : !jobId.trim())}
          className="self-start rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Generating…" : "Generate"}
        </button>
      </form>

      {loading && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
          Running: keywords (DataForSEO) → article + blog (Claude Sonnet) → 2 images (Nano Banana) → save.
          This can take 1–2 minutes.
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </div>
      )}
      {result && (
        <div className="rounded-lg border border-green-300 bg-green-50 p-5 text-sm dark:border-green-900 dark:bg-green-950/30">
          <p className="font-semibold text-green-800 dark:text-green-200">Generated ({result.source_label})</p>
          <ul className="mt-3 space-y-1 text-zinc-700 dark:text-zinc-300">
            {result.article && (
              <li>
                Article:{" "}
                <Link href={`/articles/${result.article.slug}`} className="text-blue-600 hover:underline dark:text-blue-400">
                  /articles/{result.article.slug}
                </Link>
                <span className="ml-2 text-xs text-zinc-500">[{result.article.regions.join(", ") || "no region"}]</span>
              </li>
            )}
            {result.blog && (
              <li>
                Blog:{" "}
                <Link href={`/blogs/${result.blog.slug}`} className="text-blue-600 hover:underline dark:text-blue-400">
                  /blogs/{result.blog.slug}
                </Link>
                <span className="ml-2 text-xs text-zinc-500">[{result.blog.regions.join(", ") || "no region"}]</span>
              </li>
            )}
            <li>
              <div className="font-medium">Keywords ({result.keywords.length}):</div>
              {result.keywords.length ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {result.keywords.map((k, i) => (
                    <span
                      key={i}
                      className="rounded-full bg-white px-2.5 py-0.5 text-xs text-zinc-700 ring-1 ring-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700"
                    >
                      {k}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-zinc-500"> (none)</span>
              )}
            </li>
            <li>Images: {result.image_url ? "generated ✓" : "skipped"}</li>
            {result.warnings.length > 0 && (
              <li className="text-amber-700 dark:text-amber-300">Warnings: {result.warnings.join(" | ")}</li>
            )}
          </ul>
        </div>
      )}

      {mode === "judgement" && (
        <div>
          <h2 className="mb-3 text-sm font-semibold text-zinc-500">
            Seeded judgements ({judgements.length}) — click to use an ID
          </h2>
          <div className="overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-xs uppercase text-zinc-500 dark:bg-zinc-900">
                <tr>
                  <th className="px-4 py-2">bestlaw_id</th>
                  <th className="px-4 py-2">title</th>
                  <th className="px-4 py-2">job_id</th>
                </tr>
              </thead>
              <tbody>
                {judgements.map((j) => (
                  <tr
                    key={j.job_id}
                    onClick={() => setJobId(j.job_id)}
                    className="cursor-pointer border-t border-zinc-100 hover:bg-blue-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50"
                  >
                    <td className="whitespace-nowrap px-4 py-2 font-medium text-zinc-900 dark:text-zinc-100">{j.bestlaw_id}</td>
                    <td className="px-4 py-2 text-zinc-600 dark:text-zinc-400">{j.title}</td>
                    <td className="px-4 py-2 font-mono text-xs text-zinc-400">{j.job_id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
