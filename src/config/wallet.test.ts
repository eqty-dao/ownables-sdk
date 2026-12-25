import { afterEach, describe, expect, it, vi } from "vitest";
import { createWalletConfig } from "./wallet";

afterEach(() => vi.unstubAllEnvs());

describe("wallet startup without WalletConnect", () => {
  it.each([undefined, "", "  "])("supports browser wallets with project ID %s", (projectId) => {
    vi.stubEnv("VITE_WALLETCONNECT_PROJECT_ID", projectId);
    const config = createWalletConfig();
    expect(config.chains.map((chain) => chain.id)).toEqual([84532, 8453]);
    expect(config.connectors.some((connector) => connector.type === "injected")).toBe(true);
    expect(config.connectors.some((connector) => connector.type === "walletConnect")).toBe(false);
  });
});
