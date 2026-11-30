import { chromium, expect } from '@playwright/test';

// Exercise real overlays with motion enabled and disabled, without UI fixtures.
const baseURL = process.env.LETSRUNIT_BASE_URL ?? 'http://127.0.0.1:4387';
const browser = await chromium.launch({ headless: true });
try {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion });
    await page.goto(baseURL);
    for (const kind of ['drawer', 'modal']) {
      if (kind === 'drawer') {
        await page.getByRole('button', { name: 'menu', exact: true }).click();
      } else {
        await page.getByRole('button', { name: /Issue an Ownable/ }).click();
        await page.getByRole('button', { name: 'Create Dossier', exact: true }).click();
      }
      await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'));
      await page.evaluate(kind => {
        window.exitSamples = [];
        const sample = () => {
          const root = document.querySelector(`.${kind}__backdrop`);
          if (root?.dataset.exiting === 'true') {
            const content = document.querySelector(kind === 'drawer' ? '.drawer__dialog' : '.modal__container');
            const style = getComputedStyle(content);
            const backdrop = getComputedStyle(root);
            window.exitSamples.push({
              duration: kind === 'drawer' ? style.transitionDuration : style.animationDuration,
              backdrop: kind === 'drawer' ? backdrop.transitionDuration : backdrop.animationDuration,
              inert: kind === 'drawer' ? content.inert : true,
              motionDisabled: kind === 'drawer'
                ? style.transitionProperty === 'none' && backdrop.transitionProperty === 'none'
                : style.animationName === 'none' && backdrop.animationName === 'none',
            });
          }
          if (root) requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      }, kind);
      await page.getByRole('button', { name: kind === 'drawer' ? 'Close settings' : 'Close', exact: true }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await page.waitForFunction(kind => !document.querySelector(`.${kind}__backdrop`), kind);
      const samples = await page.evaluate(() => window.exitSamples);
      if (reducedMotion === 'no-preference') {
        expect(samples.length).toBeGreaterThan(2);
        for (const sample of samples) {
          expect(sample.duration).toBe('0.3s');
          expect(sample.backdrop).toBe('0.3s');
          expect(sample.inert).toBe(true);
        }
      } else {
        for (const sample of samples) expect(sample.motionDisabled).toBe(true);
      }
      console.log(`${kind}, ${reducedMotion}: ${samples.length} exit frames verified.`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
