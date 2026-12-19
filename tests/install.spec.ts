import { devices, expect, test } from '@playwright/test';

test('mobile install uses the cat icon and consumes the native prompt once', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator,'userAgent',{value:'Android Mobile'});
  });
  await page.goto('./');
  const offer = page.getByRole('complementary',{name:'Install catz'});
  await expect(offer).toBeVisible();
  expect(await offer.evaluate(node => node.querySelector('img')?.naturalWidth)).toBe(192);
  let calls = 0;
  await page.exposeFunction('recordPrompt', () => { calls++; });
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt',{cancelable:true});
    Object.assign(event,{prompt:async () => {
      await Reflect.get(window,'recordPrompt')();
      return {outcome:'accepted'};
    }});
    dispatchEvent(event);
  });
  await page.getByRole('button',{name:'Install catz'}).tap();
  await expect(offer).toBeHidden();
  expect(calls).toBe(1);
});

test.describe('iPhone', () => {
  test.use({userAgent:devices['iPhone 13'].userAgent});

  test('explains manual installation and can be dismissed', async ({page}) => {
    await page.goto('./');
    await page.getByRole('button',{name:'Install catz'}).tap();
    await expect(page.getByText(/Share .* Add to Home Screen/)).toBeVisible();
    await page.getByRole('button',{name:'Dismiss install offer'}).tap();
    await expect(page.locator('#install')).toBeHidden();
  });

  test('does not prompt inside the installed app', async ({page}) => {
    await page.addInitScript(() => Object.defineProperty(navigator,'standalone',{value:true}));
    await page.goto('./');
    await expect(page.locator('#install')).toBeHidden();
  });
});
