import { afterEach, describe, expect, it, vi } from "vitest";

describe("external-events runtime verification", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("runs against the installed core artifact under the repository Node runtime", async () => {
    vi.stubEnv("VITE_BASE_SEPOLIA_ANCHOR_ADDRESS", "0x0000000000000000000000000000000000000002");
    const { verifyExternalEventsRuntime } = await import("./external-events.runtime.verify");
    await expect(verifyExternalEventsRuntime()).resolves.toBe(
      "external-events runtime verification passed"
    );
  });
});
