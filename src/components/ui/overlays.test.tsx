import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { Dialog, DialogContent, DialogHeader } from "./dialog";
import { Drawer, DrawerHeader } from "./drawer";

afterEach(cleanup);

describe("Wallet overlay contracts", () => {
  it("keeps controlled dialogs, titles, close actions and focus return", async () => {
    const user = userEvent.setup();
    function Screen() {
      const [open, setOpen] = useState(false);
      return <><button onClick={() => setOpen(true)}>Open</button>
        <Dialog open={open} onClose={() => setOpen(false)} aria-label="Confirm action">
          <DialogHeader title="Confirm action" />
          <DialogContent>Original content</DialogContent>
        </Dialog></>;
    }
    render(<Screen />);
    const trigger = screen.getByRole("button", { name: "Open" });
    await user.click(trigger);
    expect(await screen.findByRole("dialog", { name: "Confirm action" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Confirm action" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it("keeps a busy dialog open when dismissal has no callback", async () => {
    const user = userEvent.setup();
    render(<Dialog open aria-label="Processing"><DialogContent>Working</DialogContent></Dialog>);
    await screen.findByRole("dialog", { name: "Processing" });
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog", { name: "Processing" })).toBeTruthy();
  });

  it("keeps drawer close callbacks and header text", async () => {
    function Screen() {
      const [open, setOpen] = useState(true);
      return <Drawer anchor="right" open={open} onClose={() => setOpen(false)} aria-label="Settings">
        <DrawerHeader title="Settings" closeAriaLabel="Close settings" />
      </Drawer>;
    }
    render(<Screen />);
    await screen.findByRole("dialog", { name: "Settings" });
    fireEvent.click(screen.getByRole("button", { name: "Close settings" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
