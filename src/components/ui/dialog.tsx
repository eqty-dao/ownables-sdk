import { Modal } from "@heroui/react/modal";
import type { ComponentProps, ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/utils/cn";

export interface DialogProps extends Omit<ComponentProps<typeof Modal.Dialog>, "className" | "children"> {
  open?: boolean;
  onClose?: () => void;
  className?: string;
  children?: ReactNode;
}

export function Dialog({ open = false, onClose, className, children, ...rest }: DialogProps) {
  return (
    <Modal.Backdrop isOpen={open} onOpenChange={(next) => !next && onClose?.()}
        isDismissable={!!onClose} isKeyboardDismissDisabled={!onClose} className="z-1300">
        <Modal.Container placement="center" scroll="outside" className="p-0 sm:w-full sm:p-4">
          <Modal.Dialog
            className={cn(
              "h-dvh max-w-none overflow-auto rounded-none p-0 sm:h-auto sm:max-h-[calc(100dvh-32px)]",
              "sm:w-[min(640px,calc(100vw-32px))] sm:rounded-3xl",
              className
            )}
            {...rest}
          >
            {children}
          </Modal.Dialog>
        </Modal.Container>
    </Modal.Backdrop>
  );
}

export interface DialogHeaderProps { title: ReactNode; closeAriaLabel?: string }
export function DialogHeader({ title, closeAriaLabel = "Close" }: DialogHeaderProps) {
  return <Modal.Header className="flex-row items-center justify-between px-6 pb-2 pt-6">
    <Modal.Heading>{title}</Modal.Heading>
    <DialogClose aria-label={closeAriaLabel} />
  </Modal.Header>;
}

export function DialogClose({ className, ...rest }: Omit<ComponentProps<typeof Modal.CloseTrigger>, "children" | "className"> & { className?: string }) {
  return <Modal.CloseTrigger className={cn("static shrink-0", className)} {...rest} />;
}

export function DialogTitle({ className, ...rest }: ComponentPropsWithoutRef<"h2">) {
  return <Modal.Heading className={cn("px-6 pb-1 pt-6", className)} {...rest} />;
}

export function DialogContent({ className, ...rest }: ComponentPropsWithoutRef<"div">) {
  return <Modal.Body className={cn("mx-0 px-6 py-4", className)} {...rest} />;
}

export function DialogContentText({ className, ...rest }: ComponentPropsWithoutRef<"p">) {
  return <p className={cn("text-sm text-muted", className)} {...rest} />;
}

export function DialogActions({ className, ...rest }: ComponentPropsWithoutRef<"div">) {
  return <Modal.Footer className={cn("flex justify-end gap-2 px-6 pb-6 pt-2", className)} {...rest} />;
}
