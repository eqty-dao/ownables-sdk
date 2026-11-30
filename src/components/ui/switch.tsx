import { forwardRef, type ComponentProps } from "react";
import { Switch as HeroSwitch } from "@heroui/react/switch";

type SwitchProps = Omit<ComponentProps<typeof HeroSwitch>, "onChange" | "children" | "size" | "inputRef"> & {
  checked?: boolean;
  disabled?: boolean;
  onChange?: (event: { target: { checked: boolean } }) => void;
  size?: "small" | "medium";
};

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(function Switch(
  { checked, disabled, onChange, size = "medium", ...rest }, ref
) {
  return <HeroSwitch inputRef={ref} isSelected={checked} isDisabled={disabled}
    onChange={(next) => { if (!disabled && !rest.isDisabled) onChange?.({ target: { checked: next } }); }} size={size === "small" ? "sm" : "md"} {...rest}>
    <HeroSwitch.Content><HeroSwitch.Control><HeroSwitch.Thumb /></HeroSwitch.Control></HeroSwitch.Content>
  </HeroSwitch>;
});
