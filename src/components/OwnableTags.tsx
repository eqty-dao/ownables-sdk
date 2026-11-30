import { Tag } from "@/components/ui";
import { ArrowRightLeft, CircleOff, Zap } from "lucide-react";
import type { TagProps } from "@/components/ui/tag";
import { cn } from "@/utils/cn"

interface OwnableTagsProps {
  isDossier?: boolean;
  isClosable?: boolean;
  isClosed?: boolean;
  isConsumable: boolean;
  isConsumed: boolean;
  isTransferred: boolean;
  display?: TagProps["display"];
  className?: string;
}

export default function OwnableTags({
  isDossier = false,
  isClosable = false,
  isClosed = false,
  isConsumable,
  isConsumed,
  isTransferred,
  display = "badge",
  className,
}: OwnableTagsProps) {
  if (!isDossier && !isTransferred && !isConsumable && !isClosable) return null;

  return (
    <div className={cn('flex flex-wrap items-center gap-2.5', className)}>
      {isDossier && (
        <Tag display={display} variant="neutral" value="Dossier" />
      )}
      {isClosable && isClosed && (
        <Tag display={display} variant="closed" icon={<CircleOff className="h-3 w-3" />} value="Closed" />
      )}
      {isConsumable && (
        <Tag display={display} variant={isConsumed ? "consumed" : "consumable"} icon={<Zap className="h-3 w-3" />} value={isConsumed ? "Consumed" : "Consumable"} />
      )}
      {isTransferred && (
        <Tag display={display} variant="transferred" icon={<ArrowRightLeft className="h-3 w-3" />} value="Transferred" />
      )}
    </div>
  );
}
