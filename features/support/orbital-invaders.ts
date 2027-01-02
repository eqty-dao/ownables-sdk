import { Given, Then, When } from "@letsrunit/bdd";
import { expect, type Page } from "@playwright/test";

type AssetReadLog = Window & { widgetAssetReads: string[]; consumedAssetReads: string[] };

function startButton(page: Page) {
  return page.frameLocator('main iframe[aria-label="Ownable widget"]')
    .getByRole("button", { name: "Start", exact: true });
}

Given("I record widget asset reads", async function () {
  await this.page.addInitScript(() => {
    const observed = window as AssetReadLog;
    observed.widgetAssetReads = [];
    observed.consumedAssetReads = [];
    window.addEventListener("message", (event) => {
      if (event.data?.type === "read_asset") observed.widgetAssetReads.push(event.data.path);
      if (event.data?.type === "read_consumed_file") observed.consumedAssetReads.push(event.data.path);
    });
  });
});

When("I issue Orbital Invaders", async function () {
  await this.page.getByRole("button", { name: /Issue an Ownable/ }).first().click();
  await this.page.getByRole("button", { name: "Orbital Invaders Defend orbit in a three-wave arcade shooter" }).click();
});

Then("the Orbital Invaders start button is ready", async function () {
  await expect(startButton(this.page)).toBeEnabled({ timeout: 15_000 });
});

When("I start Orbital Invaders", async function () {
  await startButton(this.page).click();
});

When("I exit the Orbital Invaders fullscreen view", async function () {
  await this.page.getByRole("button", { name: "Exit fullscreen" }).click();
});

When("I switch to a portrait viewport", async function () {
  await this.page.setViewportSize({ width: 390, height: 844 });
});

Then("Orbital Invaders asks me to rotate", async function () {
  const widget = this.page.frameLocator('main iframe[aria-label="Ownable widget"]');
  await expect(widget.getByRole("heading", { name: "Rotate to play" })).toBeVisible();
  await expect(widget.locator("#flight")).toBeHidden();
});

Then("the game assets have not been requested", async function () {
  const paths = await this.page.evaluate(() => (window as AssetReadLog).widgetAssetReads);
  expect(paths).toEqual([]);
});

Then("the fullscreen game scores without firing input", async function () {
  const iframe = this.page.locator('main iframe[aria-label="Ownable widget"]');
  await expect(this.page.getByRole("button", { name: "Exit fullscreen" })).toBeVisible();
  await expect(iframe.contentFrame().locator("#score")).not.toHaveText("000000", { timeout: 9000 });
  const paths = await this.page.evaluate(() => (window as AssetReadLog).widgetAssetReads);
  expect(paths.sort()).toEqual(["orbit.webp", "widget.wasm"]);
});

function shipWidget(page: Page) {
  return page.frameLocator('main iframe[aria-label="Ownable widget"]');
}

Then("Orbital Invaders offers only the base ship", async function () {
  const widget = shipWidget(this.page);
  const changeShip = widget.getByRole("button", { name: "Base ship Change ship" });
  await expect(changeShip).toBeVisible();
  expect((await startButton(this.page).boundingBox())!.width).toBe((await changeShip.boundingBox())!.width);
  await expect.poll(() => changeShip.locator("img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await changeShip.click();
  await expect(widget.getByRole("heading", { name: "Choose a ship" })).toBeVisible();
  await expect(startButton(this.page)).toBeHidden();
  await expect(widget.locator(".ship-choice")).toHaveText(["Base ship"]);
  await widget.getByRole("button", { name: "Back" }).click();
  await expect(changeShip).toBeFocused();
});

Then("Solar Lance shows a centered ship in a square widget", async function () {
  const iframe = this.page.locator('main iframe[aria-label="Ownable widget"]');
  const widget = iframe.contentFrame();
  const ship = widget.getByRole("img", { name: "Solar Lance" });
  await expect(ship).toBeVisible();
  await expect(widget.locator("body")).toHaveText("");
  const frame = (await iframe.boundingBox())!;
  const image = (await ship.boundingBox())!;
  expect(Math.abs(frame.width - frame.height)).toBeLessThan(1);
  expect(Math.abs(image.x + image.width / 2 - (frame.x + frame.width / 2))).toBeLessThan(1);
  expect(Math.abs(image.y + image.height / 2 - (frame.y + frame.height / 2))).toBeLessThan(1);
});

Then("Orbital Invaders offers the base ship and Solar Lance", async function () {
  const widget = shipWidget(this.page);
  await widget.getByRole("button", { name: "Base ship Change ship" }).click();
  await expect(widget.locator(".ship-choice")).toHaveText(["Base ship", "Solar Lance"]);
  await expect(widget.getByRole("button", { name: "Base ship", exact: true })).toHaveAttribute("aria-pressed", "true");
  for (const image of await widget.locator(".ship-choice img").all()) {
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
  expect(await widget.locator("#ship-list").evaluate((list: HTMLElement) => {
    const cards = Array.from({ length: 32 }, () => list.firstElementChild!.cloneNode(true));
    list.append(...cards);
    list.scrollTop = list.scrollHeight;
    const scrolled = list.scrollTop > 0;
    for (const card of cards) list.removeChild(card);
    return scrolled;
  })).toBe(true);
});

When("I select Solar Lance and start Orbital Invaders", async function () {
  const iframe = this.page.frameLocator('main iframe[aria-label="Ownable widget"]');
  await iframe.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext("2d")!;
    const original = context.drawImage;
    context.drawImage = function (image, ...args: number[]) {
      if (image instanceof HTMLImageElement && image.src.startsWith("blob:")) {
        canvas.dataset.pluginSpriteDrawn = "true";
      }
      Reflect.apply(original, this, [image, ...args]);
    };
  });
  await iframe.getByRole("button", { name: "Solar Lance", exact: true }).click();
  await expect(iframe.getByRole("button", { name: "Solar Lance Change ship" })).toBeFocused();
  await expect(iframe.getByRole("heading", { name: "Choose a ship" })).toBeHidden();
  await startButton(this.page).click();
});

Then("Orbital Invaders draws the selected ship plugin", async function () {
  const iframe = this.page.frameLocator('main iframe[aria-label="Ownable widget"]');
  await expect(iframe.locator("canvas")).toHaveAttribute("data-plugin-sprite-drawn", "true");
  const files = await this.page.evaluate(() => (window as AssetReadLog).consumedAssetReads);
  expect(files).toEqual(["ship.json", "ship.svg"]);
});
