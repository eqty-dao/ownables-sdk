import { useCallback } from "react";
import { formatEther } from "viem";
import type { NftConfirmation } from "@ownables/core";
import { useDialogs } from "@/contexts/Dialogs.context";

export function useNftConfirmation() {
  const { showConfirm } = useDialogs();
  return useCallback((details: NftConfirmation) => new Promise<void>((resolve, reject) => {
    showConfirm({
      title: details.method === "mint" ? "Confirm NFT mint" : "Confirm NFT action",
      ok: "Continue to wallet",
      message: <span className="block break-all">
        {details.method} on {details.nft.network}<br />
        Collection: {details.nft.address}<br />
        Token ID: {details.nft.id}<br />
        {details.recipient && <>Recipient: {details.recipient}<br /></>}
        {details.mood !== undefined && <>Mood: {details.mood}<br /></>}
        Payment: {formatEther(details.value)} ETH<br />
        Estimated gas: {details.gas.toString()} units
      </span>,
      onConfirm: resolve,
      onCancel: () => reject(new Error("NFT transaction cancelled")),
    });
  }), [showConfirm]);
}
