import type { Metadata } from "next";
import Link from "next/link";

import { AdminChecklist } from "@/components/admin/admin-checklist";
import { OutboundImportForm } from "@/components/admin/outbound-import-form";
import { OutboundReviewList } from "@/components/admin/outbound-review-list";
import { Button } from "@/components/ui/button";
import { getAdminToolLinks } from "@/lib/admin/config";
import { listCheckedChecklistKeys } from "@/lib/admin/loops/queries";
import { INSTANTLY_PREFLIGHT_ITEMS } from "@/lib/admin/loops/rules/runbook-setup";
import {
  countLeadsByCampaignStatus,
  isCampaignStatusFilter,
  LEAD_CANDIDATE_STATUSES,
  listLeadCandidates,
  type LeadCandidateStatus,
} from "@/lib/admin/outbound/queries";

export const metadata: Metadata = {
  title: "Outbound",
  robots: { index: false, follow: false },
};

export default async function AdminOutboundPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; campaign?: string }>;
}) {
  const params = await searchParams;
  const filter =
    params.filter &&
    (LEAD_CANDIDATE_STATUSES as readonly string[]).includes(params.filter)
      ? (params.filter as LeadCandidateStatus)
      : "all";
  const campaign =
    params.campaign && isCampaignStatusFilter(params.campaign)
      ? params.campaign
      : "all";

  const tools = getAdminToolLinks();
  const [{ rows, error }, checklist, approved, campaignCounts] =
    await Promise.all([
      listLeadCandidates(
        filter === "all" && campaign === "all"
          ? undefined
          : {
              status: filter === "all" ? undefined : filter,
              campaign: campaign === "all" ? undefined : campaign,
            },
      ),
      listCheckedChecklistKeys("instantly-preflight"),
      listLeadCandidates({ status: "approved" }),
      countLeadsByCampaignStatus(),
    ]);

  const exportReady = (approved.error ? [] : approved.rows).filter(
    (row) => row.email,
  ).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl tracking-tight">Outbound</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            CLI finds leads — review here, then download Instantly CSV. Never
            import cold lists into Listmonk.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/outbound/map">Map</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/outbound/suppression">Suppression</Link>
          </Button>
        </div>
      </div>

      <section className="space-y-3 rounded-lg border border-border bg-card px-4 py-5">
        <h3 className="font-medium">1. Import</h3>
        <p className="text-sm text-muted-foreground">
          Run locally, then upload the full leads CSV from{" "}
          <code className="font-mono text-xs">data/lead-finder/out/</code>.
        </p>
        <pre className="overflow-x-auto rounded-md bg-muted px-3 py-2 font-mono text-xs">
          pnpm lead-finder --verticals=trades,pro
        </pre>
        <OutboundImportForm />
      </section>

      <section className="space-y-3">
        <h3 className="font-medium">2. Review</h3>
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : (
          <OutboundReviewList
            rows={rows}
            filter={filter === "all" ? "all" : filter}
            campaign={campaign === "all" ? "all" : campaign}
          />
        )}
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card px-4 py-5">
        <h3 className="font-medium">3. Send</h3>
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{exportReady}</span>{" "}
          approved with email — ready to download.
        </p>
        <p className="text-xs text-muted-foreground">
          Optional Instantly variable{" "}
          <code className="font-mono">{"{{personalization}}"}</code> maps to the
          CSV <code className="font-mono">personalization</code> column (empty
          ok).
        </p>
        <div className="flex flex-wrap gap-2">
          {exportReady > 0 ? (
            <Button asChild size="sm">
              <Link href="/admin/outbound/export">Download Instantly CSV</Link>
            </Button>
          ) : (
            <Button size="sm" disabled>
              Download Instantly CSV
            </Button>
          )}
          <Button asChild size="sm" variant="outline">
            <a href={tools.instantly} target="_blank" rel="noreferrer">
              Open Instantly ↗
            </a>
          </Button>
        </div>

        <div className="flex flex-wrap gap-4 pt-2 text-sm">
          <span className="text-muted-foreground">
            Exported:{" "}
            <span className="font-medium text-foreground">
              {campaignCounts.error ? "—" : campaignCounts.exported}
            </span>
          </span>
          <span className="text-muted-foreground">
            Sent:{" "}
            <span className="font-medium text-foreground">
              {campaignCounts.error ? "—" : campaignCounts.sent}
            </span>
          </span>
          <span className="text-muted-foreground">
            Replied:{" "}
            <span className="font-medium text-foreground">
              {campaignCounts.error ? "—" : campaignCounts.replied}
            </span>
          </span>
        </div>

        <details className="pt-2">
          <summary className="cursor-pointer text-sm text-muted-foreground">
            Preflight checklist (advisory)
          </summary>
          <div className="mt-3">
            <AdminChecklist
              checklistKey="instantly-preflight"
              items={INSTANTLY_PREFLIGHT_ITEMS}
              checkedKeys={checklist.error ? [] : checklist.keys}
            />
          </div>
        </details>
      </section>
    </div>
  );
}
