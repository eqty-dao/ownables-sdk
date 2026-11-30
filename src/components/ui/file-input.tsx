import { forwardRef } from "react";
import { Upload } from "lucide-react";
import { cva } from "class-variance-authority";
import { cn } from "@/utils/cn";

const fileInput = cva(
  [
    "flex cursor-pointer items-center gap-3 rounded-xl border border-dashed px-4 py-3 text-sm transition-colors",
    "border-separator bg-surface-secondary hover:border-indigo-400 hover:bg-accent-soft/50",
    "dark:border-separator dark:bg-surface dark:hover:border-accent dark:hover:bg-indigo-950/10",
  ],
  {
    variants: {
      disabled: {
        true: "cursor-not-allowed opacity-50",
        false: "",
      },
    },
    defaultVariants: { disabled: false },
  }
);

export interface FileInputProps {
  accept?: string;
  disabled?: boolean;
  fileName?: string;
  name?: string;
  placeholder?: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  className?: string;
}

export const FileInput = forwardRef<HTMLInputElement, FileInputProps>(
  (
    { accept, disabled, fileName, name, placeholder = "Choose file…", onChange, className },
    ref
  ) => (
    <label className={cn(fileInput({ disabled: !!disabled }), className)}>
      <Upload className="h-4 w-4 shrink-0 text-muted dark:text-muted" />
      <span className={cn("truncate", fileName ? "text-foreground dark:text-foreground" : "text-muted dark:text-muted")}>
        {fileName || placeholder}
      </span>
      <input
        ref={ref}
        type="file"
        accept={accept}
        disabled={disabled}
        name={name}
        onChange={onChange}
        className="sr-only"
      />
    </label>
  )
);

FileInput.displayName = "FileInput";
