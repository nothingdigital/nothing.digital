import type { Metadata } from "next";
import Link from "next/link";

import { LoopList, RecentlyClosedLoops } from "@/components/admin/loop-list";
import { OpsBriefPanel } from "@/components/admin/ops-brief-panel";
import { StaleLeadNudgeButton } from "@/components/admin/stale-lead-nudge";
import { UmamiStatsPanel } from "@/components/admin/umami-stats-panel";
import { listClients } from "@/lib/admin/client-ops-queries";
import { loadTodayLoopCollection } from "@/lib/admin/loops/load-today";
import { listLeadCandidates } from "@/lib/admin/outbound/queries";
import { selectStaleLeads, summarizePipeline } from "@/lib/admin/pipeline";
import { listContactSubmissions } from "@/lib/admin/queries";
import { isAiEnabled } from "@/lib/ai";

export const metadata: Metadata = {
  title: "Home",
  robots: { index: false, follow: false },
};

const glanceCards = [
  {
    key: "inbox" as const,
    label: "New inbox",
    href: "/admin/inbox?status=new",
    hint: "Contact submissions waiting triage",
  },
  {
    key: "overdue" as const,
    label: "Overdue invoices",
    href: "/admin/billing?overdue=1",
    hint: "Past due or marked overdue",
  },
  {
    key: "work" as const,
    label: "Open work",
    href: "/admin/work",
    hint: "Work items not marked done",
  },
] as const;

export default async function AdminIndexPage() {
  const [{ collection, dataError, glance }, inbox, outbound, clients] =
    await Promise.all([
      loadTodayLoopCollection(),
      listContactSubmissions(),
      listLeadCandidates(),
      listClients(),
    ]);

  const pipeline = summarizePipeline({
    inbox: inbox.rows,
    outbound: outbound.rows,
    clients: clients.rows,
  });
  const staleLeads = selectStaleLeads({
    inbox: inbox.rows,
    outbound: outbound.rows,
  });

  const pipelineStages = [
    {
      key: "inboxNew" as const,
      label: "New contacts",
      href: "/admin/inbox?status=new",
    },
    {
      key: "inboxReplied" as const,
      label: "In conversation",
      href: "/admin/inbox?status=replied",
    },
    {
      key: "outboundReady" as const,
      label: "Outbound ready",
      href: "/admin/outbound",
    },
    {
      key: "outboundApproved" as const,
      label: "Outbound approved",
      href: "/admin/outbound",
    },
    {
      key: "clientLeads" as const,
      label: "Client leads",
      href: "/admin/clients?status=lead",
    },
    {
      key: "clientsActive" as const,
      label: "Active clients",
      href: "/admin/clients?status=active",
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-3xl tracking-tight">Today</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Open loops first — then the glance counts you already use.
        </p>
      </div>

      {dataError ? (
        <p className="text-sm text-destructive" role="alert">
          {dataError}
        </p>
      ) : null}

      {isAiEnabled() ? <OpsBriefPanel /> : null}

      <section className="space-y-3">
        <LoopList
          loops={collection.open}
          emptyMessage="All caught up. Nothing needs you right now."
        />
        <RecentlyClosedLoops loops={collection.recentlyClosed} />
        {collection.later.length > 0 ? (
          <details className="rounded-lg border border-border px-4 py-3 text-sm">
            <summary className="cursor-pointer text-muted-foreground">
              Later this week ({collection.later.length})
            </summary>
            <div className="mt-3">
              <LoopList
                loops={collection.later}
                emptyMessage="Nothing later."
              />
            </div>
          </details>
        ) : null}
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-medium text-muted-foreground">Pipeline</h3>
        {inbox.error || outbound.error || clients.error ? (
          <p className="text-sm text-destructive" role="alert">
            {inbox.error || outbound.error || clients.error}
          </p>
        ) : null}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {pipelineStages.map((stage) => (
            <li key={stage.key}>
              <Link
                href={stage.href}
                className="block rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:bg-muted/40"
              >
                <p className="text-sm text-muted-foreground">{stage.label}</p>
                <p className="mt-1 font-display text-2xl tracking-tight tabular-nums">
                  {pipeline[stage.key]}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {staleLeads.length > 0 ? (
        <section className="space-y-3">
          <h3 className="text-sm font-medium text-muted-foreground">
            Stale leads ({staleLeads.length})
          </h3>
          <ul className="space-y-2">
            {staleLeads.map((lead) => (
              <li
                key={`${lead.kind}:${lead.id}`}
                className="space-y-2 rounded-lg border border-border bg-card px-4 py-3 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-foreground">
                    {lead.label}{" "}
                    <span className="font-normal text-muted-foreground">
                      · {lead.kind} · {lead.status}
                    </span>
                  </p>
                  <p className="text-muted-foreground">
                    {lead.ageDays}d untouched{" "}
                    <Link
                      href={lead.href}
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      Open
                    </Link>
                  </p>
                </div>
                <StaleLeadNudgeButton id={lead.id} kind={lead.kind} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <UmamiStatsPanel />

      <section className="space-y-3">
        <h3 className="text-sm font-medium text-muted-foreground">Glance</h3>
        <ul className="grid gap-3 sm:grid-cols-3">
          {glanceCards.map((card) => (
            <li key={card.key}>
              <Link
                href={card.href}
                className="block rounded-lg border border-border bg-card px-4 py-5 transition-colors hover:bg-muted/40"
              >
                <p className="text-sm font-medium text-foreground">
                  {card.label}
                </p>
                <p className="mt-2 font-display text-4xl tracking-tight tabular-nums">
                  {glance[card.key] === null ? "—" : glance[card.key]}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {card.hint}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
