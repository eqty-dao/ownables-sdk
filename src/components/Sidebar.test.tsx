import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Sidebar from "./Sidebar";

const state = vi.hoisted(() => ({
  anchorAddress: null as string | null,
  eqty: { getAnchorEqtyAllowance: vi.fn() },
  events: { anchoring: false, setAnchoring: vi.fn() },
  showError: vi.fn(),
}));
vi.mock("@/hooks/useAnchorAddress", () => ({ useAnchorAddress: () => state.anchorAddress }));
vi.mock("@/hooks/useService", () => ({ useService: (key: string) => key === "eqty" ? state.eqty : state.events }));
vi.mock("@/hooks/useEffectiveWallet", () => ({ default: () => ({ isConnected: true }) }));
vi.mock("@/hooks/useEqtyToken", () => ({ default: () => ({ balance: undefined }) }));
vi.mock("@/hooks/useWalletModalOpen", () => ({ useWalletModalOpen: () => false }));
vi.mock("@/contexts/Dialogs.context", () => ({ useDialogs: () => ({ showError: state.showError }) }));
vi.mock("wagmi", async (original) => ({
  ...await original<typeof import("wagmi")>(),
  useChainId: () => 84532,
  useDisconnect: () => ({ disconnect: vi.fn(), isPending: false }),
}));
vi.mock("./NetworkBadge", () => ({ default: () => null }));
vi.mock("./WalletAddress", () => ({ default: () => null }));
vi.mock("./WalletBalance", () => ({ default: () => null }));
vi.mock("./ThemePicker", () => ({ default: () => null }));

function renderSettings() {
  return render(<Sidebar open onClose={vi.fn()} onReset={vi.fn()} onFactoryReset={vi.fn()} />);
}

beforeEach(() => {
  vi.clearAllMocks();
  state.anchorAddress = null;
  state.eqty.getAnchorEqtyAllowance.mockResolvedValue(10n ** 18n);
});
afterEach(cleanup);

describe("Anchor allowance configuration", () => {
  it("does not query an unconfigured contract or block settings with an error", () => {
    renderSettings();
    expect(screen.getByText("Allowance: Unavailable")).toBeTruthy();
    expect((screen.getByRole("button", { name: "change" }) as HTMLButtonElement).disabled).toBe(true);
    expect(state.eqty.getAnchorEqtyAllowance).not.toHaveBeenCalled();
    expect(state.showError).not.toHaveBeenCalled();
  });

  it("loads allowance and allows changes when a contract is configured", async () => {
    state.anchorAddress = "0x0000000000000000000000000000000000000001";
    renderSettings();
    expect(await screen.findByText("Allowance: 1.00 EQTY")).toBeTruthy();
    expect((screen.getByRole("button", { name: "change" }) as HTMLButtonElement).disabled).toBe(false);
    expect(state.eqty.getAnchorEqtyAllowance).toHaveBeenCalledOnce();
  });

  it("still reports real allowance errors for a configured contract", async () => {
    state.anchorAddress = "0x0000000000000000000000000000000000000001";
    state.eqty.getAnchorEqtyAllowance.mockRejectedValueOnce(new Error("RPC unavailable"));
    renderSettings();
    await waitFor(() => expect(state.showError).toHaveBeenCalledWith("Failed to load Anchor allowance", "RPC unavailable"));
  });
});
