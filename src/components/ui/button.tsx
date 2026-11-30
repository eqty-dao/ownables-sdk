import { forwardRef, type ButtonHTMLAttributes, type ComponentProps } from "react";
import { Button as HeroButton } from "@heroui/react/button";
import { cn } from "@/utils/cn";

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "color"> & {
  variant?: "primary" | "danger" | "danger-outlined" | "ghost" | null;
  size?: "small" | "medium" | "large" | null;
};

const variants = { primary: "primary", danger: "danger", "danger-outlined": "danger-soft", ghost: "ghost" } as const;
const sizes = { small: "sm", medium: "md", large: "lg" } as const;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, size, variant, disabled, type = "button", ...rest }, ref
) {
  // HeroUI renders a button, so existing native button handlers retain their element target.
  const nativeProps = rest as ComponentProps<typeof HeroButton>;
  return <HeroButton ref={ref} type={type} isDisabled={disabled} size={sizes[size ?? "medium"]}
    variant={variants[variant ?? "ghost"]} className={cn("h-auto min-h-9 whitespace-normal", className)} {...nativeProps} />;
});
