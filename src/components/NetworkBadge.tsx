import { useAccount } from "wagmi";
import { useChainModal } from "@rainbow-me/rainbowkit";
import { cn } from "@/utils/cn";

export default function NetworkBadge({ danger }: { danger?: boolean }) {
  const { chain } = useAccount();
  const { openChainModal } = useChainModal();

  if (!chain) return null;

  return (
    <button
      type="button"
      onClick={() => openChainModal?.()}
      className={cn("inline-flex cursor-pointer items-center gap-2 rounded-lg border border-indigo-200 bg-accent-soft px-3 py-1.5 transition-colors hover:bg-indigo-100 dark:border-indigo-900 dark:bg-accent-soft dark:hover:bg-indigo-950/50")}
      title="Click to switch network"
    >
      <span className="h-2 w-2 rounded-full bg-accent dark:bg-indigo-400" />
      <span className="text-sm font-medium text-accent dark:text-accent">
        {chain.name?.toUpperCase() ?? "NETWORK"}
      </span>
    </button>
  );
}
