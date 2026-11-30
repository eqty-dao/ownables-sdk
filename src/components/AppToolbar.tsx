import { Alert, IconButton, Tag } from "@/components/ui";
import { Chip } from "@heroui/react/chip";
import logo from "@/assets/logo.svg";
import { Menu as MenuIcon, TriangleAlert as WarningIcon } from "lucide-react";
import { cva } from "class-variance-authority";
import { cn } from "@/utils/cn";
import { BASE_CHAIN_ID, BASE_SEPOLIA_CHAIN_ID } from "eqty-core";

interface AppToolbarProps {
  onMenuClick: () => void;
  chainId?: number;
  isConnected: boolean;
  isHubAvailable?: boolean | null;
}

const warningStrip = cva(
  "flex items-center gap-2 rounded-none border-b px-4 py-2 text-sm",
  {
    variants: {
      tone: {
        warning: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200",
      },
    },
    defaultVariants: {
      tone: "warning",
    },
  }
);

const toolbarIconButton = cva("relative text-white hover:bg-surface/20");
const toolbarTagClass = "hidden px-3 py-1.5 font-semibold lg:inline-flex";

export default function AppToolbar({
  onMenuClick,
  chainId,
  isConnected,
  isHubAvailable,
}: AppToolbarProps) {
  const supportsBaseNetwork =
    chainId === BASE_CHAIN_ID || chainId === BASE_SEPOLIA_CHAIN_ID;
  const showNetworkWarning = isConnected && !supportsBaseNetwork;

  return (
    <>
      {showNetworkWarning && (
        <Alert
          severity="warning"
          icon={<WarningIcon className="h-4 w-4" />}
          className={cn(warningStrip())}
        >
          Please switch to <strong>Base</strong> or <strong>Base Sepolia</strong> to use this application.
        </Alert>
      )}
      <header className="sticky top-0 z-10 bg-accent px-4 py-3 shadow-lg sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <img
            src={logo}
            className="h-8 w-auto max-w-[min(55vw,300px)]"
            alt="Ownables Logo"
          />
          <div className="flex items-center gap-2">
            {isConnected && chainId === BASE_SEPOLIA_CHAIN_ID && (
              <Chip variant="secondary" color="accent" className="hidden lg:inline-flex">
                Testnet
              </Chip>
            )}
            {isHubAvailable === false && (
              <Tag
                color="danger"
                icon={<WarningIcon className="h-3.5 w-3.5" />}
                value="Hub unavailable"
                className={toolbarTagClass}
              />
            )}

            <IconButton
              aria-label="menu"
              className={cn(toolbarIconButton())}
              onClick={onMenuClick}
            >
              <MenuIcon />
            </IconButton>
          </div>
        </div>
      </header>
    </>
  );
}
