import { connectorsForWallets, getDefaultConfig } from "@rainbow-me/rainbowkit";
import { injectedWallet } from "@rainbow-me/rainbowkit/wallets";
import { createConfig, http } from "wagmi";
import { base, baseSepolia } from "wagmi/chains";

export function createWalletConfig() {
  const projectId = (import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || "").trim();
  const options = {
    chains: [baseSepolia, base] as const,
    transports: {
      [baseSepolia.id]: http(import.meta.env.VITE_BASE_SEPOLIA_RPC_URL || undefined),
      [base.id]: http(import.meta.env.VITE_BASE_MAINNET_RPC_URL || undefined),
    },
  };

  if (projectId) {
    return getDefaultConfig({ ...options, appName: "Ownable SDK", projectId });
  }

  return createConfig({
    ...options,
    connectors: connectorsForWallets(
      [{ groupName: "Browser wallets", wallets: [injectedWallet] }],
      { appName: "Ownable SDK", projectId: "" }
    ),
  });
}
