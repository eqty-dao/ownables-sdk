import { Given, Then, When } from "@letsrunit/bdd";
import { expect, type Page } from "@playwright/test";

type AssetReadLog = Window & { widgetAssetReads: string[] };

function startButton(page: Page) {
  return page.frameLocator('main iframe[aria-label="Ownable widget"]')
    .getByRole("button", { name: "Start", exact: true });
}

Given("I record widget asset reads", async function () {
  await this.page.addInitScript(() => {
    const observed = window as AssetReadLog;
    observed.widgetAssetReads = [];
    window.addEventListener("message", (event) => {
      if (event.data?.type === "read_asset") observed.widgetAssetReads.push(event.data.path);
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
