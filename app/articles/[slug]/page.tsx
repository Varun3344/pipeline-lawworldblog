import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getContentBySlug, getContentSlugs } from "@/lib/content";
import { contentMetadata } from "@/lib/content-meta";
import ContentDetail from "@/components/ContentDetail";

export const revalidate = 300;
export const dynamicParams = true;

const KIND = "articles" as const;
type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  try {
    return (await getContentSlugs(KIND)).map((slug) => ({ slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return contentMetadata(KIND, slug);
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const item = await getContentBySlug(KIND, slug).catch(() => null);
  if (!item) notFound();
  return <ContentDetail item={item} kind={KIND} />;
}
