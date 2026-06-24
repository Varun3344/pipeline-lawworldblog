import Image from "next/image";
import Link from "next/link";
import { type ContentDocJSON, type ContentKind } from "@/lib/content";
import ContentBlocks from "@/components/ContentBlocks";
import SignupGate from "@/components/SignupGate";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export default function ContentDetail({
  item,
  kind,
}: {
  item: ContentDocJSON;
  kind: ContentKind;
}) {
  const url = `${SITE_URL}/${kind}/${item.slug}`;
  const isGated = item.gatedBlocks.length > 0;

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: item.title,
    description: item.metaDescription,
    image: item.image ? [item.image] : undefined,
    datePublished: item.isoDate,
    dateModified: item.isoDate,
    author: { "@type": "Organization", name: item.author },
    publisher: { "@type": "Organization", name: "LawWorld" },
    keywords: item.tags.join(", "),
    articleSection: item.category,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    isAccessibleForFree: !isGated,
    ...(isGated && {
      hasPart: { "@type": "WebPageElement", isAccessibleForFree: false, cssSelector: ".article-paywalled-content" },
    }),
  };
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: item.category, item: `${SITE_URL}/category/${item.categorySlug}` },
      { "@type": "ListItem", position: 3, name: item.title, item: url },
    ],
  };

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />

      <Link href="/" className="text-sm text-blue-600 hover:underline dark:text-blue-400">← All content</Link>

      <article className="mt-6">
        <p className="text-xs font-medium uppercase tracking-wide text-blue-600 dark:text-blue-400">{item.category}</p>
        <h1 className="mt-2 text-4xl font-bold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">
          {item.title}
        </h1>
        <p className="mt-3 text-sm text-zinc-500">
          {item.author} · {item.date} · {item.readTime}
        </p>

        {item.image && (
          <div className="relative mt-6 aspect-3/2 w-full overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800">
            <Image src={item.image} alt={item.imageAlt || item.title} fill priority sizes="(max-width: 768px) 100vw, 768px" className="object-cover" />
          </div>
        )}

        {/* Free preview */}
        <div className="mt-6">
          <ContentBlocks blocks={item.freeBlocks} />
        </div>

        {/* Gated remainder behind the signup popup */}
        {isGated && (
          <SignupGate>
            <ContentBlocks blocks={item.gatedBlocks} />
          </SignupGate>
        )}

        {item.tags.length > 0 && (
          <div className="mt-10 flex flex-wrap gap-2 border-t border-zinc-200 pt-5 dark:border-zinc-800">
            {item.tags.map((t, i) => (
              <span key={i} className="rounded-full bg-zinc-100 px-3 py-1 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                #{t}
              </span>
            ))}
          </div>
        )}
      </article>
    </main>
  );
}
