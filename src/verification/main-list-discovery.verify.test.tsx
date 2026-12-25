import type { ReactNode } from "react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EventChain } from "eqty-core";
import GetStarted from "@/components/GetStarted";
import IssueOwnablePanel, {
  isInternalPackage,
} from "@/components/IssueOwnablePanel";
import MainSection from "@/components/MainSection";
import OwnableList from "@/components/OwnableList";
import Sidebar from "@/components/Sidebar";
import { useOwnableState } from "@/hooks/useOwnableState";
import { useOwnableTransfer } from "@/hooks/useOwnableTransfer";
import { useOwnables } from "@/hooks/useOwnables";
import * as PlatformBrowser from "@ownables/platform-browser";

const {
  HubService,
  AVAILABLE_OWNABLES_UNAVAILABLE_MESSAGE,
} = PlatformBrowser as any as {
  HubService: new (
    url: string,
    network: "base" | "base-sepolia",
    fetchFn?: (input: string, init?: RequestInit) => Promise<Response>,
    eventSourceFactory?: (url: string) => {
      addEventListener(type: string, listener: (event: { data?: string }) => void): void;
      removeEventListener(type: string, listener: (event: { data?: string }) => void): void;
      close(): void;
      onerror: ((event: unknown) => void) | null;
    }
  ) => {
    parseHubDownloadUrl(url: string): URL;
    getOwnableBundleUrl(id: string): string;
    listAvailableOwnables(address: string): Promise<unknown>;
    watchAvailableOwnables(
      address: string,
      handlers: { onEvent(message: { owner: string; entry: unknown }): void }
    ): { close(): void };
  };
  AVAILABLE_OWNABLES_UNAVAILABLE_MESSAGE: string;
};

const { serviceMap, accountState, e2eState, enqueueSnackbar, progressOpen, progressClose, progressController, disconnectMock } = vi.hoisted(() => ({
  serviceMap: {} as Record<string, any>,
  accountState: {
    address: "0xabc",
    chainId: 84532,
    isConnected: true,
    isConnecting: false,
  },
  e2eState: {
    enabled: false,
    address: "0x70997970c51812dc3a010c7d01b50e0d17dc79c8",
  },
  enqueueSnackbar: vi.fn(),
  progressOpen: vi.fn(),
  progressClose: vi.fn(),
  progressController: {
    close: vi.fn(),
    setActive: vi.fn(),
    setDone: vi.fn(),
    setError: vi.fn(),
    updateStep: vi.fn(),
  },
  disconnectMock: vi.fn(),
}));

const packageManagerState = vi.hoisted(() => ({
  packages: [] as any[],
  isLoading: false,
  importPackages: vi.fn(),
  downloadExample: vi.fn(),
  updatePackages: vi.fn(),
}));

