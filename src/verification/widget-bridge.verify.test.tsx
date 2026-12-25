import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { EventChain } from "eqty-core";
import { useOwnableState } from "@/hooks/useOwnableState";
import type { TypedPackage } from "@/interfaces/TypedPackage";

const {
  serviceMap,
  progressOpen,
  progressClose,
  accountState,
} = vi.hoisted(() => ({
  serviceMap: {} as Record<string, any>,
  progressOpen: vi.fn(),
  progressClose: vi.fn(),
  accountState: {
    address: "0xabc",
  },
}));

vi.mock("@/hooks/useService", () => ({
  useService: (key: string) => serviceMap[key] ?? null,
}));

vi.mock("@/contexts/Progress.context", () => ({
  useProgress: () => ({
    open: progressOpen,
  }),
}));

vi.mock("wagmi", () => ({
  useAccount: () => accountState,
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });

  return { promise, resolve };
}

describe("widget bridge verification", () => {
  let messageHandler: ((event: MessageEvent) => Promise<void>) | undefined;

  beforeEach(() => {
    messageHandler = undefined;
    progressOpen.mockReset();
    progressClose.mockReset();
    accountState.address = "0xabc";

    vi.restoreAllMocks();
    vi.spyOn(window, "addEventListener").mockImplementation(
      ((type: string, listener: EventListenerOrEventListenerObject) => {
        if (type === "message") {
          messageHandler = listener as unknown as (event: MessageEvent) => Promise<void>;
        }
      }) as typeof window.addEventListener
    );
    vi.spyOn(window, "removeEventListener").mockImplementation(
      (() => {}) as typeof window.removeEventListener
    );
  });

  function setupHook({
    archived = false,
    pkg,
    staleStateDump,
    emitReplayStateDump = [],
    onPublicEventsChanged,
    emitPublicEventImpl,
    listTrackedPublicEvents,
    pendingChainEvent = false,
    nftAction,
    nftState,
  }: {
    archived?: boolean;
    pkg?: TypedPackage;
    staleStateDump?: any;
    emitReplayStateDump?: any;
    onPublicEventsChanged?: (entryId: string, replay: any) => void | Promise<void>;
    emitPublicEventImpl?: (...args: any[]) => Promise<any>;
    listTrackedPublicEvents?: () => Promise<any[]>;
    pendingChainEvent?: boolean;
    nftAction?: (...args: any[]) => Promise<any>;
    nftState?: (...args: any[]) => Promise<any>;
  } = {}) {
    const chain = EventChain.create(
      "0x0000000000000000000000000000000000000abc",
      84532
    );
    if (pendingChainEvent) {
      vi.spyOn(chain, "startingAfter").mockReturnValue({
        events: [{}],
        isSigned: () => true,
        state: chain.state,
      } as unknown as EventChain);
    }
    const onError = vi.fn();
    const execute = vi.fn().mockResolvedValue([]);
    const defaultEmitReplay = {
      stateDump: emitReplayStateDump,
      appliedEvents: [],
      appliedReplayKeys: [],
      duplicateReplayKeys: [],
      appliedPublicEvents: [],
      duplicatePublicEvents: [],
      complete: true,
      ignoredPublicEvents: [],
      pendingPublicEvents: [
        {
          replayKey: "0xpending:1",
          event: {
            eventType: "drink",
            transactionHash: "0x" + "44".repeat(32),
            logIndex: 1,
            blockNumber: 5,
          },
          status: "pending",
          sources: ["local"],
        },
      ],
      confirmedPendingPublicEvents: [],
    };
    const emitPublicEvent = emitPublicEventImpl
      ? vi.fn(emitPublicEventImpl)
      : vi.fn().mockResolvedValue(defaultEmitReplay);
    const getStateDump = vi.fn().mockResolvedValue(staleStateDump);
    const query = vi.fn(async (msg: Record<string, unknown>, state: any) => {
      if ("get_widget_state" in msg) {
        const stacked =
          state.find?.(([key]: [string, unknown]) => key === "stacked_blocks")?.[1] ?? 1;
        return { stacked_blocks: stacked };
      }
      if ("get_info" in msg) {
        return {
          owner: "0xabc",
          issuer: "0xabc",
          ownable_type: "block_stack",
          ...(nftState ? { nft: { network: "eip155:84532", address: "0x" + "11".repeat(20), id: "7" } } : {}),
        };
      }
      if ("get_metadata" in msg) {
        return {
          name: pkg?.title ?? "Block Stack",
          description: pkg?.description ?? "Stack up to 7 blocks using public events",
        };
      }
      return false;
    });
    const rpc = { query };

    const ctrl = {
      close: progressClose,
      setActive: vi.fn(),
      setDone: vi.fn(),
      setError: vi.fn(),
      updateStep: vi.fn(),
    };
    progressOpen.mockReturnValue([ctrl, vi.fn()]);

    serviceMap.ownables = {
      execute,
      emitPublicEvent,
      listTrackedPublicEvents: listTrackedPublicEvents ?? vi.fn().mockResolvedValue([]),
      isReady: vi.fn().mockReturnValue(true),
      rpc: vi.fn().mockReturnValue(rpc),
      setWidgetWindow: vi.fn(),
      submitAnchors: vi.fn(),
      anchoring: true,
    };
    serviceMap.eventChains = {
      getStateDump,
    };
    serviceMap.eqty = {
      address: "0xabc",
    };
    serviceMap.nft = nftAction || nftState ? { action: nftAction, state: nftState } : null;

    const render = renderHook(() =>
      useOwnableState(chain, pkg, onError, archived, undefined, onPublicEventsChanged)
    );
    const widgetWindow = {
      postMessage: vi.fn(),
    } as unknown as Window;

    act(() => {
      render.result.current.iframeRef.current = {
        contentWindow: widgetWindow,
      } as HTMLIFrameElement;
    });

    if (!messageHandler) {
      throw new Error("Widget message handler was not registered");
    }

    return {
      chain,
      ctrl,
      emitPublicEvent,
      execute,
      getStateDump,
      messageHandler,
      onError,
      query,
      rpc,
      render,
      result: render.result,
      widgetWindow,
    };
  }

  it("renders local widget state while ownership is pending, then enables holder actions", async () => {
    const pending = deferred<any>();
    const nftState = vi.fn(() => pending.promise);
    const pkg = { title: "Local NFT", cid: "nft-cid", isDynamic: true, hasWidgetState: true,
      contractActions: { actions: { example: {} } } } as unknown as TypedPackage;
    const { result, widgetWindow } = setupHook({ pkg, staleStateDump: [], nftState });
    serviceMap.ownables.init = vi.fn();
    await act(async () => { await result.current.onLoad(); });

    expect(nftState).toHaveBeenCalledTimes(1);
    expect(widgetWindow.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({
      state: { stacked_blocks: 1 }, actions: { example: { enabled: false } },
    }), "*");
    expect(result.current.metadata.name).toBe("Local NFT");
    expect(result.current.nftTransferEnabled).toBe(false);

    await act(async () => {
      pending.resolve({ ownership: { status: "minted", holder: "0xabc", blockNumber: "7" } });
    });
    expect(widgetWindow.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({
      state: { stacked_blocks: 1 }, actions: { example: { enabled: true } },
    }), "*");
    expect(result.current.nftTransferEnabled).toBe(true);
    expect(nftState).toHaveBeenCalledTimes(1);
  });

  it("keeps local state visible with actions disabled when ownership is unavailable", async () => {
    const pkg = { title: "Local NFT", cid: "nft-cid", isDynamic: true, hasWidgetState: true,
      contractActions: { actions: { example: {} } } } as unknown as TypedPackage;
    const nftState = vi.fn().mockRejectedValue(new Error("RPC offline"));
    const { result, widgetWindow, onError } = setupHook({ pkg, staleStateDump: [], nftState });
    serviceMap.ownables.init = vi.fn();
    await act(async () => { await result.current.onLoad(); });
    expect(widgetWindow.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({
      state: { stacked_blocks: 1 }, actions: { example: { enabled: false } },
    }), "*");
    expect(result.current.nftTransferEnabled).toBe(false);
    expect(onError).not.toHaveBeenCalled();
  });

  it.each([0n, 120000000000000n])("shows a quoted action cost in the existing progress dialog: %s", async (value) => {
    const pending = deferred<void>();
    const action = vi.fn(async (_chain, _pkg, _action, _args, notifyCost) => {
      await notifyCost({ method: "adjust", value });
      await pending.promise;
      throw new Error("Test complete");
    });
    const pkg = { contractActions: { actions: { example: { function: "adjust(uint256,uint8)" } } } } as unknown as TypedPackage;
    const { chain, ctrl, messageHandler: handle, widgetWindow } = setupHook({ pkg, nftAction: action });
    const running = handle({
      source: widgetWindow,
      data: { type: "contract_call", ownable_id: chain.id, action: "example", args: {} },
    } as MessageEvent);
    await act(async () => { await Promise.resolve(); });

    expect(progressOpen).toHaveBeenCalledTimes(1);
    expect(progressOpen).toHaveBeenCalledWith({
      title: "Processing action",
      steps: [{ id: "nftAction", label: "Call adjust" }],
    });
    expect(ctrl.updateStep).toHaveBeenCalledWith(0, {
      label: "Call adjust",
      cost: value > 0n ? "0.00012 ETH" : undefined,
    });
    expect(progressClose).not.toHaveBeenCalled();
    pending.resolve();
    await running;
    expect(progressClose).toHaveBeenCalledTimes(1);
  });

  it("keeps an NFT action in flight without a request ID", async () => {
    const pending = deferred<void>();
    const action = vi.fn(async () => {
      await pending.promise;
      throw new Error("Test action failed");
    });
    const pkg = { contractActions: {} } as TypedPackage;
    const { chain, messageHandler: handle, widgetWindow } = setupHook({ pkg, nftAction: action });
    const data = { type: "contract_call", ownable_id: chain.id, action: "example", args: {} };

    const first = handle({ source: widgetWindow, data } as MessageEvent);
    await handle({ source: widgetWindow, data: { ...data, request_id: "second" } } as MessageEvent);

    expect(action).toHaveBeenCalledTimes(1);
    expect(widgetWindow.postMessage).toHaveBeenCalledWith(expect.objectContaining({
      request_id: "second",
      error: expect.objectContaining({ code: "ACTION_UNAVAILABLE" }),
    }), "*");

    pending.resolve();
    await first;
    expect(widgetWindow.postMessage).toHaveBeenLastCalledWith({
      type: "contract_call_result",
      ownable_id: chain.id,
      error: { code: "ACTION_FAILED", message: "Test action failed" },
    }, "*");
  });

  it("shares one dynamic initialization across concurrent load calls", async () => {
    const pkg = {
      title: "Block Stack",
      name: "ownable-block-stack",
      description: "Stack up to 7 blocks using public events",
      cid: "bafy-test",
      versions: [],
      isDynamic: true,
      hasMetadata: true,
      hasWidgetState: true,
      hasAttachments: false,
      isClosable: false,
      isConsumable: false,
      isConsumer: false,
      isTransferable: true,
    } satisfies TypedPackage;
    const initialization = deferred<void>();
    const { result, getStateDump, query } = setupHook({ pkg, staleStateDump: [] });
    serviceMap.ownables.init = vi.fn(() => initialization.promise);

    const first = result.current.onLoad();
    const second = result.current.onLoad();

    expect(second).toBe(first);
    expect(serviceMap.ownables.init).toHaveBeenCalledTimes(1);

    await act(async () => {
      initialization.resolve();
      await first;
    });

    expect(getStateDump).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith({ get_widget_state: {} }, []);
  });

  it("waits for initialization before applying pending chain events", () => {
    const pkg = {
      title: "Block Stack",
      name: "ownable-block-stack",
      description: "Stack up to 7 blocks using public events",
      cid: "bafy-test",
      versions: [],
      isDynamic: true,
      hasMetadata: true,
      hasWidgetState: true,
      hasAttachments: false,
      isClosable: false,
      isConsumable: false,
      isConsumer: false,
      isTransferable: true,
    } satisfies TypedPackage;
    const { getStateDump } = setupHook({ pkg, pendingChainEvent: true });

    expect(getStateDump).not.toHaveBeenCalled();
  });

  it("keeps execute messages on the private execute path", async () => {
    const { chain, execute, emitPublicEvent, messageHandler, widgetWindow } = setupHook();

    await act(async () => {
      await messageHandler({
        data: {
          type: "execute",
          ownable_id: chain.id,
          msg: { transfer: { to: "0xdef" } },
        },
        source: widgetWindow,
      } as MessageEvent);
    });

    expect(execute).toHaveBeenCalledWith(
      expect.any(EventChain),
      { transfer: { to: "0xdef" } },
      [],
      expect.any(Function),
      []
    );
    expect(emitPublicEvent).not.toHaveBeenCalled();
    expect(progressOpen).toHaveBeenCalledWith({
      title: "Processing action",
      steps: [
        { id: "signEvent", label: "Sign event" },
        { id: "anchor", label: "Anchor event" },
      ],
    });
  });

  it("routes emit messages through the public-event flow with the single-key msg envelope", async () => {
    const { chain, execute, emitPublicEvent, messageHandler, widgetWindow } = setupHook();

    await act(async () => {
      await messageHandler({
        data: {
          type: "emit",
          ownable_id: chain.id,
          msg: { drink: { amount: 25 } },
        },
        source: widgetWindow,
      } as MessageEvent);
    });

    expect(execute).not.toHaveBeenCalled();
    expect(emitPublicEvent).toHaveBeenCalledWith(
      expect.any(EventChain),
      "drink",
      { amount: 25 },
      expect.any(Function)
    );
    expect(progressOpen).toHaveBeenCalledWith({
      title: "Processing action",
      steps: [{ id: "emitPublicEvent", label: "Emit the public event" }],
    });
    expect(progressClose).toHaveBeenCalledTimes(1);
  });

  it("rejects archived widget messages before reaching either runtime path", async () => {
    const { chain, execute, emitPublicEvent, messageHandler, onError, widgetWindow } =
      setupHook({ archived: true });

    await act(async () => {
      await messageHandler({
        data: {
          type: "emit",
          ownable_id: chain.id,
          msg: { drink: { amount: 25 } },
        },
        source: widgetWindow,
      } as MessageEvent);
    });

    expect(execute).not.toHaveBeenCalled();
    expect(emitPublicEvent).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(
      "Interaction unavailable",
      "Archived ownables are read-only"
    );
    expect(progressOpen).not.toHaveBeenCalled();
  });

  it("ignores wrong ownable ids and rejects wrong iframe sources", async () => {
    const { chain, execute, emitPublicEvent, messageHandler, widgetWindow } = setupHook();

    await act(async () => {
      await messageHandler({
        data: {
          type: "emit",
          ownable_id: "eip155:84532:0xother",
          msg: { drink: { amount: 25 } },
        },
        source: widgetWindow,
      } as MessageEvent);
    });

    expect(execute).not.toHaveBeenCalled();
    expect(emitPublicEvent).not.toHaveBeenCalled();

    await expect(
      messageHandler({
        data: {
          type: "emit",
          ownable_id: chain.id,
          msg: { drink: { amount: 25 } },
        },
        source: {} as Window,
      } as MessageEvent)
    ).rejects.toThrow("Not allowed to execute msg on other Ownable");
    expect(execute).not.toHaveBeenCalled();
    expect(emitPublicEvent).not.toHaveBeenCalled();
  });

  it("refreshes the widget from the emitted replay state instead of a stale persisted dump", async () => {
    const pkg = {
      title: "Block Stack",
      name: "ownable-block-stack",
      description: "Stack up to 7 blocks using public events",
      cid: "bafy-test",
      versions: [],
      isDynamic: true,
      hasMetadata: true,
      hasWidgetState: true,
      hasAttachments: false,
      isClosable: false,
      isConsumable: false,
      isConsumer: false,
      isTransferable: false,
    } satisfies TypedPackage;
    const staleStateDump: any = [];
    const replayStateDump: any = [["stacked_blocks", 2]];
    const {
      chain,
      emitPublicEvent,
      messageHandler,
      query,
      widgetWindow,
    } = setupHook({
      pkg,
      staleStateDump,
      emitReplayStateDump: replayStateDump,
    });

    await act(async () => {
      await messageHandler({
        data: {
          type: "emit",
          ownable_id: chain.id,
          msg: { stack: { total_blocks: 2 } },
        },
        source: widgetWindow,
      } as MessageEvent);
    });

    expect(emitPublicEvent).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith({ get_widget_state: {} }, replayStateDump);
    expect((widgetWindow as any).postMessage).toHaveBeenCalledWith(
      { ownable_id: chain.id, state: { stacked_blocks: 2 } },
      "*"
    );
  });

  it("forwards emitted pending replay records to the outer public-event sync callback", async () => {
    const onPublicEventsChanged = vi.fn().mockResolvedValue(undefined);
    const {
      chain,
      emitPublicEvent,
      messageHandler,
      widgetWindow,
    } = setupHook({
      onPublicEventsChanged,
    });

    await act(async () => {
      await messageHandler({
        data: {
          type: "emit",
          ownable_id: chain.id,
          msg: { drink: { amount: 25 } },
        },
        source: widgetWindow,
      } as MessageEvent);
    });

    expect(emitPublicEvent).toHaveBeenCalledTimes(1);
    expect(onPublicEventsChanged).toHaveBeenCalledTimes(1);
    expect(onPublicEventsChanged).toHaveBeenCalledWith(
      chain.id,
      expect.objectContaining({
        pendingPublicEvents: [
          expect.objectContaining({
            status: "pending",
            sources: ["local"],
          }),
        ],
      })
    );
  });

  it("keeps widget progress open until a pending emit settles", async () => {
    let resolveEmit!: (value: any) => void;
    const emitPublicEventImpl = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveEmit = resolve;
        })
    );
    const pendingRecord = {
      replayKey: "pending:drink:1",
      event: {
        eventType: "drink",
        transactionHash: "0x" + "55".repeat(32),
        logIndex: 0,
        blockNumber: 0,
      },
      status: "pending",
      sources: ["local"],
    };
    const listTrackedPublicEvents = vi
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValue([pendingRecord]);
    const onPublicEventsChanged = vi.fn().mockResolvedValue(undefined);
    const { chain, messageHandler, widgetWindow } = setupHook({
      onPublicEventsChanged,
      emitPublicEventImpl,
      listTrackedPublicEvents,
    });

    let action!: Promise<void>;
    await act(async () => {
      action = messageHandler({
        data: {
          type: "emit",
          ownable_id: chain.id,
          msg: { drink: { amount: 25 } },
        },
        source: widgetWindow,
      } as MessageEvent);
    });

    expect(progressClose).not.toHaveBeenCalled();
    expect(onPublicEventsChanged).not.toHaveBeenCalled();

    await act(async () => {
      resolveEmit({
        stateDump: [],
        appliedEvents: [],
        appliedReplayKeys: [],
        duplicateReplayKeys: [],
        appliedPublicEvents: [],
        duplicatePublicEvents: [],
        complete: true,
        ignoredPublicEvents: [],
        pendingPublicEvents: [pendingRecord],
        confirmedPendingPublicEvents: [],
      });
      await action;
    });

    expect(progressClose).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => {
      expect(onPublicEventsChanged).toHaveBeenCalledWith(
        chain.id,
        expect.objectContaining({
          pendingPublicEvents: [expect.objectContaining({ status: "pending" })],
        })
      );
    });
  });

  it("keeps widget progress open until a wallet cancellation settles", async () => {
    let rejectEmit!: (error: Error) => void;
    const emitPublicEventImpl = vi.fn(
      () => new Promise((_, reject) => {
        rejectEmit = reject;
      })
    );
    const { chain, messageHandler, onError, widgetWindow } = setupHook({
      emitPublicEventImpl,
    });

    let action!: Promise<void>;
    await act(async () => {
      action = messageHandler({
        data: {
          type: "emit",
          ownable_id: chain.id,
          msg: { drink: { amount: 25 } },
        },
        source: widgetWindow,
      } as MessageEvent);
    });

    expect(progressClose).not.toHaveBeenCalled();
    rejectEmit(Object.assign(new Error("User rejected the request"), { code: 4001 }));

    await act(async () => {
      await action;
    });

    expect(progressClose).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(
      "Action cancelled",
      "Wallet request cancelled"
    );
  });

  it("does not let an older widget action close a newer progress session", async () => {
    let resolveFirst!: (replay: any) => void;
    const firstClose = vi.fn();
    const secondClose = vi.fn();
    const firstCtrl = {
      close: firstClose,
      setActive: vi.fn(),
      setDone: vi.fn(),
      setError: vi.fn(),
      updateStep: vi.fn(),
    };
    const secondCtrl = {
      close: secondClose,
      setActive: vi.fn(),
      setDone: vi.fn(),
      setError: vi.fn(),
      updateStep: vi.fn(),
    };
    const pendingReplay = {
      stateDump: [],
      appliedEvents: [],
      appliedReplayKeys: [],
      duplicateReplayKeys: [],
      appliedPublicEvents: [],
      duplicatePublicEvents: [],
      complete: true,
      ignoredPublicEvents: [],
      pendingPublicEvents: [],
      confirmedPendingPublicEvents: [],
    };
    let invocation = 0;
    const emitPublicEventImpl = vi.fn(() => {
      invocation += 1;
      if (invocation === 1) {
        return new Promise((resolve) => { resolveFirst = resolve; });
      }
      return Promise.resolve(pendingReplay);
    });
    const { chain, messageHandler, widgetWindow } = setupHook({ emitPublicEventImpl });
    progressOpen
      .mockReset()
      .mockReturnValueOnce([firstCtrl, vi.fn()])
      .mockReturnValueOnce([secondCtrl, vi.fn()]);

    const first = messageHandler({
      data: { type: "emit", ownable_id: chain.id, msg: { drink: { amount: 1 } } },
      source: widgetWindow,
    } as MessageEvent);
    const second = messageHandler({
      data: { type: "emit", ownable_id: chain.id, msg: { drink: { amount: 2 } } },
      source: widgetWindow,
    } as MessageEvent);

    await act(async () => { await second; });
    expect(secondClose).toHaveBeenCalledTimes(1);
    resolveFirst(pendingReplay);
    await act(async () => { await first; });
    expect(firstClose).not.toHaveBeenCalled();
    expect(secondClose).toHaveBeenCalledTimes(1);
  });

  it("releases its owned progress session when unmounted during a pending action", async () => {
    let resolveEmit!: (replay: any) => void;
    const emitPublicEventImpl = vi.fn(() => new Promise((resolve) => { resolveEmit = resolve; }));
    const pendingReplay = {
      stateDump: [],
      appliedEvents: [],
      appliedReplayKeys: [],
      duplicateReplayKeys: [],
      appliedPublicEvents: [],
      duplicatePublicEvents: [],
      complete: true,
      ignoredPublicEvents: [],
      pendingPublicEvents: [],
      confirmedPendingPublicEvents: [],
    };
    const { chain, messageHandler, render, widgetWindow } = setupHook({ emitPublicEventImpl });
    const action = messageHandler({
      data: { type: "emit", ownable_id: chain.id, msg: { drink: { amount: 1 } } },
      source: widgetWindow,
    } as MessageEvent);

    render.unmount();
    expect(progressClose).toHaveBeenCalledTimes(1);
    resolveEmit(pendingReplay);
    await act(async () => { await action; });
    expect(progressClose).toHaveBeenCalledTimes(1);
  });
});
