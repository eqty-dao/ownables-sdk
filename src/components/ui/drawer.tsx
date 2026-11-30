import { Drawer as HeroDrawer } from "@heroui/react/drawer";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/utils/cn";

export interface DrawerProps extends Omit<ComponentProps<typeof HeroDrawer.Dialog>, "className" | "children"> {
  anchor?: "left" | "right" | "top" | "bottom";
  hideBackdrop?: boolean;
  onClose?: () => void;
  open?: boolean;
  className?: string;
  children?: ReactNode;
}

export function DrawerClose({ className, ...rest }: Omit<ComponentProps<typeof HeroDrawer.CloseTrigger>, "className"> & { className?: string }) {
  return <HeroDrawer.CloseTrigger className={cn("static shrink-0", className)} {...rest} />;
}

export interface DrawerHeaderProps { title: ReactNode; closeAriaLabel?: string }
export function DrawerHeader({ title, closeAriaLabel = "Close" }: DrawerHeaderProps) {
  return <HeroDrawer.Header className="flex-row items-center justify-between border-b border-separator p-6">
    <HeroDrawer.Heading>{title}</HeroDrawer.Heading>
    <DrawerClose aria-label={closeAriaLabel} />
  </HeroDrawer.Header>;
}

export function Drawer({ anchor = "left", hideBackdrop, onClose, open = false, className, children, ...rest }: DrawerProps) {
  // Closed controls must disappear before a follow-up confirmation opens.
  if (!open) return null;
  return <HeroDrawer.Backdrop isOpen={open} onOpenChange={(next) => !next && onClose?.()}
      variant={hideBackdrop ? "transparent" : "opaque"}
      isDismissable={!!onClose} isKeyboardDismissDisabled={!onClose} className="z-1300">
      <HeroDrawer.Content placement={anchor} className="z-1400">
        <HeroDrawer.Dialog
          className={cn("max-h-dvh max-w-full overflow-auto p-0", (anchor === "left" || anchor === "right") && "max-sm:w-full", className)}
          {...rest}
        >{children}</HeroDrawer.Dialog>
      </HeroDrawer.Content>
  </HeroDrawer.Backdrop>;
}
