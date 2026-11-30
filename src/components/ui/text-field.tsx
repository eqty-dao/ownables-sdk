import {
  forwardRef,
  type InputHTMLAttributes,
  type Ref,
  type TextareaHTMLAttributes,
} from "react";
import { Input } from "@heroui/react/input";
import { TextArea } from "@heroui/react/textarea";
import { cn } from "@/utils/cn";

type SharedProps = {
  className?: string;
  error?: boolean;
  helperText?: string;
  label?: string;
  multiline?: boolean;
  rows?: number;
};

type InputTextFieldProps = SharedProps & InputHTMLAttributes<HTMLInputElement>;
type TextareaTextFieldProps = SharedProps & TextareaHTMLAttributes<HTMLTextAreaElement>;

export type TextFieldProps = InputTextFieldProps | TextareaTextFieldProps;

export const TextField = forwardRef<HTMLInputElement | HTMLTextAreaElement, TextFieldProps>(function TextField(
  { className, label, helperText, error, multiline, rows = 3, ...rest },
  ref
) {
  return (
    <label className={cn("flex w-full flex-col gap-1", className)}>
      {label ? <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{label}</span> : null}
      {multiline ? (
        <TextArea
          ref={ref as Ref<HTMLTextAreaElement>}
          rows={rows}
          className={cn(
            "w-full",
            error ? "border-danger" : ""
          )}
          {...(rest as TextareaHTMLAttributes<HTMLTextAreaElement>)}
        />
      ) : (
        <Input
          ref={ref as Ref<HTMLInputElement>}
          className={cn(
            "w-full",
            error ? "border-danger" : ""
          )}
          {...(rest as InputHTMLAttributes<HTMLInputElement>)}
        />
      )}
      {helperText ? <small className={cn("text-xs text-slate-500 dark:text-slate-400", error ? "text-red-600 dark:text-red-400" : "")}>{helperText}</small> : null}
    </label>
  );
});
