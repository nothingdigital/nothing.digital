import { NextRequest, NextResponse } from "next/server";

import { getFromEmail } from "@/brand";
import { getAdminEmails } from "@/lib/admin/config";
import { loadTodayLoopCollection } from "@/lib/admin/loops/load-today";
import { opsDigestEmailTemplate } from "@/lib/email/templates";
import { env } from "@/lib/env";
import { getResendClient } from "@/lib/resend";

// ponytail: Vercel cron invokes this route directly; Authorization header is the only gate.
export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = request.headers.get("authorization");
  const expected = env.private.CRON_SECRET;

  if (!expected || auth !== `Bearer ${expected}`) {
    return NextResponse.json(
      { ok: false, sentTo: [], error: "Unauthorized" },
      { status: 401 },
    );
  }

  const adminEmails = getAdminEmails();
  if (adminEmails.length === 0) {
    return NextResponse.json(
      { ok: false, sentTo: [], error: "No admin emails configured" },
      { status: 503 },
    );
  }

  const resend = getResendClient();
  if (!resend) {
    return NextResponse.json(
      { ok: false, sentTo: [], error: "Resend client unavailable" },
      { status: 503 },
    );
  }

  let loops;
  try {
    loops = await loadTodayLoopCollection();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[daily-ops-digest] failed to load loops:", message);
    return NextResponse.json(
      { ok: false, sentTo: [], error: `Failed to load loops: ${message}` },
      { status: 500 },
    );
  }

  const { collection, dataError, glance, readyLeadCount } = loops;
  const siteUrl =
    env.public.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
    "https://nothing.digital";
  const { html, text } = opsDigestEmailTemplate({
    openLoops: collection.open,
    glance,
    readyLeadCount,
    dataError,
    adminUrl: siteUrl,
  });

  const from = getFromEmail();
  const sentTo: string[] = [];
  const errors: string[] = [];

  for (const email of adminEmails) {
    try {
      await resend.emails.send({
        from,
        to: email,
        subject: "Daily ops digest — Nothing.Digital",
        html,
        text,
      });
      sentTo.push(email);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[daily-ops-digest] failed to send to ${email}:`, message);
      errors.push(`${email}: ${message}`);
    }
  }

  if (sentTo.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        sentTo,
        error: errors.join("; ") || "All sends failed",
      },
      { status: 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    sentTo,
    error: errors.length > 0 ? errors.join("; ") : undefined,
  });
}
