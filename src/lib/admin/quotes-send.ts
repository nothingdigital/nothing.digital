import { env } from "@/lib/env";
import { ensureQuotePdf } from "@/lib/admin/quotes-queries";
import { sendQuoteSentEmail } from "@/lib/quotes/send-quote-email";
import { updateQuoteSentEmailedAt } from "@/lib/admin/quotes-queries";

export async function sendQuoteToClient(
  quoteId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const generated = await ensureQuotePdf(quoteId);
  if (!generated.ok) {
    return { ok: false, error: generated.error };
  }

  const siteUrl =
    env.public.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
    "https://nothing.digital";
  const viewUrl = `${siteUrl}/v/${generated.viewToken}`;

  const sent = await sendQuoteSentEmail({
    to: generated.client.primary_email,
    clientName: generated.client.name,
    number: generated.quote.number,
    title: generated.quote.title,
    amount_cents: generated.quote.amount_cents,
    currency: generated.quote.currency,
    expires_at: generated.quote.expires_at,
    viewUrl,
  });

  if (!sent.ok) {
    return { ok: false, error: sent.error };
  }

  const stamped = await updateQuoteSentEmailedAt(quoteId);
  if (!stamped.ok) {
    console.warn(
      "[sendQuoteToClient] email sent but timestamp update failed:",
      stamped.error,
    );
  }

  return { ok: true };
}
