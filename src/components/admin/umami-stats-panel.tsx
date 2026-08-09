import { requireAdmin } from "@/lib/admin/auth";
import { env } from "@/lib/env";

const EVENT_NAMES = [
  "contact_submit",
  "newsletter_subscribe",
  "calendly_click",
] as const;

type EventName = (typeof EVENT_NAMES)[number];

type UmamiStatsPayload =
  | {
      ok: true;
      pageviews: number;
      visitors: number;
      events: Record<EventName, number>;
    }
  | {
      ok: false;
      error: string;
    };

async function fetchUmamiStats(): Promise<UmamiStatsPayload> {
  const umamiUrl = env.private.UMAMI_DASHBOARD_URL;
  const apiKey = env.private.UMAMI_API_KEY;
  const websiteId = env.public.NEXT_PUBLIC_UMAMI_WEBSITE_ID;

  if (!umamiUrl || !apiKey || !websiteId) {
    return { ok: false, error: "Umami is not configured." };
  }

  const endAt = Date.now();
  const startAt = endAt - 7 * 24 * 60 * 60 * 1000;

  try {
    const statsRes = await fetch(
      `${umamiUrl}/api/websites/${websiteId}/stats?startAt=${startAt}&endAt=${endAt}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: "no-store",
      },
    );
    if (!statsRes.ok) {
      throw new Error(`Umami stats returned ${statsRes.status}`);
    }

    const stats = (await statsRes.json()) as {
      pageviews?: number;
      visitors?: number;
    };

    const eventCounts: Record<EventName, number> = {
      contact_submit: 0,
      newsletter_subscribe: 0,
      calendly_click: 0,
    };

    await Promise.all(
      EVENT_NAMES.map(async (eventName) => {
        const eventRes = await fetch(
          `${umamiUrl}/api/websites/${websiteId}/events?startAt=${startAt}&endAt=${endAt}&eventName=${encodeURIComponent(eventName)}`,
          {
            headers: { Authorization: `Bearer ${apiKey}` },
            cache: "no-store",
          },
        );
        if (!eventRes.ok) {
          throw new Error(
            `Umami events/${eventName} returned ${eventRes.status}`,
          );
        }
        const eventData = (await eventRes.json()) as { count?: number };
        eventCounts[eventName] = eventData.count ?? 0;
      }),
    );

    return {
      ok: true,
      pageviews: stats.pageviews ?? 0,
      visitors: stats.visitors ?? 0,
      events: eventCounts,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not load stats.",
    };
  }
}

export async function UmamiStatsPanel() {
  await requireAdmin();

  const umamiUrl = env.private.UMAMI_DASHBOARD_URL;
  const payload = await fetchUmamiStats();

  if (!payload.ok) {
    return (
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-muted-foreground">
            Traffic · last 7 days
          </h3>
          {umamiUrl ? (
            <a
              href={umamiUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-primary underline-offset-4 hover:underline"
            >
              Open Umami ↗
            </a>
          ) : null}
        </div>
        <p className="rounded-lg border border-border bg-card px-4 py-3 text-sm text-destructive">
          {payload.error}
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-muted-foreground">
          Traffic · last 7 days
        </h3>
        {umamiUrl ? (
          <a
            href={umamiUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-primary underline-offset-4 hover:underline"
          >
            Open Umami ↗
          </a>
        ) : null}
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <li className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-sm text-muted-foreground">Pageviews</p>
          <p className="mt-1 font-display text-2xl tracking-tight tabular-nums">
            {payload.pageviews}
          </p>
        </li>
        <li className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-sm text-muted-foreground">Visitors</p>
          <p className="mt-1 font-display text-2xl tracking-tight tabular-nums">
            {payload.visitors}
          </p>
        </li>
        <li className="rounded-lg border border-border bg-card px-4 py-3">
          <p className="text-sm text-muted-foreground">Conversions</p>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <p className="font-display text-lg tracking-tight tabular-nums">
                {payload.events.contact_submit}
              </p>
              <p className="text-muted-foreground">Contact</p>
            </div>
            <div>
              <p className="font-display text-lg tracking-tight tabular-nums">
                {payload.events.newsletter_subscribe}
              </p>
              <p className="text-muted-foreground">Newsletter</p>
            </div>
            <div>
              <p className="font-display text-lg tracking-tight tabular-nums">
                {payload.events.calendly_click}
              </p>
              <p className="text-muted-foreground">Calendly</p>
            </div>
          </div>
        </li>
      </ul>
    </section>
  );
}
