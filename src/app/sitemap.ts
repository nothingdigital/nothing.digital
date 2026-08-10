import { MetadataRoute } from "next";

import { brandConfig } from "@/brand";
import { listMdxFilesWithDates } from "@/lib/mdx";
import { routes } from "@/lib/routes";

function url(path: string): string {
  return `${brandConfig.url}${path}`;
}

const STATIC_FALLBACK_DATE = new Date("2026-08-10T00:00:00.000Z");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [portfolioFiles, blogFiles] = await Promise.all([
    listMdxFilesWithDates("portfolio"),
    listMdxFilesWithDates("blog"),
  ]);

  const staticPages = [
    routes.home,
    routes.services.index,
    routes.services.websiteDevelopment,
    routes.services.softwareSolutions,
    routes.services.applications,
    routes.services.emailMarketing,
    routes.services.aiSolutions,
    routes.services.techLiteracy,
    routes.services.codingSql,
    ...(portfolioFiles.length > 0 ? [routes.portfolio.index] : []),
    routes.blog.index,
    routes.about,
    routes.pricing,
    routes.contact,
    "/privacy",
    "/terms",
    "/accessibility",
    routes.now,
  ];

  return [
    ...staticPages.map((path) => ({
      url: url(path),
      lastModified: STATIC_FALLBACK_DATE,
      changeFrequency: "weekly" as const,
      priority: path === routes.home ? 1 : 0.7,
    })),
    ...blogFiles.map(({ slug, lastModified }) => ({
      url: url(routes.blog.post(slug)),
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...portfolioFiles.map(({ slug, lastModified }) => ({
      url: url(routes.portfolio.detail(slug)),
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
