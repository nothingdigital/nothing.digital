import { describe, expect, it } from "vitest";

import { selectStaleLeads, summarizePipeline } from "./pipeline";

const now = new Date("2026-08-09T12:00:00.000Z");
const daysAgo = (n: number) =>
  new Date(now.getTime() - n * 24 * 60 * 60 * 1000).toISOString();

describe("summarizePipeline", () => {
  it("counts each funnel stage", () => {
    const counts = summarizePipeline({
      inbox: [
        { status: "new" },
        { status: "new" },
        { status: "read" },
        { status: "replied" },
        { status: "archived" },
      ],
      outbound: [
        { status: "needs_email" },
        { status: "ready" },
        { status: "approved" },
        { status: "suppressed" },
      ],
      clients: [
        { status: "lead" },
        { status: "active" },
        { status: "active" },
        { status: "churned" },
      ],
    });

    expect(counts).toEqual({
      inboxNew: 2,
      inboxReplied: 2,
      outboundReady: 1,
      outboundApproved: 1,
      clientLeads: 1,
      clientsActive: 2,
    });
  });

  it("handles empty inputs", () => {
    expect(summarizePipeline({ inbox: [], outbound: [], clients: [] })).toEqual(
      {
        inboxNew: 0,
        inboxReplied: 0,
        outboundReady: 0,
        outboundApproved: 0,
        clientLeads: 0,
        clientsActive: 0,
      },
    );
  });
});

describe("selectStaleLeads", () => {
  it("flags inbox new/read older than 3 days by updated_at", () => {
    const stale = selectStaleLeads({
      now,
      inbox: [
        { id: "a", status: "new", name: "Fresh", created_at: daysAgo(1) },
        {
          id: "b",
          status: "read",
          name: "Old",
          created_at: daysAgo(30),
          updated_at: daysAgo(5),
        },
        { id: "c", status: "replied", created_at: daysAgo(30) },
        { id: "d", status: "archived", created_at: daysAgo(30) },
      ],
      outbound: [],
    });

    expect(stale.map((row) => row.id)).toEqual(["b"]);
    expect(stale[0].ageDays).toBe(5);
    expect(stale[0].kind).toBe("inbox");
  });

  it("flags outbound needs_email/ready older than 7 days", () => {
    const stale = selectStaleLeads({
      now,
      inbox: [],
      outbound: [
        { id: "a", status: "ready", name: "Old", created_at: daysAgo(9) },
        { id: "b", status: "ready", name: "New", created_at: daysAgo(2) },
        { id: "c", status: "approved", created_at: daysAgo(30) },
        { id: "d", status: "needs_email", created_at: daysAgo(7) },
      ],
    });

    expect(stale.map((row) => row.id)).toEqual(["a", "d"]);
  });

  it("sorts oldest first and caps at the limit", () => {
    const inbox = Array.from({ length: 10 }, (_, i) => ({
      id: `i${i}`,
      status: "new",
      created_at: daysAgo(4 + i),
    }));
    const stale = selectStaleLeads({ now, inbox, outbound: [], limit: 3 });

    expect(stale.map((row) => row.id)).toEqual(["i9", "i8", "i7"]);
  });

  it("prefers updated_at over created_at for age", () => {
    const stale = selectStaleLeads({
      now,
      inbox: [
        {
          id: "a",
          status: "new",
          created_at: daysAgo(60),
          updated_at: daysAgo(1),
        },
      ],
      outbound: [],
    });

    expect(stale).toEqual([]);
  });
});
