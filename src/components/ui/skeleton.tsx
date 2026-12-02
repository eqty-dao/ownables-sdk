import { Skeleton as HeroSkeleton } from "@heroui/react/skeleton";
import type React from "react";
import type { CSSProperties } from "react";

type SkeletonProps = React.HTMLAttributes<HTMLDivElement> & {
  width?: number | string;
  height?: number | string;
};

export function Skeleton({ width, height, style, ...rest }: SkeletonProps) {
  const sizeStyle: CSSProperties = { ...(width != null ? { width } : {}), ...(height != null ? { height } : {}) };
  return <HeroSkeleton aria-hidden="true" style={{ ...sizeStyle, ...style }} {...rest} />;
}
