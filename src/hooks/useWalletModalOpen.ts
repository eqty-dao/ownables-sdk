import { useAccountModal, useChainModal, useConnectModal } from "@rainbow-me/rainbowkit";

export function useWalletModalOpen(): boolean {
  const { accountModalOpen } = useAccountModal();
  const { chainModalOpen } = useChainModal();
  const { connectModalOpen } = useConnectModal();
  return accountModalOpen || chainModalOpen || connectModalOpen;
}
