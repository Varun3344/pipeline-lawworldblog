import type { MetadataRoute } from "next";
import { getAllContent } from "@/lib/content";

export const revalidate = 300;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, blogs] = await Promise.all([
    getAllContent("articles").catch(() => []),
    getAllContent("blogs").catch(() => []),
  ]);

  const entries: MetadataRoute.Sitemap = [
    ...articles.map((a) => ({
      url: `${SITE_URL}/articles/${a.slug}`,
      lastModified: new Date(a.updated_at),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...blogs.map((b) => ({
      url: `${SITE_URL}/blogs/${b.slug}`,
      lastModified: new Date(b.updated_at),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];

  return [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    ...entries,
  ];
}
