import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  convertQuoteToInvoiceAction,
  generateQuotePdfAction,
  markQuoteAcceptedAction,
  sendQuoteEmailAction,
  updateQuoteAction,
} from "@/app/admin/quotes/actions";
import {
  AdminField,
  adminControlClass,
  adminTextareaClass,
} from "@/components/admin/admin-form";
import { InvoicePdfLinks } from "@/components/admin/invoice-pdf-links";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QUOTE_STATUSES } from "@/lib/admin/client-ops";
import { getClient } from "@/lib/admin/client-ops-queries";
import { getQuote } from "@/lib/admin/quotes-queries";

export const metadata: Metadata = {
  title: "Edit quote",
  robots: { index: false, follow: false },
};

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toISOString().slice(0, 10);
}

export default async function AdminEditQuotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { row: quote, error } = await getQuote(id);
  if (error) {
    return (
      <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
        {error}
      </p>
    );
  }
  if (!quote) {
    notFound();
  }

  const { row: client, error: clientError } = await getClient(quote.client_id);
  if (clientError) {
    return (
      <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
        {clientError}
      </p>
    );
  }
  if (!client) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">
          <Link
            href="/admin/quotes"
            className="underline-offset-4 hover:underline"
          >
            Quotes
          </Link>{" "}
          / Edit quote
        </p>
        <h2 className="mt-2 font-display text-3xl tracking-tight">
          Edit quote
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {client.name} · {quote.number}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          <InvoicePdfLinks
            externalUrl={null}
            viewToken={quote.view_token}
            storagePath={quote.storage_path}
          />
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <form
          action={generateQuotePdfAction.bind(null, quote.id, client.id)}
          className="max-w-xl"
        >
          <Button type="submit" variant="secondary">
            Generate PDF
          </Button>
        </form>

        {quote.view_token ? (
          <form
            action={sendQuoteEmailAction.bind(null, quote.id, client.id)}
            className="max-w-xl"
          >
            <Button type="submit" variant="outline">
              Send to client
            </Button>
          </form>
        ) : null}

        {quote.status !== "accepted" ? (
          <form
            action={markQuoteAcceptedAction.bind(null, quote.id, client.id)}
            className="max-w-xl"
          >
            <Button type="submit" variant="outline">
              Mark accepted
            </Button>
          </form>
        ) : null}

        {quote.status === "accepted" ? (
          <form
            action={convertQuoteToInvoiceAction.bind(null, quote.id, client.id)}
            className="max-w-xl"
          >
            <Button type="submit">Convert to invoice</Button>
          </form>
        ) : null}
      </div>

      <form action={updateQuoteAction} className="max-w-xl space-y-4">
        <input type="hidden" name="id" value={quote.id} />
        <input type="hidden" name="client_id" value={client.id} />
        <input type="hidden" name="currency" value={quote.currency} />

        <AdminField label="Number" htmlFor="number">
          <Input
            id="number"
            name="number"
            defaultValue={quote.number}
            required
          />
        </AdminField>

        <AdminField label="Title" htmlFor="title">
          <Input id="title" name="title" required defaultValue={quote.title} />
        </AdminField>

        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Amount (USD)" htmlFor="amount">
            <Input
              id="amount"
              name="amount"
              required
              inputMode="decimal"
              defaultValue={(quote.amount_cents / 100).toFixed(2)}
            />
          </AdminField>
          <AdminField label="Status" htmlFor="status">
            <select
              id="status"
              name="status"
              defaultValue={quote.status}
              className={adminControlClass}
            >
              {QUOTE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </AdminField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Issued" htmlFor="issued_at">
            <Input
              id="issued_at"
              name="issued_at"
              type="date"
              defaultValue={toDateInputValue(quote.issued_at)}
            />
          </AdminField>
          <AdminField label="Expires" htmlFor="expires_at">
            <Input
              id="expires_at"
              name="expires_at"
              type="date"
              defaultValue={toDateInputValue(quote.expires_at)}
            />
          </AdminField>
        </div>

        <AdminField label="Notes" htmlFor="notes">
          <textarea
            id="notes"
            name="notes"
            className={adminTextareaClass}
            defaultValue={quote.notes ?? ""}
          />
        </AdminField>

        <Button type="submit">Save quote</Button>
      </form>
    </div>
  );
}
