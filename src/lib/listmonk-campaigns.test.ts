import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  env: {
    private: {
      LISTMONK_URL: undefined as string | undefined,
      LISTMONK_API_KEY: undefined as string | undefined,
      LISTMONK_LIST_ID: undefined as string | undefined,
    },
  },
}));

import { env } from "@/lib/env";
import { createDraftCampaign } from "@/lib/listmonk-campaigns";

describe("createDraftCampaign", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    env.private.LISTMONK_URL = undefined;
    env.private.LISTMONK_API_KEY = undefined;
    env.private.LISTMONK_LIST_ID = undefined;
  });

  it("returns unconfigured when env missing", async () => {
    await expect(
      createDraftCampaign({ subject: "Hi", htmlBody: "<p>Hi</p>" }),
    ).resolves.toEqual({ ok: false, error: "unconfigured" });
  });

  it("creates a draft campaign with the configured list id", async () => {
    env.private.LISTMONK_URL = "https://newsletter.example.com";
    env.private.LISTMONK_API_KEY = "api_user:test-token";
    env.private.LISTMONK_LIST_ID = "7";

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => "",
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      createDraftCampaign({
        subject: "Newsletter subject",
        htmlBody: "<p>Hello</p>",
        preheader: "Preview line",
      }),
    ).resolves.toEqual({ ok: true });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://newsletter.example.com/api/campaigns",
      expect.objectContaining({
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "token api_user:test-token",
        },
        body: expect.stringContaining('"lists":[7]'),
      }),
    );
  });
});
