import { beforeEach, describe, expect, it, vi } from "vitest";

const loadTodayLoopCollection = vi.fn();
const getAdminEmails = vi.fn();
const getResendClient = vi.fn();
const getFromEmail = vi.fn();

vi.mock("@/lib/env", () => ({
  env: {
    private: { CRON_SECRET: "cron-secret" },
    public: { NEXT_PUBLIC_SITE_URL: "https://nothing.digital" },
  },
}));

vi.mock("@/brand", () => ({
  getFromEmail: (...args: unknown[]) => getFromEmail(...args),
}));

vi.mock("@/lib/admin/config", () => ({
  getAdminEmails: (...args: unknown[]) => getAdminEmails(...args),
}));

vi.mock("@/lib/admin/loops/load-today", () => ({
  loadTodayLoopCollection: (...args: unknown[]) =>
    loadTodayLoopCollection(...args),
}));

vi.mock("@/lib/resend", () => ({
  getResendClient: (...args: unknown[]) => getResendClient(...args),
}));

import { GET } from "./route";

function makeRequest(auth?: string) {
  const headers: Record<string, string> = {};
  if (auth !== undefined) headers.authorization = auth;
  return new Request("http://localhost/api/cron/daily-ops-digest", {
    headers,
  }) as unknown as import("next/server").NextRequest;
}

const baseResult = {
  collection: {
    open: [
      {
        key: "billing::1",
        source: "billing",
        title: "Overdue invoice · Client A",
        detail: "$2,500 overdue",
        href: "/admin/billing?overdue=1",
        priority: 10,
      },
    ],
    later: [],
    recentlyClosed: [],
  },
  dataError: null,
  glance: { inbox: 2, overdue: 1, work: 3 },
  readyLeadCount: 5,
};

describe("GET /api/cron/daily-ops-digest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loadTodayLoopCollection.mockResolvedValue(baseResult);
    getAdminEmails.mockReturnValue(["owner@nothing.digital"]);
    getFromEmail.mockReturnValue("Nothing.Digital <hello@nothing.digital>");
    getResendClient.mockReturnValue({
      emails: {
        send: vi.fn().mockResolvedValue({ id: "email-id" }),
      },
    });
  });

  it("returns 500 when loading loops fails", async () => {
    loadTodayLoopCollection.mockRejectedValue(new Error("db timeout"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await GET(makeRequest("Bearer cron-secret"));

    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.ok).toBe(false);
    expect(json.error).toContain("db timeout");

    errorSpy.mockRestore();
  });

  it("returns 401 when authorization header is missing", async () => {
    const response = await GET(makeRequest());

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      sentTo: [],
      error: "Unauthorized",
    });
  });

  it("returns 401 when authorization header is invalid", async () => {
    const response = await GET(makeRequest("Bearer wrong-secret"));

    expect(response.status).toBe(401);
  });

  it("returns 503 when no admin emails are configured", async () => {
    getAdminEmails.mockReturnValue([]);

    const response = await GET(makeRequest("Bearer cron-secret"));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      sentTo: [],
      error: "No admin emails configured",
    });
  });

  it("returns 503 when Resend client is unavailable", async () => {
    getResendClient.mockReturnValue(null);

    const response = await GET(makeRequest("Bearer cron-secret"));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      sentTo: [],
      error: "Resend client unavailable",
    });
  });

  it("sends the digest to all admin emails and returns 200", async () => {
    getAdminEmails.mockReturnValue([
      "owner@nothing.digital",
      "ops@nothing.digital",
    ]);

    const response = await GET(makeRequest("Bearer cron-secret"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      sentTo: ["owner@nothing.digital", "ops@nothing.digital"],
    });

    const resend = vi.mocked(getResendClient).mock.results[0].value as {
      emails: { send: ReturnType<typeof vi.fn> };
    };
    expect(resend.emails.send).toHaveBeenCalledTimes(2);
    expect(resend.emails.send).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        from: "Nothing.Digital <hello@nothing.digital>",
        to: "owner@nothing.digital",
        subject: "Daily ops digest — Nothing.Digital",
        html: expect.stringContaining("Daily ops digest"),
        text: expect.stringContaining("Daily ops digest"),
      }),
    );
  });

  it("reports partial failures when some sends fail", async () => {
    getAdminEmails.mockReturnValue([
      "owner@nothing.digital",
      "ops@nothing.digital",
    ]);
    getResendClient.mockReturnValue({
      emails: {
        send: vi
          .fn()
          .mockResolvedValueOnce({ id: "email-1" })
          .mockRejectedValueOnce(new Error("bounce")),
      },
    });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await GET(makeRequest("Bearer cron-secret"));

    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.ok).toBe(true);
    expect(json.sentTo).toEqual(["owner@nothing.digital"]);
    expect(json.error).toContain("bounce");

    errorSpy.mockRestore();
  });

  it("returns 502 when all sends fail", async () => {
    getResendClient.mockReturnValue({
      emails: {
        send: vi.fn().mockRejectedValue(new Error("inbox full")),
      },
    });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await GET(makeRequest("Bearer cron-secret"));

    expect(response.status).toBe(502);
    const json = await response.json();
    expect(json.ok).toBe(false);
    expect(json.error).toContain("inbox full");

    errorSpy.mockRestore();
  });
});
