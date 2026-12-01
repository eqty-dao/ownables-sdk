import { afterEach, describe, expect, it, vi } from "vitest";
import { createE2EViemClients } from "./E2EWallet";

const { signTypedData } = vi.hoisted(() => ({ signTypedData: vi.fn() }));
vi.mock("viem", async (importOriginal) => ({
  ...await importOriginal<typeof import("viem")>(),
  createWalletClient: () => ({ signTypedData }),
  createPublicClient: () => ({}),
}));

afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

describe("Automatic demo signatures", () => {
  it("waits two seconds before signing, then returns the signature", async () => {
    vi.useFakeTimers();
    signTypedData.mockResolvedValueOnce("0xsigned");
    const { walletClient, address } = createE2EViemClients(84532);
    const parameters = { account: address, types: { Event: [] }, primaryType: "Event", message: {} } as const;
    const signature = walletClient.signTypedData(parameters);
    await vi.advanceTimersByTimeAsync(1_999);
    expect(signTypedData).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(signTypedData).toHaveBeenCalledWith(parameters);
    await expect(signature).resolves.toBe("0xsigned");
  });

  it("preserves a signing failure after the delay", async () => {
    vi.useFakeTimers();
    signTypedData.mockRejectedValueOnce(new Error("Signing failed"));
    const { walletClient, address } = createE2EViemClients(84532);
    const signature = walletClient.signTypedData({ account: address, types: { Event: [] }, primaryType: "Event", message: {} });
    const failed = expect(signature).rejects.toThrow("Signing failed");
    await vi.advanceTimersByTimeAsync(2_000);
    await failed;
  });
});
