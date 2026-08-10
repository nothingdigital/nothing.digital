import type { Metadata } from "next";

import { SectionContainer } from "@/components/atoms/section-container";
import { JsonLd } from "@/components/atoms/json-ld";
import { readRootMdxFile, type BaseFrontmatter } from "@/lib/mdx";
import { routes } from "@/lib/routes";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "What we're doing now",
  description:
    "A snapshot of what Nothing.Digital is focused on right now — shipped work, current priorities, and what's next.",
  alternates: { canonical: routes.now },
  openGraph: {
    title: "What we're doing now",
    description:
      "A snapshot of what Nothing.Digital is focused on right now — shipped work, current priorities, and what's next.",
    url: routes.now,
    type: "website",
  },
};

export default async function NowPage() {
  const { frontmatter, content } =
    await readRootMdxFile<BaseFrontmatter>("now");

  const jsonLd = {
    "@type": "WebPage",
    name: frontmatter.title,
    description: frontmatter.description,
    url: `${siteConfig.url}${routes.now}`,
  };

  return (
    <>
      <JsonLd data={jsonLd} />

      <SectionContainer>
        <div className="mx-auto max-w-3xl">
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
            {frontmatter.title}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            {frontmatter.description}
          </p>
        </div>
      </SectionContainer>

      <SectionContainer variant="muted">
        <article className="mx-auto max-w-3xl space-y-6 leading-relaxed [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_ul]:list-disc [&_ul]:pl-6 [&_li]:mt-2">
          {content}
        </article>
      </SectionContainer>
    </>
  );
}
