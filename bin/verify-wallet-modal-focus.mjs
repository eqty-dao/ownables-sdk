import { chromium, expect } from '@playwright/test';

const walletURL = process.env.WALLET_CONNECT_BASE_URL ?? 'http://127.0.0.1:4391';
const demoURL = process.env.LETSRUNIT_BASE_URL ?? 'http://127.0.0.1:4387';
const browser = await chromium.launch({ headless: true });

async function checkFocus(page, dialog) {
  for (const key of ['Tab', 'Tab', 'Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
}

try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(walletURL);
    const connect = page.getByRole('button', { name: 'Connect to wallet', exact: true });
    await expect(connect).toBeVisible();
    await connect.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Connect a Wallet', { exact: true })).toBeVisible();
    await expect(page.locator('.modal__backdrop')).toHaveCount(0);
    const walletDialog = page.getByRole('dialog');
    await expect(walletDialog).toHaveCount(1);
    await checkFocus(page, walletDialog);
    await walletDialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(connect).toBeVisible();
    expect(await page.getByRole('dialog').evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Tab');
    await expect(connect).toBeFocused();
    await page.close();

    const demo = await browser.newPage({ viewport: { width, height: 900 } });
    await demo.goto(demoURL);
    await demo.getByRole('button', { name: 'menu', exact: true }).click();
    await demo.getByTitle('Click to switch network').click();
    await expect(demo.getByText('Switch Networks', { exact: true })).toBeVisible();
    await expect(demo.locator('.drawer__backdrop')).toHaveCount(0);
    const networkDialog = demo.getByRole('dialog');
    await expect(networkDialog).toHaveCount(1);
    await checkFocus(demo, networkDialog);
    await networkDialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(demo.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
    expect(await demo.getByRole('dialog').evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await demo.getByRole('button', { name: 'Close settings', exact: true }).click();
    await expect(demo.locator('.drawer__backdrop')).toHaveCount(0);
    await demo.close();
    console.log(`Verified ${width}px: wallet/network keyboard focus and restoration of login/settings.`);
  }
} finally {
  await browser.close();
}
