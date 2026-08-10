import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/admin/auth";
import { getLeadCandidate } from "@/lib/admin/outbound/queries";
import { getContactSubmission } from "@/lib/admin/queries";
import type {
  DraftNudgeResponse,
  LeadKind,
} from "@/lib/admin/stale-lead-nudge";

type DraftContent = {
  subject: string;
  html: string;
  text: string;
};

const SUBJECT = "Checking in — Nothing.Digital";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function wrapHtml(body: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(SUBJECT)}</title>
  </head>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111; background: #f8f8f8; margin: 0; padding: 40px 20px;">
    <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.05);">
      <div style="background: #111; color: white; padding: 32px 24px; text-align: center;">
        <div style="font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">Nothing.Digital</div>
      </div>
      <div style="padding: 40px 32px; line-height: 1.6; color: #333;">
        ${body}
      </div>
      <div style="background: #f8f8f8; padding: 24px; text-align: center; font-size: 12px; color: #666; border-top: 1px solid #eee;">
        <a href="https://nothing.digital" style="color: #111; text-decoration: none;">nothing.digital</a>
      </div>
    </div>
  </body>
</html>`;
}

function inboxNudge(
  name: string,
  row: {
    message: string;
    service: string | null;
    budget: string | null;
    timeline: string | null;
    company: string | null;
  },
): DraftContent {
  const detailParts: string[] = [];
  if (row.service) detailParts.push(`service: ${row.service}`);
  if (row.budget) detailParts.push(`budget: ${row.budget}`);
  if (row.timeline) detailParts.push(`timeline: ${row.timeline}`);
  const detail = detailParts.length > 0 ? ` (${detailParts.join(", ")})` : "";
  const firstName = name.split(" ")[0] ?? name;

  const text = `Hi ${firstName},\n\nI wanted to check in on the project you reached out about${detail}.\n\nYour original note:\n${row.message}\n\nAre you still exploring this? If so, I'd love to find a time to talk through it.\n\nBest,\nNothing.Digital`;

  const htmlBody = `
    <p>Hi ${escapeHtml(firstName)},</p>
    <p>I wanted to check in on the project you reached out about${escapeHtml(detail)}.</p>
    <p><strong>Your original note:</strong></p>
    <blockquote style="margin: 0 0 24px; padding: 16px 20px; background: #f8f9fa; border-left: 4px solid #111; color: #555; white-space: pre-wrap;">${escapeHtml(row.message)}</blockquote>
    <p>Are you still exploring this? If so, I'd love to find a time to talk through it.</p>
    <p>Best,<br />Nothing.Digital</p>
  `;

  return { subject: SUBJECT, html: wrapHtml(htmlBody), text };
}

function outboundNudge(
  name: string,
  row: {
    website: string | null;
    city: string;
    vertical: string | null;
    query: string | null;
    personalization: string | null;
  },
): DraftContent {
  const firstName = name.split(" ")[0] ?? name;
  const detailParts: string[] = [];
  if (row.city) detailParts.push(`based in ${row.city}`);
  if (row.vertical) detailParts.push(row.vertical);
  const detail = detailParts.length > 0 ? ` — ${detailParts.join(" ")}` : "";
  const websiteLine = row.website ? `\nWebsite: ${row.website}` : "";
  const personalizationLine = row.personalization
    ? `\n\nWhy we reached out:\n${row.personalization}`
    : "";

  const text = `Hi ${firstName},\n\nI wanted to follow up on the note I sent about Nothing.Digital${detail}.${personalizationLine}${websiteLine}\n\nAre you open to a quick conversation about how we can help?\n\nBest,\nNothing.Digital`;

  const htmlBody = `
    <p>Hi ${escapeHtml(firstName)},</p>
    <p>I wanted to follow up on the note I sent about Nothing.Digital${escapeHtml(detail)}.</p>
    ${row.personalization ? `<p><strong>Why we reached out:</strong></p><p style="white-space: pre-wrap;">${escapeHtml(row.personalization)}</p>` : ""}
    ${row.website ? `<p><a href="${escapeHtml(row.website)}" style="color: #111;">${escapeHtml(row.website)}</a></p>` : ""}
    <p>Are you open to a quick conversation about how we can help?</p>
    <p>Best,<br />Nothing.Digital</p>
  `;

  return { subject: SUBJECT, html: wrapHtml(htmlBody), text };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requireAdmin();

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Lead ID required." }, { status: 400 });
  }

  const { searchParams } = new URL(_request.url);
  const kind: LeadKind =
    searchParams.get("kind") === "outbound" ? "outbound" : "inbox";

  if (kind === "inbox") {
    const { row, error } = await getContactSubmission(id);
    if (error) {
      return NextResponse.json({ error }, { status: 500 });
    }
    if (!row) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }
    if (!row.email) {
      return NextResponse.json(
        { error: "Lead has no email address." },
        { status: 422 },
      );
    }

    const draft = inboxNudge(row.name, {
      message: row.message,
      service: row.service,
      budget: row.budget,
      timeline: row.timeline,
      company: row.company,
    });
    return NextResponse.json({ ...draft, to: row.email });
  }

  const { row, error } = await getLeadCandidate(id);
  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }
  if (!row) {
    return NextResponse.json({ error: "Lead not found." }, { status: 404 });
  }
  if (!row.email) {
    return NextResponse.json(
      { error: "Lead has no email address." },
      { status: 422 },
    );
  }

  const draft = outboundNudge(row.name, {
    website: row.website,
    city: row.city,
    vertical: row.vertical,
    query: row.query,
    personalization: row.personalization,
  });
  return NextResponse.json({ ...draft, to: row.email });
}
