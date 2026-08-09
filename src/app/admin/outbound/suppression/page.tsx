import type { Metadata } from "next";
import Link from "next/link";

import { removeDoNotContactAction } from "@/app/admin/outbound/actions";
import { Button } from "@/components/ui/button";
import { listDoNotContact } from "@/lib/admin/outbound/queries";

export const metadata: Metadata = {
  title: "Suppression list",
  robots: { index: false, follow: false },
};

export default async function AdminOutboundSuppressionPage() {
  const { rows, error } = await listDoNotContact();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl tracking-tight">
            Do-not-contact list
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Exact-match suppression for emails or domains. Removing a row
            re-allows the address.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/admin/outbound">← Outbound</Link>
        </Button>
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          No addresses suppressed.
        </p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="px-4 py-2 text-left font-medium">
                  Email / domain
                </th>
                <th className="px-4 py-2 text-left font-medium">Reason</th>
                <th className="px-4 py-2 text-left font-medium">Added</th>
                <th className="px-4 py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="px-4 py-3 font-mono text-xs">
                    {row.email_or_domain}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {row.reason ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(row.added_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <form action={removeDoNotContactAction}>
                      <input
                        type="hidden"
                        name="email_or_domain"
                        value={row.email_or_domain}
                      />
                      <Button type="submit" size="sm" variant="outline">
                        Remove
                      </Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
