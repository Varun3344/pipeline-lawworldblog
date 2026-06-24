import Image from "next/image";
import Link from "next/link";
import { getAllContent, type ContentDocJSON, type ContentKind } from "@/lib/content";

// ISR: refresh the lists at most once a minute so new pipeline output appears.
export const revalidate = 60;

async function loadAll(): Promise<{
  articles: ContentDocJSON[];
  blogs: ContentDocJSON[];
  error: string | null;
}> {
  try {
    const [articles, blogs] = await Promise.all([
      getAllContent("articles"),
      getAllContent("blogs"),
    ]);
    return { articles, blogs, error: null };
  } catch (err) {
    return { articles: [], blogs: [], error: (err as Error).message };
  }
}

function ContentCard({ item, kind }: { item: ContentDocJSON; kind: ContentKind }) {
  const href = `/${kind}/${item.slug}`;
  return (
    <Link
      href={href}
      className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="relative aspect-3/2 w-full overflow-hidden bg-linear-to-br from-zinc-200 to-zinc-300 dark:from-zinc-800 dark:to-zinc-700">
        {item.image && (
          <Image
            src={item.image}
            alt={item.imageAlt || item.title}
            fill
            sizes="(max-width: 640px) 100vw, 50vw"
            className="object-cover transition duration-300 group-hover:scale-105"
          />
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-blue-600 dark:text-blue-400">
          {item.category}
        </p>
        <h3 className="mt-1 text-lg font-semibold leading-snug text-zinc-900 group-hover:text-blue-600 dark:text-zinc-50">
          {item.title}
        </h3>
        <p className="mt-2 line-clamp-3 flex-1 text-sm text-zinc-600 dark:text-zinc-400">
          {item.excerpt}
        </p>
        <div className="mt-4 text-xs text-zinc-500">
          {item.date} · {item.readTime}
        </div>
      </div>
    </Link>
  );
}

function Section({
  title,
  description,
  items,
  kind,
}: {
  title: string;
  description: string;
  items: ContentDocJSON[];
  kind: ContentKind;
}) {
  return (
    <section className="mb-16">
      <div className="mb-6 flex items-baseline justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            {title}
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{description}</p>
        </div>
        <span className="text-sm text-zinc-400">{items.length}</span>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 p-10 text-center text-sm text-zinc-500 dark:border-zinc-700">
          No {kind} yet. Generate one from the{" "}
          <Link href="/admin" className="text-blue-600 hover:underline dark:text-blue-400">
            admin page
          </Link>{" "}
          using a judgement <code>job_id</code>.
        </div>
      ) : (
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ContentCard key={item.slug} item={item} kind={kind} />
          ))}
        </div>
      )}
    </section>
  );
}

export default async function Home() {
  const { articles, blogs, error } = await loadAll();

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-16">
      <header className="mb-12 flex items-start justify-between">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            LaWorld
          </h1>
          <p className="mt-3 text-lg text-zinc-600 dark:text-zinc-400">
            AI-generated analysis and summaries of Indian court judgements.
          </p>
        </div>
        <Link
          href="/admin"
          className="mt-2 shrink-0 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
        >
          Admin
        </Link>
      </header>

      {error && (
        <div className="mb-8 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          Could not load content: {error}. Check <code>MONGODB_URI</code> in{" "}
          <code>.env.local</code>.
        </div>
      )}

      <Section
        title="Articles"
        description="Long-form, in-depth legal analysis (800–1200 words)."
        items={articles}
        kind="articles"
      />
      <Section
        title="Blogs"
        description="Focused summaries of each judgement (800–1000 words)."
        items={blogs}
        kind="blogs"
      />
    </main>
  );
}
