import { Chip } from "@heroui/react/chip";
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/utils/cn";

const tagVariants = cva("inline-flex items-center gap-1", {
  variants: {
    variant: { neutral: "", closed: "", consumable: "", consumed: "", transferred: "" },
    color: { default: "", success: "", warning: "", danger: "", info: "" },
    display: { badge: "", ghost: "bg-transparent px-0" },
  },
  defaultVariants: { variant: "neutral", color: "default", display: "badge" },
});

export type TagProps = React.HTMLAttributes<HTMLSpanElement> &
  VariantProps<typeof tagVariants> & {
    icon?: React.ReactNode;
    value: React.ReactNode;
  };

export function Tag({ className, variant, color, display, icon, value, ...props }: TagProps) {
  const tones = { default: "default", success: "success", warning: "warning", danger: "danger", info: "accent" } as const;
  const tone = color && color !== "default" ? tones[color] : variant === "consumable" ? "warning" : variant === "transferred" ? "accent" : "default";
  return (
    <Chip size="sm" variant="soft" color={tone} className={cn(tagVariants({ variant, color, display }), className)} {...props}>
      {icon}
      <span className={cn(variant === "consumed" && "line-through")}>{value}</span>
    </Chip>
  );
}
