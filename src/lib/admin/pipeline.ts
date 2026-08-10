// ponytail: pure reads over rows we already list elsewhere. Funnel = inbox → outbound → clients. No bookings table — Calendly is SoT for calls.
const DAY_MS = 24 * 60 * 60 * 1000;

export const INBOX_STALE_DAYS = 3;
export const OUTBOUND_STALE_DAYS = 7;
export const STALE_LEAD_LIMIT = 8;

type InboxLike = {
  id: string;
  status: string;
  name?: string | null;
  email?: string | null;
  created_at: string;
  updated_at?: string | null;
};

type OutboundLike = {
  id: string;
  status: string;
  name?: string | null;
  created_at: string;
  updated_at?: string | null;
};

type ClientLike = { id: string; status: string };

export type PipelineCounts = {
  inboxNew: number;
  inboxReplied: number;
  outboundReady: number;
  outboundApproved: number;
  clientLeads: number;
  clientsActive: number;
};

export function summarizePipeline(input: {
  inbox: Array<Pick<InboxLike, "status">>;
  outbound: Array<Pick<OutboundLike, "status">>;
  clients: Array<Pick<ClientLike, "status">>;
}): PipelineCounts {
  const count = <T extends { status: string }>(
    rows: T[],
    statuses: readonly string[],
  ) => rows.filter((row) => statuses.includes(row.status)).length;

  return {
    inboxNew: count(input.inbox, ["new"]),
    inboxReplied: count(input.inbox, ["read", "replied"]),
    outboundReady: count(input.outbound, ["ready"]),
    outboundApproved: count(input.outbound, ["approved"]),
    clientLeads: count(input.clients, ["lead"]),
    clientsActive: count(input.clients, ["active"]),
  };
}

export type StaleLead = {
  kind: "inbox" | "outbound";
  id: string;
  label: string;
  status: string;
  ageDays: number;
  href: string;
};

function ageInDays(timestamp: string | null | undefined, now: Date): number {
  if (!timestamp) return 0;
  const time = new Date(timestamp).getTime();
  if (Number.isNaN(time)) return 0;
  return Math.max(0, Math.floor((now.getTime() - time) / DAY_MS));
}

/** Leads untouched longer than their threshold — inbox new/read vs. outbound needs_email/ready. Oldest first, capped. */
export function selectStaleLeads(input: {
  inbox: InboxLike[];
  outbound: OutboundLike[];
  now?: Date;
  inboxDays?: number;
  outboundDays?: number;
  limit?: number;
}): StaleLead[] {
  const now = input.now ?? new Date();
  const inboxDays = input.inboxDays ?? INBOX_STALE_DAYS;
  const outboundDays = input.outboundDays ?? OUTBOUND_STALE_DAYS;
  const limit = input.limit ?? STALE_LEAD_LIMIT;

  const stale: StaleLead[] = [];

  for (const row of input.inbox) {
    if (row.status !== "new" && row.status !== "read") continue;
    const ageDays = ageInDays(row.updated_at ?? row.created_at, now);
    if (ageDays < inboxDays) continue;
    stale.push({
      kind: "inbox",
      id: row.id,
      label: row.name?.trim() || row.email?.trim() || "Contact",
      status: row.status,
      ageDays,
      href: `/admin/inbox?status=${row.status}`,
    });
  }

  for (const row of input.outbound) {
    if (row.status !== "needs_email" && row.status !== "ready") continue;
    const ageDays = ageInDays(row.updated_at ?? row.created_at, now);
    if (ageDays < outboundDays) continue;
    stale.push({
      kind: "outbound",
      id: row.id,
      label: row.name?.trim() || "Lead",
      status: row.status,
      ageDays,
      href: "/admin/outbound",
    });
  }

  stale.sort((a, b) => b.ageDays - a.ageDays);
  return stale.slice(0, limit);
}
