import { beforeEach, describe, expect, it, vi } from "vitest";

const listDoNotContact = vi.fn();

vi.mock("./queries", () => ({
  listDoNotContact: (...args: unknown[]) => listDoNotContact(...args),
}));

import { buildInstantlyCsv, countApprovedReady } from "./instantly-csv";

describe("buildInstantlyCsv", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listDoNotContact.mockResolvedValue({ rows: [], error: null });
  });

  it("exports approved+email rows with personalization column", async () => {
    const { csv, skipped, includedIds } = await buildInstantlyCsv([
      {
        id: "lead-1",
        email: "a@acme.com",
        name: "Acme",
        website: "https://acme.com",
        phone: null,
        city: "Northport, AL",
        score: 40,
        reasons: ["thin"],
        status: "approved",
        personalization: "Saw your Northport site looks thin on services.",
      },
      {
        id: "lead-2",
        email: "b@acme.com",
        name: "Ready",
        website: null,
        phone: null,
        city: "Northport, AL",
        score: 30,
        reasons: [],
        status: "ready",
        personalization: null,
      },
      {
        id: "lead-3",
        email: null,
        name: "NoMail",
        website: null,
        phone: null,
        city: "Northport, AL",
        score: 10,
        reasons: [],
        status: "approved",
        personalization: null,
      },
      {
        id: "lead-4",
        email: "empty@acme.com",
        name: "Empty",
        website: null,
        phone: null,
        city: "Northport, AL",
        score: 10,
        reasons: [],
        status: "approved",
        personalization: null,
      },
    ]);

    expect(csv).toContain(
      "email,companyName,website,phone,city,score,reasons,personalization",
    );
    expect(csv).toContain("a@acme.com");
    expect(csv).toContain("Saw your Northport site looks thin on services.");
    expect(csv).toContain("empty@acme.com");
    expect(csv).not.toContain("b@acme.com");
    expect(skipped).toBe(0);
    expect(includedIds).toEqual(["lead-1", "lead-4"]);
    expect(
      countApprovedReady([
        {
          email: "a@acme.com",
          name: "Acme",
          website: null,
          phone: null,
          city: "Northport, AL",
          score: 1,
          reasons: [],
          status: "approved",
        },
      ]),
    ).toBe(1);
  });

  it("skips approved leads blocked by the DNC list", async () => {
    listDoNotContact.mockResolvedValue({
      rows: [
        { email_or_domain: "blocked.com", reason: "test", added_at: "now" },
      ],
      error: null,
    });

    const { csv, skipped, includedIds } = await buildInstantlyCsv([
      {
        id: "lead-1",
        email: "ok@acme.com",
        name: "Acme",
        website: "https://acme.com",
        status: "approved",
        score: 40,
        reasons: [],
        city: "Northport, AL",
        phone: null,
        personalization: null,
      },
      {
        id: "lead-2",
        email: "contact@blocked.com",
        name: "Blocked Co",
        website: "https://blocked.com",
        status: "approved",
        score: 40,
        reasons: [],
        city: "Northport, AL",
        phone: null,
        personalization: null,
      },
      {
        id: "lead-3",
        email: "another@blocked.com",
        name: "Blocked Also",
        website: null,
        status: "approved",
        score: 40,
        reasons: [],
        city: "Northport, AL",
        phone: null,
        personalization: null,
      },
    ]);

    expect(csv).toContain("ok@acme.com");
    expect(csv).not.toContain("blocked.com");
    expect(skipped).toBe(2);
    expect(includedIds).toEqual(["lead-1"]);
  });
});
