import { forwardRef, type ComponentProps } from "react";
import { cn } from "@/utils/cn";
import { Switch as HeroSwitch } from "@heroui/react/switch";

type SwitchProps = Omit<ComponentProps<typeof HeroSwitch>, "onChange" | "children" | "size" | "inputRef" | "className"> & {
  className?: string;
  checked?: boolean;
  disabled?: boolean;
  onChange?: (event: { target: { checked: boolean } }) => void;
  size?: "small" | "medium";
};

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(function Switch(
  { checked, disabled, onChange, className, size = "medium", ...rest }, ref
) {
  return <HeroSwitch className={cn("wallet-switch", className)} inputRef={ref} isSelected={checked} isDisabled={disabled}
    onChange={(next) => { if (!disabled && !rest.isDisabled) onChange?.({ target: { checked: next } }); }} size={size === "small" ? "sm" : "md"} {...rest}>
    <HeroSwitch.Content><HeroSwitch.Control><HeroSwitch.Thumb /></HeroSwitch.Control></HeroSwitch.Content>
  </HeroSwitch>;
});
