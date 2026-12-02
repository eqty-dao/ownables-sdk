import { Box } from "@/components/ui";
import { useAccount, useBalance } from "wagmi";
import { formatUnits } from "viem";
import useEqtyToken from "@/hooks/useEqtyToken";

const balanceLabelClass = "mb-1 text-xs text-muted dark:text-muted";
const balanceValueClass = "text-2xl font-bold text-foreground dark:text-foreground";

interface WalletBalanceProps {
  /** When false, polling is paused. */
  active?: boolean;
}

export default function WalletBalance({ active = true }: WalletBalanceProps) {
  const { address } = useAccount();
  const { data: ethBalance } = useBalance({ address, query: { refetchInterval: active ? 10000 : false } });
  const { balance: eqtyBalance } = useEqtyToken({ address });

  return (
    <>
      <Box>
        <p className={balanceLabelClass}>ETH Balance</p>
        <p className={balanceValueClass}>
          {ethBalance ? `${Number(formatUnits(ethBalance.value, ethBalance.decimals)).toFixed(4)} ETH` : "— ETH"}
        </p>
      </Box>
      <Box>
        <p className={balanceLabelClass}>EQTY Balance</p>
        <p className={balanceValueClass}>
          {eqtyBalance != null
            ? `${(Number(eqtyBalance.value) / 10 ** eqtyBalance.decimals).toFixed(2)} EQTY`
            : "— EQTY"}
        </p>
      </Box>
    </>
  );
}
