import type { Metadata } from "next";
import Link from "next/link";

import { createQuoteAction } from "@/app/admin/quotes/actions";
import { AdminField, adminControlClass } from "@/components/admin/admin-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listClients, nextQuoteNumber } from "@/lib/admin/client-ops-queries";

export const metadata: Metadata = {
  title: "New quote",
  robots: { index: false, follow: false },
};

export default async function AdminNewQuotePage() {
  const [{ rows: clients, error }, { number }] = await Promise.all([
    listClients(),
    nextQuoteNumber(),
  ]);

  const issuedDefault = new Date().toISOString().slice(0, 10);
  const expires = new Date();
  expires.setDate(expires.getDate() + 30);
  const expiresDefault = expires.toISOString().slice(0, 10);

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
          / New quote
        </p>
        <h2 className="mt-2 font-display text-3xl tracking-tight">New quote</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Pick a client and fill in the proposal details.
        </p>
      </div>

      {error ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {!error && clients.length === 0 ? (
        <div className="space-y-2 rounded-lg border border-border bg-card px-4 py-5 text-sm">
          <p className="font-medium text-foreground">No clients yet.</p>
          <p className="text-muted-foreground">
            Create a client before drafting a quote.
          </p>
          <Link
            href="/admin/clients/new"
            className="inline-block text-primary underline-offset-4 hover:underline"
          >
            New client
          </Link>
        </div>
      ) : null}

      {!error && clients.length > 0 ? (
        <form action={createQuoteAction} className="max-w-xl space-y-4">
          <input type="hidden" name="number" value={number} />
          <input type="hidden" name="status" value="draft" />
          <input type="hidden" name="currency" value="USD" />
          <input type="hidden" name="issued_at" value={issuedDefault} />

          <AdminField label="Client" htmlFor="client_id">
            <select
              id="client_id"
              name="client_id"
              required
              defaultValue=""
              className={adminControlClass}
            >
              <option value="" disabled>
                Select a client
              </option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>
          </AdminField>

          <AdminField label="Title" htmlFor="title">
            <Input
              id="title"
              name="title"
              required
              placeholder="Website redesign proposal"
            />
          </AdminField>

          <AdminField label="Amount (USD)" htmlFor="amount">
            <Input
              id="amount"
              name="amount"
              required
              inputMode="decimal"
              placeholder="5000.00"
            />
          </AdminField>

          <AdminField label="Expires" htmlFor="expires_at">
            <Input
              id="expires_at"
              name="expires_at"
              type="date"
              defaultValue={expiresDefault}
            />
          </AdminField>

          <AdminField label="Notes" htmlFor="notes">
            <textarea
              id="notes"
              name="notes"
              className="flex min-h-[88px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </AdminField>

          <Button type="submit">Create quote</Button>
        </form>
      ) : null}
    </div>
  );
}
