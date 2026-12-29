import { isE2E } from "@/utils/isE2E";
import {
  BrowserRuntimeRpcProvider,
  BrowserRuntimeSourceProvider,
  HubService,
  hubNetworkFromChainId,
  IDBService,
  LocalStorageService,
  PackageService,
  RelayService,
} from "@ownables/platform-browser";
import type { PublicClient, WalletClient } from "viem";
import { verifyTypedData } from "viem";
import { createE2EViemClients } from "@/utils/E2EWallet";
import { EQTYService } from "@ownables/adapter-viem";
import { AnchorValidationService, EventChainService, NftFlowService, OwnableService, PollingService, PublicEventReplayService } from "@ownables/core";
import type { AnchorProvider, KVStore } from "@ownables/core";
import { BuilderService } from "@ownables/builder";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as const;

const anchorAddresses: Record<number, `0x${string}` | undefined> = {
  8453: import.meta.env.VITE_BASE_MAINNET_ANCHOR_ADDRESS as `0x${string}` | undefined,
  84532: import.meta.env.VITE_BASE_SEPOLIA_ANCHOR_ADDRESS as `0x${string}` | undefined,
};

export interface ServiceMap {
  relay: RelayService;
  localStorage: LocalStorageService;
  eqty: EQTYService & AnchorProvider;
  anchorValidation: AnchorValidationService;
  replay: PublicEventReplayService;
  runtimeSource: BrowserRuntimeSourceProvider;
  runtimeRpc: BrowserRuntimeRpcProvider;
  idb: IDBService;
  eventChains: EventChainService;
  packages: PackageService;
  ownables: OwnableService;
  polling: PollingService;
  builder: BuilderService;
  hub: HubService;
  nft: NftFlowService;
}

export type ServiceKey = keyof ServiceMap;

type ServiceFactory<T = any> = (container: ServiceContainer) => Promise<T> | T;
const relayUrl = import.meta.env.VITE_RELAY || import.meta.env.VITE_LOCAL || "";
const hubUrl = import.meta.env.VITE_HUB || "";

export default class ServiceContainer {
  private readonly cache = new Map<ServiceKey, Promise<any>>();
  private readonly factories = new Map<ServiceKey, ServiceFactory>();
  private readonly resources: Array<{ close(): void | Promise<void> }> = [];
  private disposePromise?: Promise<void>;
  private disposalStarted = false;

  private getAnchorContractAddress(): `0x${string}` {
    return anchorAddresses[this.chainId] ?? ZERO_ADDRESS;
  }

