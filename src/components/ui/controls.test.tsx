import { createRef, useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "./button";
import { IconButton } from "./icon-button";
import { TextField } from "./text-field";
import { Switch } from "./switch";

afterEach(cleanup);

describe("Wallet control contracts", () => {
  it("keeps button refs, disabled state, explicit submit and default non-submit behavior", () => {
    const ref = createRef<HTMLButtonElement>();
    const submit = vi.fn((event) => event.preventDefault());
    const click = vi.fn();
    const { rerender } = render(<form onSubmit={submit}>
      <Button ref={ref} onClick={click}>Action</Button>
      <Button type="submit">Save</Button>
    </form>);
    expect(ref.current).toBe(screen.getByRole("button", { name: "Action" }));
    fireEvent.click(ref.current!);
    expect(click).toHaveBeenCalledTimes(1);
    expect(submit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(submit).toHaveBeenCalledTimes(1);
    rerender(<Button disabled onClick={click}>Action</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Action" }));
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("preserves icon-button event targets and propagation used by selection and menus", () => {
    const parentClick = vi.fn();
    const target = vi.fn();
    render(<div onClick={parentClick}><IconButton aria-label="Import" onClick={(event) => {
      event.stopPropagation();
      target(event.currentTarget);
    }}>+</IconButton></div>);
    const button = screen.getByRole("button", { name: "Import" });
    fireEvent.click(button);
    expect(target).toHaveBeenCalledWith(button);
    expect(parentClick).not.toHaveBeenCalled();
  });

  it("keeps labeled input values, refs, multiline rows and helper text", () => {
    const ref = createRef<HTMLInputElement>();
    const change = vi.fn();
    const { rerender } = render(<TextField ref={ref} label="Recipient" defaultValue="0x123" onChange={change} />);
    const input = screen.getByRole("textbox", { name: "Recipient" });
    expect(ref.current).toBe(input);
    fireEvent.change(input, { target: { value: "0x456" } });
    expect(change).toHaveBeenCalledTimes(1);
    expect((input as HTMLInputElement).value).toBe("0x456");
    rerender(<TextField label="Description" multiline rows={5} helperText="Required" error />);
    expect(screen.getByRole("textbox", { name: /Description/ }).tagName).toBe("TEXTAREA");
    expect(screen.getByRole("textbox", { name: /Description/ }).getAttribute("rows")).toBe("5");
    expect(screen.getByText("Required")).toBeTruthy();
  });

  it("keeps controlled switch changes and prevents toggling while disabled", () => {
    const change = vi.fn();
    function Settings({ disabled = false }: { disabled?: boolean }) {
      const [checked, setChecked] = useState(false);
      return <Switch aria-label="Anchor events" disabled={disabled} checked={checked} onChange={(event) => {
        change(event.target.checked);
        setChecked(event.target.checked);
      }} />;
    }
    const { rerender } = render(<Settings />);
    fireEvent.click(screen.getByRole("switch", { name: "Anchor events" }));
    expect(change).toHaveBeenLastCalledWith(true);
    rerender(<Settings disabled />);
    fireEvent.click(screen.getByRole("switch", { name: "Anchor events" }));
    expect(change).toHaveBeenCalledTimes(1);
  });
});
