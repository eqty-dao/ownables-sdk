import { Button } from "@/components/ui";
import { Plus } from "lucide-react";
import { cva } from "class-variance-authority";
import { cn } from "@/utils/cn";

const issueOwnableButton = cva(
  "mt-2 flex w-full items-start justify-start gap-3 rounded-[14px] border-2 p-4 border-dashed text-left transition-all",
  {
    variants: {
      selected: {
        true: "border-accent bg-accent-soft shadow-md dark:bg-accent-soft",
        false: "border-separator bg-surface hover:border-indigo-400 dark:border-separator dark:bg-surface-secondary dark:hover:border-accent",
      },
      dimmed: {
        true: "cursor-not-allowed opacity-40",
        false: "",
      },
    },
    defaultVariants: { selected: false, dimmed: false },
  }
);

interface IssueOwnableButtonProps {
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
}

export default function IssueOwnableButton({ selected, disabled, onClick }: IssueOwnableButtonProps) {
  return (
    <Button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(issueOwnableButton({ selected, dimmed: disabled }))}
    >
      <div className={cn("flex h-16 w-16 shrink-0 items-center justify-center rounded-[14px] bg-accent-soft transition-all")}>
        <Plus className="h-8 w-8 text-accent dark:text-accent" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground dark:text-foreground">
          Issue an Ownable
        </p>
        <p className="text-xs font-medium text-muted dark:text-muted">
          Create a new ownable from a package
        </p>
      </div>
    </Button>
  );
}
