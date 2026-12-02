import { mnemonicToAccount } from "viem/accounts";
import { base, baseSepolia } from "viem/chains";
import { createPublicClient, createWalletClient, http, type PublicClient, type WalletClient } from "viem";

export const DEFAULT_E2E_MNEMONIC =
  "test test test test test test test test test test test junk";
export const E2E_ADDRESS_INDEX_KEY = "ownables:e2e:address-index";

function getChainById(chainId: number) {
  switch (chainId) {
    case base.id:
      return base;
    case baseSepolia.id:
      return baseSepolia;
    default:
      throw new Error(`Unsupported chain ID for E2E wallet: ${chainId}`);
  }
}

export function getE2EAccount() {
  const mnemonic = import.meta.env.VITE_E2E_MNEMONIC?.trim() || DEFAULT_E2E_MNEMONIC;
  const storedIndex =
    import.meta.env.VITE_E2E !== "1" || typeof localStorage === "undefined"
      ? undefined
      : localStorage.getItem(E2E_ADDRESS_INDEX_KEY) ?? undefined;
  const indexRaw = storedIndex ?? import.meta.env.VITE_E2E_ADDRESS_INDEX;
  const addressIndex = Number.isFinite(Number(indexRaw)) ? Number(indexRaw) : 0;
  return mnemonicToAccount(mnemonic, { addressIndex });
}

export function createE2EViemClients(chainId: number): {
  address: `0x${string}`;
  walletClient: WalletClient;
  publicClient: PublicClient;
} {
  const chain = getChainById(chainId);
  const account = getE2EAccount();
  const rpcUrl = import.meta.env.VITE_E2E_RPC_URL || chain.rpcUrls.default.http[0];

  const walletClient = createWalletClient({
    account,
    chain,
    transport: http(rpcUrl),
  }) as WalletClient;

  // Give automatic demo signatures the visible waiting step of a real wallet.
  const signTypedData = walletClient.signTypedData.bind(walletClient);
  walletClient.signTypedData = async (parameters) => {
    await new Promise<void>((resolve) => setTimeout(resolve, 2_000));
    return signTypedData(parameters);
  };

  const publicClient = createPublicClient({
    chain,
    transport: http(rpcUrl),
    pollingInterval: 250,
  }) as PublicClient;

  return { address: account.address, walletClient, publicClient };
}
