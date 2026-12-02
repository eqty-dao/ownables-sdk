import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import PromptDialog from "./PromptDialog";

const recipient = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const baseProps = {
  open: true,
  title: "Transfer Ownable",
  actionType: "transfer" as const,
  TextFieldProps: { label: "Recipient address" },
  onClose: vi.fn(),
  onSubmit: vi.fn(),
};

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Ownable transfer confirmation", () => {
  it("requires consent before submitting the recipient", async () => {
    const user = userEvent.setup();
    render(<PromptDialog {...baseProps} />);
    const transfer = screen.getByRole("button", { name: "Transfer" });
    await user.type(screen.getByRole("textbox", { name: "Recipient address" }), recipient);
    expect((transfer as HTMLButtonElement).disabled).toBe(true);
    await user.click(transfer);
    expect(baseProps.onSubmit).not.toHaveBeenCalled();
    await user.click(screen.getByText(/^I understand that/));
    await user.click(transfer);
    expect(baseProps.onSubmit).toHaveBeenCalledWith(recipient, undefined);
    expect(baseProps.onClose).toHaveBeenCalledOnce();
  });

  it("keeps validation errors visible and does not transfer an invalid address", async () => {
    const user = userEvent.setup();
    render(<PromptDialog {...baseProps} validate={() => "Invalid Ethereum address"} />);
    const input = screen.getByRole("textbox", { name: "Recipient address" });
    await user.type(input, "invalid");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Transfer" }));
    expect(await screen.findByText("Invalid Ethereum address")).toBeTruthy();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(baseProps.onSubmit).not.toHaveBeenCalled();
  });

  it("pastes the address and requires renewed consent after an address change", async () => {
    const user = userEvent.setup();
    render(<PromptDialog {...baseProps} />);
    await user.click(screen.getByRole("checkbox"));
    await navigator.clipboard.writeText(recipient);
    await user.click(screen.getByRole("button", { name: "Paste recipient address" }));
    await waitFor(() => {
      expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe(recipient);
      expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(false);
    });
    await user.click(screen.getByRole("checkbox"));
    await user.type(screen.getByRole("textbox"), "1");
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(false);
  });

  it("clears the address and consent after cancelling and reopening", async () => {
    const user = userEvent.setup();
    const view = render(<PromptDialog {...baseProps} />);
    await user.type(screen.getByRole("textbox"), recipient);
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    view.rerender(<PromptDialog {...baseProps} open={false} />);
    view.rerender(<PromptDialog {...baseProps} />);
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("");
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(false);
    expect(baseProps.onSubmit).not.toHaveBeenCalled();
  });
});
