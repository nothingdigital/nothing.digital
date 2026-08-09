import { getFromEmail } from "@/brand";
import { formatCents } from "@/lib/admin/client-ops";
import { documentSentEmailTemplate } from "@/lib/email/templates";
import { getResendClient } from "@/lib/resend";

export type InvoiceEmailPayload = {
  to: string;
  clientName: string;
  number: string;
  title: string;
  amount_cents: number;
  currency: string;
  due_at: string | null;
  viewUrl: string;
  subject?: string;
  coverNote?: string | null;
};

export async function sendInvoiceSentEmail(
  payload: InvoiceEmailPayload,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const resend = getResendClient();
  if (!resend) {
    return { ok: false, error: "Resend is not configured." };
  }

  const amount = formatCents(payload.amount_cents, payload.currency);
  const due = payload.due_at
    ? new Date(payload.due_at).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : null;

  const { error } = await resend.emails.send({
    from: getFromEmail(),
    to: payload.to,
    subject:
      payload.subject?.trim() ||
      `Invoice ${payload.number} from Nothing.Digital`,
    html: documentSentEmailTemplate({
      kind: "invoice",
      clientName: payload.clientName,
      number: payload.number,
      title: payload.title,
      amount,
      dateLabel: "Due",
      date: due,
      viewUrl: payload.viewUrl,
      coverNote: payload.coverNote,
    }),
  });

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