  constructor(
    public readonly address: string,
    public readonly chainId: number,
    public readonly walletClient?: WalletClient,
    public readonly publicClient?: PublicClient
  ) {
    this.register(
      "eqty",
      async (c) => {
        if (isE2E) {
          const { address, walletClient, publicClient } = createE2EViemClients(
            c.chainId!
          );
          return new EQTYService(address, c.chainId!, walletClient, publicClient, undefined, {
            anchor: { contractAddress: c.getAnchorContractAddress() },
          });
        }

        return new EQTYService(c.address!, c.chainId!, c.walletClient, c.publicClient, undefined, {
          anchor: { contractAddress: c.getAnchorContractAddress() },
        });
      }
    );

    this.register("anchorValidation", async (c) => new AnchorValidationService(await c.get("eqty")));
    this.register("replay", () => new PublicEventReplayService());
    this.register("runtimeSource", () => new BrowserRuntimeSourceProvider());
    this.register("runtimeRpc", () => new BrowserRuntimeRpcProvider());
    this.register("idb", async (c) => c.ownResource(await IDBService.open(`${c.chainId}:${c.address}`)));

    this.register(
      "localStorage",
      async (c) => new LocalStorageService(`${c.chainId}:${c.address}`)
    );

    this.register(
      "relay",
      async (c) => new RelayService(await c.get("eqty"), { relayUrl })
    );

    this.register(
      "hub",
      (c) => new HubService(hubUrl, hubNetworkFromChainId(c.chainId))
    );

    this.register(
      "eventChains",
      async (c) =>
        new EventChainService(
          await c.get("idb"),
          await c.get("eqty"),
          await c.get("anchorValidation"),
          new LocalStorageService() as unknown as KVStore
        )
    );

    this.register("packages", async (c) => {
      // Packages are stored globally and not per account
      const idb = c.ownResource(await IDBService.packages());
      const legacyIdb = c.ownResource(await IDBService.main());
      const storage = new LocalStorageService();
      return new PackageService(idb, await c.get("relay"), storage, {
        exampleUrl: import.meta.env.VITE_OWNABLE_EXAMPLES_URL,
        legacyIdb,
      });
    });

    this.register(
      "ownables",
      async (c) => {
        const eqty = await c.get("eqty");
        const eventChains = await c.get("eventChains");
        const packages = await c.get("packages");
        const publicClient = isE2E ? createE2EViemClients(c.chainId).publicClient : c.publicClient;
        return new OwnableService({
          stateStore: await c.get("idb"),
          eventChains,
          anchorProvider: eqty,
          packages,
          runtimeSource: await c.get("runtimeSource"),
          runtimeRpc: await c.get("runtimeRpc"),
          replay: await c.get("replay"),
          consumption: {
            async getAttachment(cid) {
              const file = await packages.findAttachment(cid);
              return file && new Uint8Array(await file.arrayBuffer());
            },
            async putAttachment(cid, bytes, mediaType) {
              const view = bytes.buffer instanceof ArrayBuffer
                ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
                : new Uint8Array(bytes);
              await packages.storeAttachment(cid, new File([view], cid, {
                type: mediaType ?? "application/octet-stream",
              }));
            },
            verifySignature: async (address, domain, types, message, signature) => {
              if (!types.Event) return false;
              const typedData = {
                address: address as `0x${string}`,
                domain,
                types: { ...types, Event: types.Event },
                primaryType: "Event" as const,
                message,
                signature: signature as `0x${string}`,
              };
              return publicClient
                ? publicClient.verifyTypedData(typedData)
                : verifyTypedData(typedData);
            },
            verifyAnchors(chain) {
              return eqty.validateOwnableAnchors(chain);
            },
            getPublicEvents(chain, anchorEvidence) {
              return eqty.getOwnablePublicEvents(chain, anchorEvidence);
            },
          },
        });
      }
    );

    this.register("nft", async (c) => {
      const hub = await c.get("hub");
      return new NftFlowService({
        packages: await c.get("packages"),
        ownables: await c.get("ownables"),
        eventChains: await c.get("eventChains"),
        store: await c.get("idb"),
        adapter: (await c.get("eqty")).nft,
        async publish(content, filename, ownableId) {
          const result = await hub.uploadOwnable(content, filename);
          if (result.ownableId !== ownableId) throw new Error("Hub returned another Ownable");
          await hub.waitForPublishedOwnable(ownableId);
        },
      });
    });

    this.register(
      "polling",
      async (c) =>
        new PollingService(await c.get("relay"), await c.get("localStorage"))
    );

    this.register(
      "builder",
      async (c) => new BuilderService({ packageService: await c.get("packages") })
    );
  }

  get key() {
    return `${this.address}:${this.chainId}`;
  }

  private register<K extends ServiceKey>(
    key: K,
    factory: ServiceFactory<ServiceMap[K]>
  ): void {
    this.factories.set(key, factory as ServiceFactory);
  }

  has(key: ServiceKey): boolean {
    return this.factories.has(key);
  }

  async get<K extends ServiceKey>(key: K): Promise<ServiceMap[K]> {
    if (this.disposalStarted) throw new Error("Service container is disposing or disposed");
    if (!this.factories.has(key))
      throw new Error(`No service factory registered for key: ${key}`);
    if (this.cache.has(key)) return this.cache.get(key)!;

    const promise = Promise.resolve(this.factories.get(key)!(this)).catch(
      async (error) => {
        this.cache.delete(key);
        if (this.resources.length > 0) await this.dispose();
        throw error;
      }
    );
    this.cache.set(key, promise);

    return await promise;
  }

  private ownResource<T extends { close(): void | Promise<void> }>(resource: T): T {
    this.resources.push(resource);
    return resource;
  }

  async dispose(): Promise<void> {
    if (this.disposePromise) return this.disposePromise;
    this.disposalStarted = true;
    if (typeof localStorage !== "undefined") {
      RelayService.clearWalletAuth(this.address, this.chainId, localStorage);
    }
    this.disposePromise = (async () => {
      await Promise.allSettled(this.cache.values());
      const resources = [...this.resources].reverse();
      this.resources.length = 0;
      const results = await Promise.allSettled(
        resources.map((resource) => resource.close())
      );
      this.cache.clear();
      const failures = results.filter(
        (result): result is PromiseRejectedResult => result.status === "rejected"
      );
      if (failures.length > 0) {
        throw new AggregateError(
          failures.map((failure) => failure.reason),
          "Failed to dispose one or more SDK resources"
        );
      }
    })();
    return this.disposePromise;
  }
}
