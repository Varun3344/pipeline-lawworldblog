import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { runJudgementPipeline, runTopicPipeline, type OutputKind } from "@/lib/pipeline";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const b = body as { mode?: string; job_id?: string; topic?: string; output?: string };
  const mode = b.mode === "topic" ? "topic" : "judgement";
  const output: OutputKind = b.output === "article" || b.output === "blog" ? b.output : "both";

  try {
    let result;
    if (mode === "topic") {
      const topic = String(b.topic ?? "").trim();
      if (!topic) return NextResponse.json({ ok: false, error: "topic is required" }, { status: 400 });
      result = await runTopicPipeline(topic, { status: "published", output });
    } else {
      const jobId = String(b.job_id ?? "").trim();
      if (!jobId) return NextResponse.json({ ok: false, error: "job_id is required" }, { status: 400 });
      result = await runJudgementPipeline(jobId, { status: "published", output });
    }

    revalidatePath("/");
    if (result.article) revalidatePath(`/articles/${result.article.slug}`);
    if (result.blog) revalidatePath(`/blogs/${result.blog.slug}`);

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const message = (err as Error).message;
    const notFound = message.includes("No judgement found");
    return NextResponse.json({ ok: false, error: message }, { status: notFound ? 404 : 500 });
  }
}