vi.mock("notistack", () => ({
  enqueueSnackbar,
  SnackbarProvider: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("@/hooks/useService", () => ({
  useService: (key: string) => serviceMap[key] ?? null,
}));

vi.mock("@/hooks/usePackageManager", () => ({
  usePackageManager: () => packageManagerState,
}));

vi.mock("@/utils/isE2E", () => ({
  get isE2E() {
    return e2eState.enabled;
  },
}));

vi.mock("@/utils/E2EWallet", () => ({
  getE2EAccount: () => ({
    address: e2eState.address,
  }),
}));

vi.mock("wagmi", () => ({
  useAccount: () => accountState,
  useBalance: () => ({
    data: undefined,
    isLoading: false,
  }),
  useChainId: () => accountState.chainId,
  useDisconnect: () => ({
    disconnect: disconnectMock,
    isPending: false,
  }),
}));

vi.mock("@/components/NetworkBadge", () => ({
  default: () => <div data-testid="network-badge" />,
}));

vi.mock("@/components/WalletAddress", () => ({
  default: () => <div data-testid="wallet-address" />,
}));

vi.mock("@/components/WalletBalance", () => ({
  default: () => <div data-testid="wallet-balance" />,
}));

vi.mock("@/components/ThemePicker", () => ({
  default: () => <div data-testid="theme-picker" />,
}));

vi.mock("@/contexts/Progress.context", () => ({
  useProgress: () => ({
    open: progressOpen,
  }),
}));

vi.mock("@/contexts/Dialogs.context", () => ({
  useDialogs: () => ({
    showError: vi.fn(),
    showConfirm: vi.fn(),
    showAlert: vi.fn(),
  }),
}));

function createStorage(initialState: Record<string, any> = {}) {
  const values = { ...initialState };

  return {
    get: vi.fn((key: string) => values[key]),
    set: vi.fn((key: string, value: any) => {
      values[key] = value;
    }),
    remove: vi.fn((key: string) => {
      delete values[key];
    }),
  };
}

function createMockStream<T>() {
  let closed = false;
  let handler: ((payload: T) => void) | null = null;

  return {
    subscription: {
      close: vi.fn(() => {
        closed = true;
      }),
    },
    attach(nextHandler: (payload: T) => void) {
      handler = nextHandler;
    },
    emit(payload: T) {
      if (!closed) {
        handler?.(payload);
      }
    },
  };
}

function MainListHarness() {
  const [selectedChainId, setSelectedChainId] = useState<string | null>(null);
  const {
    ownables,
    archivedEntries,
    mainListEntries,
    mainListLoaded,
    archivedOwnablesCount,
    importAvailableOwnable,
    archiveOwnable,
  } = useOwnables({
    onSelect: setSelectedChainId,
  });

  return (
    <>
      <div data-testid="selected-chain-id">{selectedChainId ?? ""}</div>
      <div data-testid="imported-count">{String(ownables.length)}</div>
      {mainListLoaded && mainListEntries.length === 0 ? (
        <GetStarted onExamples={() => {}} />
      ) : null}
      <OwnableList
        entries={mainListEntries}
        selectedChainId={selectedChainId}
        issueSelected={false}
        hiddenOnMobile={false}
        consuming={null}
        consumeEligibility={{}}
        archivedEntries={archivedEntries}
        archivedOwnablesCount={archivedOwnablesCount}
        onSelect={setSelectedChainId}
        onConsume={() => {}}
        onIssue={() => {}}
        onImportAvailable={importAvailableOwnable}
      />
    </>
  );
}

function TransferHarness({
  chain,
  pkg,
  execute,
}: {
  chain: EventChain;
  pkg: { uniqueMessageHash?: string } | undefined;
  execute: (msg: any, onProgress?: any, submitAnchors?: boolean) => Promise<void>;
}) {
  const { transfer } = useOwnableTransfer(chain, pkg as any, execute);

  return (
    <button type="button" onClick={() => void transfer("0xdef")}>
      Transfer
    </button>
  );
}

function AvailableDetailHarness() {
  return (
      <MainSection
        ownables={[]}
        availableOwnables={[AVAILABLE_ENTRY]}
        archivedAvailableOwnables={[]}
        selectedEntryId={AVAILABLE_ENTRY.id}
        showIssuePanel={false}
        showDetail={true}
        consuming={null}
        consumeEligibility={{}}
        onArchive={vi.fn()}
        onRestore={vi.fn()}
        onBack={vi.fn()}
        onConsume={vi.fn()}
        onConsumeComplete={vi.fn()}
        onDelete={vi.fn()}
        onDeleteArchived={vi.fn()}
        onImportAvailable={vi.fn()}
        onArchiveAvailable={vi.fn()}
        onError={vi.fn()}
        onForge={vi.fn()}
        onCreate={vi.fn()}
    />
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });

  return { promise, resolve };
}

const ADDRESS = "0xabc";
const ADDRESS_B = "0xdef";
const ACCOUNT = `eip155:84532:${ADDRESS}`;
const ACCOUNT_B = `eip155:84532:${ADDRESS_B}`;
const CHAIN_ID = "00".repeat(32);
const AVAILABLE_ENTRY = {
  id: "0x11",
  title: "Potion",
  description: "Transferred to this wallet from Hub.",
  issuer: "0x1234567890abcdef1234567890abcdef12345678",
  availableAt: "2026-06-08T12:34:56.000Z",
  package: {
    cid: "bafy",
    thumbnailUrl: null,
  },
};
const AVAILABLE_ENTRY_B = {
  id: "0x22",
  title: "Elixir",
  description: "Transferred to wallet B from Hub.",
  issuer: "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
  availableAt: "2026-06-08T12:40:56.000Z",
  package: {
    cid: "bafy-second",
    thumbnailUrl: null,
  },
};

function configureBaseServices(storage = createStorage()) {
  const discoveryStream = createMockStream<{
    owner: string;
    entry: typeof AVAILABLE_ENTRY;
  }>();
  const importedPackage = {
    cid: "bafy",
    title: "Potion",
    chain: {
      id: AVAILABLE_ENTRY.id,
      events: [{ signerAddress: "0x1234567890abcdef1234567890abcdef12345678" }],
    },
  };

  serviceMap.localStorage = storage;
  serviceMap.relay = {
    importFromRelay: vi.fn(),
    sendOwnable: vi.fn(),
    removeOwnable: vi.fn(),
  };
  serviceMap.packages = {
    info: vi.fn(() => ({
      title: "Potion",
      description: "Transferred to this wallet from Hub.",
      hasAttachments: false,
      isClosable: false,
      isConsumable: false,
    })),
    importFromHub: vi.fn().mockResolvedValue(importedPackage),
  };
  serviceMap.ownables = {
    loadAll: vi.fn().mockResolvedValue([]),
    initWorker: vi.fn().mockResolvedValue(undefined),
    init: vi.fn(async (chain: EventChain) => chain),
    listTrackedPublicEvents: vi.fn().mockResolvedValue([]),
    applyIndexedPublicEventSnapshot: vi.fn().mockResolvedValue({
      appliedPublicEvents: [],
      duplicatePublicEvents: [],
      pendingPublicEvents: [],
      confirmedPendingPublicEvents: [],
      ignoredPublicEvents: [],
    }),
    applyIndexedPublicEventStream: vi.fn().mockResolvedValue({
      appliedPublicEvents: [],
      duplicatePublicEvents: [],
      pendingPublicEvents: [],
      confirmedPendingPublicEvents: [],
      ignoredPublicEvents: [],
    }),
    delete: vi.fn(),
    deleteAll: vi.fn(),
    clearRpc: vi.fn(),
    anchoring: false,
  };
  serviceMap.hub = {
    isConfigured: true,
    listAvailableOwnables: vi.fn().mockResolvedValue({
      owner: ACCOUNT,
      entries: [AVAILABLE_ENTRY],
    }),
    watchAvailableOwnables: vi.fn(
      (
        _owner: string,
        handlers: {
          onEvent(message: { owner: string; entry: typeof AVAILABLE_ENTRY }): void;
        }
      ) => {
        discoveryStream.attach(handlers.onEvent);
        return discoveryStream.subscription;
      }
    ),
    loadOwnablePublicEvents: vi.fn().mockResolvedValue({
      ownableId: AVAILABLE_ENTRY.id,
      publicEvents: [],
    }),
    watchOwnablePublicEvents: vi.fn(() => ({
      close: vi.fn(),
    })),
    importFromHub: vi.fn().mockResolvedValue({
      packageFile: new File(["zip"], "ownable.zip"),
      chainJson: { id: AVAILABLE_ENTRY.id },
    }),
  };

  return { discoveryStream, importedPackage, storage };
}

describe("main-list discovery verifier", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    Object.keys(serviceMap).forEach((key) => delete serviceMap[key]);
    packageManagerState.packages = [];
    packageManagerState.isLoading = false;
    accountState.address = "0xabc";
    accountState.chainId = 84532;
    accountState.isConnected = true;
    accountState.isConnecting = false;
    e2eState.enabled = false;
    e2eState.address = "0x70997970c51812dc3a010c7d01b50e0d17dc79c8";
    progressController.close.mockImplementation(progressClose);
    progressOpen.mockReturnValue([progressController, vi.fn()]);
  });

  afterEach(() => {
    cleanup();
  });

  it("renders available Hub rows in the main list and suppresses the empty state", async () => {
    configureBaseServices();

    render(<MainListHarness />);

    expect(await screen.findByText("Potion")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Import Potion" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Import Potion" }).closest("[data-ownable-id]")?.getAttribute("data-ownable-id")
    ).toBe(AVAILABLE_ENTRY.id);
    expect(screen.queryByText("Let's get started!")).toBeNull();
    expect(screen.queryByText("Notifications")).toBeNull();
    expect(screen.queryByText("Available from Hub")).toBeNull();
    expect(serviceMap.hub.listAvailableOwnables).toHaveBeenCalledWith(ADDRESS);
  });

  it("treats internal keywords as hidden issuer-grid packages", () => {
    expect(
      isInternalPackage({
        name: "ownable-dossier",
        title: "Dossier",
        keywords: ["internal"],
      } as any)
    ).toBe(true);
    expect(
      isInternalPackage({
        name: "ownable-potion",
        title: "Potion",
        keywords: ["collectible"],
      } as any)
    ).toBe(false);
  });

  it("hides internal packages from the issue grid while leaving public packages visible", async () => {
    packageManagerState.packages = [
      {
        title: "Dossier",
        name: "ownable-dossier",
        description: "Internal builder package",
        cid: "bafy-dossier",
        keywords: ["internal"],
        isNotLocal: false,
        isDynamic: false,
        hasMetadata: false,
        hasWidgetState: false,
        hasAttachments: true,
        isClosable: true,
        isConsumable: false,
        isConsumer: false,
        isTransferable: false,
        versions: [],
      },
      {
        title: "Potion",
        name: "ownable-potion",
        description: "Public package",
        cid: "bafy-potion",
        keywords: [],
        isNotLocal: false,
        isDynamic: false,
        hasMetadata: false,
        hasWidgetState: false,
        hasAttachments: false,
        isClosable: false,
        isConsumable: false,
        isConsumer: false,
        isTransferable: false,
        versions: [],
      },
    ];
    serviceMap.packages = {
      getAsset: vi.fn(),
    };
    serviceMap.builder = {
      createOwnable: vi.fn(),
    };

    render(
      <IssueOwnablePanel
        onBack={vi.fn()}
        onSelect={vi.fn()}
        onError={vi.fn()}
        onCreate={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Potion/i })).toBeTruthy();
    });
    expect(screen.queryByRole("button", { name: /^Dossier\b/i })).toBeNull();
  });

  it("starts NFT issuance directly using the package collection and connected recipient", async () => {
    const binding = { network: "eip155:84532", address: "0x" + "11".repeat(20) };
    const nftPackage = {
      name: "ownable-nft",
      title: "NFT",
      cid: "bafy-nft",
      versions: [],
      isDynamic: false,
      contractActions: {},
    };
    packageManagerState.packages = [nftPackage];
    serviceMap.packages = { getAsset: vi.fn().mockResolvedValue(JSON.stringify({ nft: binding })) };
    serviceMap.eqty = { chainId: 84532, address: "0x" + "22".repeat(20) };
    const onSelect = vi.fn();
    const onError = vi.fn();
    render(<IssueOwnablePanel onBack={vi.fn()} onSelect={onSelect} onError={onError} onCreate={vi.fn()} />);

    await userEvent.click(screen.getByRole("button", { name: /^NFT/ }));
    await waitFor(() => expect(onSelect).toHaveBeenCalledWith(nftPackage, {
      ...binding, recipient: serviceMap.eqty.address,
    }));
    expect(screen.queryByText("Forge and mint")).toBeNull();
    expect(screen.queryByLabelText("NFT contract address")).toBeNull();
    expect(onError).not.toHaveBeenCalled();
  });

  it("selects an available Hub row from the main list", async () => {
    const user = userEvent.setup();
    configureBaseServices();

    render(<MainListHarness />);

    await user.click(await screen.findByText("Potion"));

    expect(screen.getByTestId("selected-chain-id").textContent).toContain(
      AVAILABLE_ENTRY.id
    );
  });

  it("renders the pre-import detail surface for a selected available ownable", async () => {
    render(<AvailableDetailHarness />);

    expect(screen.getByRole("button", { name: "Import from Hub" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Archive" })).toBeTruthy();
    expect(screen.getByText("About")).toBeTruthy();
    expect(screen.getByText("Transferred to this wallet from Hub.")).toBeTruthy();
  });

  it("keeps settings in connected state throughout E2E mode", async () => {
    e2eState.enabled = true;
    accountState.isConnected = false;
    serviceMap.eventChains = {
      anchoring: false,
      setAnchoring: vi.fn(),
    };

    render(
      <Sidebar
        open={true}
        onClose={vi.fn()}
        onReset={vi.fn()}
        onFactoryReset={vi.fn()}
      />
    );

    expect(screen.queryByRole("button", { name: "Connect to wallet" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "DISCONNECT" }).hasAttribute("disabled")
    ).toBe(true);
  });

  it("shows loading state while importing from Hub", async () => {
    render(
      <MainSection
        ownables={[]}
        availableOwnables={[AVAILABLE_ENTRY]}
        archivedAvailableOwnables={[]}
        selectedEntryId={AVAILABLE_ENTRY.id}
        showIssuePanel={false}
        showDetail={true}
        consuming={null}
        consumeEligibility={{}}
        importingAvailableOwnableId={AVAILABLE_ENTRY.id}
        onArchive={vi.fn()}
        onRestore={vi.fn()}
        onBack={vi.fn()}
        onConsume={vi.fn()}
        onConsumeComplete={vi.fn()}
        onDelete={vi.fn()}
        onDeleteArchived={vi.fn()}
        onImportAvailable={vi.fn()}
        onArchiveAvailable={vi.fn()}
        onError={vi.fn()}
        onForge={vi.fn()}
        onCreate={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: "Import from Hub" })).toHaveProperty("disabled", true);
    expect(screen.getByText("Importing from Hub")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Archive" })).toHaveProperty("disabled", true);
  });

  it("archives available rows per account, keeps them hidden after reload, and can restore them", async () => {
    const user = userEvent.setup();
    const { storage } = configureBaseServices();
    const archiveKey = `ownables:archived:${ACCOUNT}`;
    const { result, unmount } = renderHook(() =>
      useOwnables({
        onSelect: vi.fn(),
      })
    );

    await waitFor(() => {
      expect(result.current.availableOwnables).toHaveLength(1);
    });

    act(() => {
      result.current.archiveOwnable(AVAILABLE_ENTRY.id);
    });

    await waitFor(() => {
      expect(storage.set).toHaveBeenCalledWith(archiveKey, [AVAILABLE_ENTRY.id]);
    });

    unmount();
    render(<MainListHarness />);

    await waitFor(() => {
      expect(serviceMap.hub.listAvailableOwnables).toHaveBeenCalledWith(ADDRESS);
    });
    expect(screen.queryByText("Potion")).toBeNull();
    expect(screen.getByRole("button", { name: /Archived/ })).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText("Archived")).toBeTruthy();
    });

    const restored = renderHook(() =>
      useOwnables({
        onSelect: vi.fn(),
      })
    );

    act(() => {
      restored.result.current.restoreArchivedOwnable(AVAILABLE_ENTRY.id);
    });

    await waitFor(() => {
      expect(storage.remove).toHaveBeenCalledWith(archiveKey);
    });
  });

  it("clears previous-account available rows while the next account discovery fetch is in flight", async () => {
    const walletA = deferred<{ owner: string; entries: typeof AVAILABLE_ENTRY[] }>();
    const walletB = deferred<{ owner: string; entries: typeof AVAILABLE_ENTRY_B[] }>();
    const storage = createStorage({
      [`ownables:archived:${ACCOUNT}`]: [AVAILABLE_ENTRY.id],
    });

    const streamA = createMockStream<{
      owner: string;
      entry: typeof AVAILABLE_ENTRY;
    }>();
    const streamB = createMockStream<{
      owner: string;
      entry: typeof AVAILABLE_ENTRY_B;
    }>();

    configureBaseServices(storage);
    serviceMap.hub.listAvailableOwnables = vi
      .fn()
      .mockImplementation((address: string) => {
        if (address === ADDRESS) return walletA.promise;
        if (address === ADDRESS_B) return walletB.promise;
        throw new Error(`Unexpected address ${address}`);
      });
    serviceMap.hub.watchAvailableOwnables = vi
      .fn()
      .mockImplementation((address: string, handlers: { onEvent(message: any): void }) => {
        if (address === ADDRESS) {
          streamA.attach(handlers.onEvent);
          return streamA.subscription;
        }
        if (address === ADDRESS_B) {
          streamB.attach(handlers.onEvent);
          return streamB.subscription;
        }
        throw new Error(`Unexpected address ${address}`);
      });

    const view = render(<MainListHarness />);

    walletA.resolve({ owner: ACCOUNT, entries: [AVAILABLE_ENTRY] });
    await screen.findByRole("button", { name: /Archived/ });
    expect(screen.queryByText("Potion")).toBeNull();
    expect(screen.getByRole("button", { name: /Archived/ })).toBeTruthy();

    accountState.address = ADDRESS_B;

    view.rerender(<MainListHarness />);

    await waitFor(() => {
      expect(serviceMap.hub.listAvailableOwnables).toHaveBeenCalledWith(ADDRESS_B);
    });
    expect(screen.queryByText("Potion")).toBeNull();
    expect(screen.queryByRole("button", { name: /Archived/ })).toBeNull();

    walletB.resolve({ owner: ACCOUNT_B, entries: [AVAILABLE_ENTRY_B] });
    expect(await screen.findByText("Elixir")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Archived/ })).toBeNull();
    expect(streamA.subscription.close).toHaveBeenCalledTimes(1);
  });

  it("uses the E2E account for Hub discovery even when wagmi is not connected yet", async () => {
    e2eState.enabled = true;
    accountState.address = undefined as unknown as string;
    accountState.isConnected = false;

    configureBaseServices();
    serviceMap.hub.listAvailableOwnables = vi.fn().mockResolvedValue({
      owner: `eip155:84532:${e2eState.address}`,
      entries: [AVAILABLE_ENTRY_B],
    });

    render(<MainListHarness />);

    expect(await screen.findByText("Elixir")).toBeTruthy();
    expect(serviceMap.hub.listAvailableOwnables).toHaveBeenCalledWith(
      e2eState.address.toLowerCase()
    );
  });

  it("accepts canonical Hub discovery updates for a checksummed E2E wallet", async () => {
    const canonicalRecipientAccount = "eip155:84532:0x70997970c51812dc3a010c7d01b50e0d17dc79c8";
    e2eState.enabled = true;
    e2eState.address = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
    accountState.address = undefined as unknown as string;
    accountState.isConnected = false;
    const { discoveryStream } = configureBaseServices();
    serviceMap.hub.listAvailableOwnables = vi.fn().mockResolvedValue({
      owner: canonicalRecipientAccount,
      entries: [],
    });

    render(<MainListHarness />);

    await waitFor(() => {
      expect(serviceMap.hub.watchAvailableOwnables).toHaveBeenCalledWith(
        e2eState.address.toLowerCase(),
        expect.objectContaining({
          onEvent: expect.any(Function),
        })
      );
    });

    await act(async () => {
      discoveryStream.emit({
        owner: canonicalRecipientAccount,
        entry: AVAILABLE_ENTRY_B,
      });
      await Promise.resolve();
    });

    expect(await screen.findByText("Elixir")).toBeTruthy();
  });

  it("does not accept an inbox response for another canonical account", async () => {
    configureBaseServices();
    serviceMap.hub.listAvailableOwnables = vi.fn().mockResolvedValue({
      owner: ACCOUNT_B,
      entries: [AVAILABLE_ENTRY],
    });

    render(<MainListHarness />);

    await waitFor(() => {
      expect(serviceMap.hub.listAvailableOwnables).toHaveBeenCalledWith(ADDRESS);
    });
    expect(screen.queryByText("Potion")).toBeNull();
    expect(serviceMap.hub.watchAvailableOwnables).not.toHaveBeenCalled();
  });

  it("applies live discovery updates from the wallet-scoped SSE stream", async () => {
    const { discoveryStream } = configureBaseServices();

    const view = render(<MainListHarness />);

    expect(await screen.findByText("Potion")).toBeTruthy();
    expect(serviceMap.hub.listAvailableOwnables).toHaveBeenCalledTimes(1);

    await act(async () => {
      discoveryStream.emit({
        owner: ACCOUNT,
        entry: AVAILABLE_ENTRY_B,
      });
      await Promise.resolve();
    });

    expect(await screen.findByText("Elixir")).toBeTruthy();
    expect(serviceMap.hub.listAvailableOwnables).toHaveBeenCalledTimes(1);
    expect(serviceMap.hub.watchAvailableOwnables).toHaveBeenCalledWith(
      ADDRESS,
      expect.objectContaining({
        onEvent: expect.any(Function),
      })
    );

    view.unmount();
    expect(discoveryStream.subscription.close).toHaveBeenCalledTimes(1);
  });

  it("reloads the inbox and retires the prior stream when the wallet changes Base network", async () => {
    const sepoliaStream = createMockStream<{
      owner: string;
      entry: typeof AVAILABLE_ENTRY;
    }>();
    const baseStream = createMockStream<{
      owner: string;
      entry: typeof AVAILABLE_ENTRY_B;
    }>();
    configureBaseServices();
    serviceMap.hub.listAvailableOwnables = vi
      .fn()
      .mockResolvedValueOnce({ owner: ACCOUNT, entries: [AVAILABLE_ENTRY] })
      .mockResolvedValueOnce({
        owner: `eip155:8453:${ADDRESS}`,
        entries: [AVAILABLE_ENTRY_B],
      });
    serviceMap.hub.watchAvailableOwnables = vi
      .fn()
      .mockImplementationOnce((_address: string, handlers: { onEvent(message: any): void }) => {
        sepoliaStream.attach(handlers.onEvent);
        return sepoliaStream.subscription;
      })
      .mockImplementationOnce((_address: string, handlers: { onEvent(message: any): void }) => {
        baseStream.attach(handlers.onEvent);
        return baseStream.subscription;
      });

    const view = render(<MainListHarness />);

    expect(await screen.findByText("Potion")).toBeTruthy();
    accountState.chainId = 8453;
    view.rerender(<MainListHarness />);

    expect(await screen.findByText("Elixir")).toBeTruthy();
    expect(sepoliaStream.subscription.close).toHaveBeenCalledOnce();

    await act(async () => {
      sepoliaStream.emit({ owner: ACCOUNT, entry: AVAILABLE_ENTRY });
      await Promise.resolve();
    });

    expect(screen.queryByText("Potion")).toBeNull();
    expect(serviceMap.hub.listAvailableOwnables).toHaveBeenNthCalledWith(1, ADDRESS);
    expect(serviceMap.hub.listAvailableOwnables).toHaveBeenNthCalledWith(2, ADDRESS);
  });

  it("closes the caller-owned public-event SSE stream exactly once on unmount", async () => {
    configureBaseServices();
    const publicEventsStream = { close: vi.fn() };
    const chain = new EventChain(CHAIN_ID);
    serviceMap.ownables.loadAll = vi.fn().mockResolvedValue([
      { chain, package: "bafy" },
    ]);
    serviceMap.hub.loadOwnablePublicEvents = vi.fn().mockResolvedValue({
      ownableId: chain.id,
      publicEvents: [],
    });
    serviceMap.hub.watchOwnablePublicEvents = vi.fn(() => publicEventsStream);

    const view = render(<MainListHarness />);

    await waitFor(() => {
      expect(serviceMap.hub.watchOwnablePublicEvents).toHaveBeenCalledOnce();
    });
    view.unmount();

    expect(publicEventsStream.close).toHaveBeenCalledTimes(1);
  });

  it("does not refresh discovery on focus or visibility changes once the stream is connected", async () => {
    configureBaseServices();

    render(<MainListHarness />);

    expect(await screen.findByText("Potion")).toBeTruthy();
    expect(serviceMap.hub.listAvailableOwnables).toHaveBeenCalledTimes(1);

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });

    expect(serviceMap.hub.listAvailableOwnables).toHaveBeenCalledTimes(1);
  });

  it("imports through the Hub path, selects the imported ownable, and does not touch Relay receive helpers", async () => {
    const user = userEvent.setup();
    const { importedPackage } = configureBaseServices();

    render(<MainListHarness />);

    await screen.findByText("Potion");
    await user.click(screen.getByRole("button", { name: "Import Potion" }));

    await waitFor(() => {
      expect(serviceMap.hub.importFromHub).toHaveBeenCalledWith(
        AVAILABLE_ENTRY.package.cid,
        AVAILABLE_ENTRY.id
      );
      expect(serviceMap.packages.importFromHub).toHaveBeenCalledWith(
        expect.any(File),
        { id: AVAILABLE_ENTRY.id }
      );
      expect(serviceMap.ownables.init).toHaveBeenCalledWith(
        importedPackage.chain,
        importedPackage.cid,
        undefined
      );
    });

    expect(serviceMap.relay.importFromRelay).not.toHaveBeenCalled();
    expect(serviceMap.relay.sendOwnable).not.toHaveBeenCalled();
    expect((await screen.findByTestId("selected-chain-id")).textContent).toContain(
      AVAILABLE_ENTRY.id
    );
    expect((await screen.findByTestId("imported-count")).textContent).toContain("1");
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Import Potion" })).toBeNull();
    });
  });

  it("verifies NFT deployment before installing a Hub import", async () => {
    const user = userEvent.setup();
    const { importedPackage } = configureBaseServices();
    Object.assign(importedPackage.chain.events[0], {
      parsedData: { nft: { network: "eip155:84532", address: "0x" + "11".repeat(20) } },
    });
    const verifyImport = vi.fn().mockResolvedValue(undefined);
    serviceMap.nft = { verifyImport };
    render(<MainListHarness />);
    await user.click(await screen.findByRole("button", { name: "Import Potion" }));
    await waitFor(() => expect(serviceMap.ownables.init).toHaveBeenCalled());
    expect(verifyImport).toHaveBeenCalledWith(importedPackage.chain);
    expect(verifyImport.mock.invocationCallOrder[0]).toBeLessThan(
      serviceMap.ownables.init.mock.invocationCallOrder[0]
    );
    expect(screen.getByTestId("imported-count").textContent).toBe("1");
  });

  it("rejects an NFT Hub import before installation when deployment verification fails", async () => {
    const user = userEvent.setup();
    const { importedPackage } = configureBaseServices();
    Object.assign(importedPackage.chain.events[0], {
      parsedData: { nft: { network: "eip155:84532", address: "0x" + "11".repeat(20) } },
    });
    const verifyImport = vi.fn().mockRejectedValue(new Error("Wrong collection issuer"));
    serviceMap.nft = { verifyImport };
    render(<MainListHarness />);
    await user.click(await screen.findByRole("button", { name: "Import Potion" }));
    await waitFor(() => expect(verifyImport).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole("button", { name: "Import Potion" }).hasAttribute("disabled")).toBe(false));
    expect(serviceMap.ownables.init).not.toHaveBeenCalled();
    expect(screen.getByTestId("imported-count").textContent).toBe("0");
  });

  it("uses the selected network inbox route", async () => {
    const hubAddress = "0x1111111111111111111111111111111111111111";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ owner: `eip155:84532:${hubAddress}`, entries: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);
    const hub = new HubService("https://hub.example", "base-sepolia");

    await hub.listAvailableOwnables(hubAddress);

    expect(fetchMock).toHaveBeenCalledWith(
      `https://hub.example/base-sepolia/inbox/${hubAddress}`,
      undefined
    );
  });

  it("uses the selected network inbox SSE route", async () => {
    const hubAddress = "0x1111111111111111111111111111111111111111";
    const streams: string[] = [];
    const hub = new HubService(
      "https://hub.example",
      "base-sepolia",
      vi.fn(),
      (url: string) => {
        streams.push(url);
        return {
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          close: vi.fn(),
          onerror: null,
        };
      }
    );

    hub.watchAvailableOwnables(hubAddress, {
      onEvent: vi.fn(),
    });

    expect(streams).toEqual([
      `https://hub.example/base-sepolia/streams/inbox/${hubAddress}`,
    ]);
  });

  it("guards Hub imports to the configured origin", async () => {
    const hub = new HubService("https://hub.example", "base-sepolia");

    expect(() => hub.parseHubDownloadUrl(hub.getOwnableBundleUrl(AVAILABLE_ENTRY.id))).not.toThrow();
    expect(() =>
      hub.parseHubDownloadUrl("https://evil.example/ownables/bafy/download")
    ).toThrow("Hub download URL must use the configured Hub origin");
    expect(() => hub.parseHubDownloadUrl("not-a-url")).toThrow(
      "Hub download URL is malformed"
    );
  });

  it("maps missing discovery endpoints to the accepted unavailable message", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(null, { status: 404, statusText: "Not Found" })
    );
    vi.stubGlobal("fetch", fetchMock);
    const hub = new HubService("https://hub.example", "base-sepolia");

    await expect(hub.listAvailableOwnables("0x1111111111111111111111111111111111111111")).rejects.toThrow(
      AVAILABLE_OWNABLES_UNAVAILABLE_MESSAGE
    );
  });

  it("rethrows ownable execution failures after surfacing the ownable error", async () => {
    const chain = new EventChain(CHAIN_ID);
    const executeError = new Error(
      "UNKNOWN kind: Other, error: type: bool; key: [69, 73, 5F, 6C, 6F, 63, 6B, 65, 64] not found"
    );
    const onError = vi.fn();

    serviceMap.ownables = {
      isReady: vi.fn().mockReturnValue(false),
      execute: vi.fn().mockRejectedValue(executeError),
      submitAnchors: vi.fn(),
      rpc: vi.fn(),
      setWidgetWindow: vi.fn(),
    };
    serviceMap.eventChains = {
      getStateDump: vi.fn(),
    };
    serviceMap.eqty = {
      address: "0xabc",
    };

    const { result } = renderHook(() =>
      useOwnableState(chain, undefined, onError)
    );

    await act(async () => {
      await expect(
        result.current.execute({ transfer: { to: "0xdef" } }, undefined, false)
      ).rejects.toBe(executeError);
    });

    expect(onError).toHaveBeenCalledWith(
      "The Ownable returned an error",
      expect.stringContaining("type: bool")
    );
  });

  it("blocks archived ownable execution before reaching the runtime", async () => {
    const chain = new EventChain(CHAIN_ID);
    const onError = vi.fn();
    const execute = vi.fn();

    serviceMap.ownables = {
      execute,
      submitAnchors: vi.fn(),
      rpc: vi.fn(),
      setWidgetWindow: vi.fn(),
    };
    serviceMap.eventChains = {
      getStateDump: vi.fn(),
    };
    serviceMap.eqty = {
      address: "0xabc",
    };

    const { result } = renderHook(() =>
      useOwnableState(chain, undefined, onError, true)
    );

    await act(async () => {
      await expect(
        result.current.execute({ transfer: { to: "0xdef" } }, undefined, false)
      ).rejects.toThrow("Archived ownables are read-only");
    });

    expect(execute).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(
      "Interaction unavailable",
      "Archived ownables are read-only"
    );
  });

  it("does not bind a widget window for archived ownables", async () => {
    const chain = new EventChain(CHAIN_ID);
    const onError = vi.fn();
    const init = vi.fn().mockResolvedValue(undefined);
    const setWidgetWindow = vi.fn();
    const archivedPackage = {
      cid: "bafy",
      uniqueMessageHash: "message-hash",
      isDynamic: true,
      title: "Archived ownable",
      description: "desc",
    } as any;

    serviceMap.ownables = {
      init,
      isReady: vi.fn().mockReturnValue(false),
      setWidgetWindow,
    };

    const { result } = renderHook(() =>
      useOwnableState(
        chain,
        archivedPackage,
        onError,
        true
      )
    );

    await act(async () => {
      await result.current.onLoad();
    });

    expect(init).toHaveBeenCalledWith(chain, "bafy", "message-hash");
    expect(setWidgetWindow).not.toHaveBeenCalledWith(chain.id, expect.anything());
  });

  it("does not upload to Hub when transfer execution fails before upload", async () => {
    const user = userEvent.setup();
    const chain = new EventChain(CHAIN_ID);
    const execute = vi.fn().mockRejectedValue(new Error("execute failed"));

    serviceMap.ownables = {
      anchoring: true,
      zip: vi.fn(),
      submitAnchors: vi.fn(),
      delete: vi.fn(),
    };
    serviceMap.hub = {
      isAvailable: vi.fn().mockResolvedValue(true),
      uploadOwnable: vi.fn(),
    };

    render(
      <TransferHarness
        chain={chain}
        pkg={{ uniqueMessageHash: "message-hash" }}
        execute={execute}
      />
    );

    await user.click(screen.getByRole("button", { name: "Transfer" }));

    await waitFor(() => {
      expect(execute).toHaveBeenCalledWith(
        { transfer: { to: "0xdef" } },
        expect.any(Function),
        false,
        [],
        false,
        expect.any(Function)
      );
    });

    expect(progressOpen).toHaveBeenCalledWith({
      title: "Transferring Ownable",
      steps: [
        { id: "signEvent", label: "Sign event" },
        { id: "hubUpload", label: "Upload to Hub" },
        { id: "anchor", label: "Anchor event" },
      ],
    });
    expect(serviceMap.ownables.zip).not.toHaveBeenCalled();
    expect(serviceMap.hub.uploadOwnable).not.toHaveBeenCalled();
    expect(serviceMap.ownables.submitAnchors).not.toHaveBeenCalled();
    expect(serviceMap.ownables.delete).not.toHaveBeenCalled();
    expect(enqueueSnackbar).toHaveBeenCalledWith("Transfer failed: execute failed", {
      variant: "error",
    });
  });
});
