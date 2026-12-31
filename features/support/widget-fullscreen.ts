import { Then, When } from "@letsrunit/bdd";
import { expect } from "@playwright/test";

When("I add a fullscreen control to the widget", async function () {
  const iframe = this.page.locator('main iframe[aria-label="Ownable widget"]');
  const ownableId = await iframe.getAttribute("id");
  const widget = iframe.contentFrame();
  await expect(widget.getByRole("button", { name: "Drink" })).toBeVisible();
  await widget.locator("body").evaluate((body: HTMLElement, id: string) => {
    const button = document.createElement("button");
    button.textContent = "Request fullscreen";
    button.style.cssText = "position: absolute; left: 0; top: 0; z-index: 1";
    button.addEventListener("click", () => {
      window.parent.postMessage({ type: "fullscreen_request", ownable_id: id }, "*");
    });
    const status = document.createElement("output");
    status.hidden = true;
    window.addEventListener("message", (event) => {
      if (event.source !== window.parent || event.data?.type !== "fullscreen_state" ||
          event.data.ownable_id !== id) return;
      status.textContent = event.data.error ?? String(event.data.fullscreen);
    });
    body.append(button, status);
  }, ownableId);
});

Then(/^the widget is (fullscreen|inline) and has received its fullscreen state$/, async function (mode: string) {
  const active = mode === "fullscreen";
  const iframe = this.page.locator('main iframe[aria-label="Ownable widget"]');
  await expect(iframe.contentFrame().locator("output")).toHaveText(String(active));
  await expect.poll(() => iframe.evaluate((element: HTMLIFrameElement) =>
    document.fullscreenElement?.contains(element) ?? false
  )).toBe(active);
});
