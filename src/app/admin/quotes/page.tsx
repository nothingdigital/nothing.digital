import type { Metadata } from "next";
import Link from "next/link";

import { AdminFilterChip } from "@/components/admin/admin-form";
import { QuoteStatusSelect } from "@/components/admin/client-ops-selects";
import { InvoicePdfLinks } from "@/components/admin/invoice-pdf-links";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  QUOTE_STATUSES,
  formatCents,
  isQuoteStatus,
} from "@/lib/admin/client-ops";
import { listQuotes } from "@/lib/admin/quotes-queries";

export const metadata: Metadata = {
  title: "Quotes",
  robots: { index: false, follow: false },
};

export default async function AdminQuotesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  const statusFilter =
    params.status && isQuoteStatus(params.status) ? params.status : undefined;

  const { rows, error } = await listQuotes({ status: statusFilter });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl tracking-tight">Quotes</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Pre-invoice proposals across clients ({rows.length})
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/quotes/new">New quote</Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <AdminFilterChip
          href="/admin/quotes"
          label="All"
          active={!statusFilter}
        />
        {QUOTE_STATUSES.map((status) => (
          <AdminFilterChip
            key={status}
            href={`/admin/quotes?status=${status}`}
            label={status}
            active={statusFilter === status}
          />
        ))}
      </div>

      {error ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {rows.length === 0 && !error ? (
        <div className="space-y-2 rounded-lg border border-border bg-card px-4 py-5 text-sm">
          <p className="font-medium text-foreground">No quotes yet.</p>
          <p className="text-muted-foreground">
            Create a client first, then draft a quote. Accepted quotes can be
            converted to invoices.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/admin/clients"
              className="text-primary underline-offset-4 hover:underline"
            >
              View clients
            </Link>
            <Link
              href="/admin/quotes/new"
              className="text-primary underline-offset-4 hover:underline"
            >
              New quote
            </Link>
          </div>
        </div>
      ) : null}

      <ul className="space-y-3">
        {rows.map((quote) => {
          const needsEmail = quote.status === "sent" && !quote.sent_emailed_at;
          return (
            <li
              key={quote.id}
              className="rounded-lg border border-border bg-card px-4 py-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">
                    {quote.number} · {quote.title}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <Link
                      href={`/admin/clients/${quote.client_id}?tab=billing`}
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {quote.clients?.name ?? "Client"}
                    </Link>
                    {" · "}
                    {formatCents(quote.amount_cents, quote.currency)}
                    {quote.expires_at
                      ? ` · expires ${new Date(quote.expires_at).toLocaleDateString()}`
                      : ""}
                    <InvoicePdfLinks
                      externalUrl={null}
                      viewToken={quote.view_token}
                      storagePath={quote.storage_path}
                    />
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/admin/quotes/${quote.id}/edit`}
                    className="text-sm text-primary underline-offset-4 hover:underline"
                  >
                    Edit
                  </Link>
                  <Badge variant="secondary">{quote.status}</Badge>
                  <QuoteStatusSelect
                    id={quote.id}
                    status={quote.status}
                    clientId={quote.client_id}
                  />
                </div>
              </div>
              {needsEmail ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  Marked sent but not emailed yet.
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
