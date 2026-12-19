import { expect, test } from '@playwright/test';

test('all eleven games work offline and rotate only after ten actions', async ({ page, context }) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('./');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.goto('about:blank');
  await page.goto('./');
  const offlineFiles = ['app.webmanifest','assets/icon180.png','assets/icon192.png',
    'assets/icon512.png','assets/meow.mp3','assets/woof.mp3','assets/dog.webp'];
  for (const file of offlineFiles) {
    const response = await page.evaluate(async url => {
      const result = await fetch(url);
      return result.ok && (await result.blob()).size > 0;
    },file);
    expect(response,file).toBe(true);
  }
  const dismiss = page.getByRole('button',{name:'Dismiss install offer'});
  if (await dismiss.isVisible()) await dismiss.tap();

  const meter = page.getByRole('progressbar');
  const main = page.getByRole('main');
  const played = new Set<string>();
  const scenes = new Set<string | null>();
  for (let round = 0; round < 11; round++) {
    await expect(meter).toHaveAttribute('aria-valuenow', '0');
    const name = await main.getAttribute('aria-label');
    if (!name) throw new Error('Missing game name');
    expect(played.has(name), name).toBe(false);
    played.add(name);
    scenes.add(await page.locator('#sky').getAttribute('data-scene'));
    await main.evaluate(root => Promise.all([...root.querySelectorAll('img')].map(img => img.decode())));
    if (name === 'Cat Magnet') {
      const photos = await main.evaluate(root => [...root.querySelectorAll('img')].map(img => img.src));
      expect(new Set(photos).size).toBe(8);
    }
    const buttons = main.getByRole('button');
    const count = await buttons.count();
    for (let i = 0; i < 10; i++) {
      const toy = buttons.nth(i % count);
      // Use keyboard activation for continuously moving targets.
      if (name === 'Kitty Rain' || name === 'Kitty Pop') await toy.press('Enter');
      else await toy.tap({force:true});
      await expect(meter).toHaveAttribute('aria-valuenow', String((i+1)*10));
    }
    await expect(main).not.toHaveAttribute('aria-label', name);
  }
  expect(scenes.size).toBeGreaterThan(1);
  expect(errors).toEqual([]);
});

test('tilting strikes once until the phone returns to neutral', async ({ page, context }) => {
  await context.grantPermissions(['accelerometer','gyroscope']);
  await page.goto('./');
  const button = page.getByRole('button', {name:'Tilt controls'});
  await button.tap();
  await expect(button).toHaveAttribute('aria-pressed','true');
  const tilt = (gamma: number) => page.evaluate(value => {
    dispatchEvent(new DeviceOrientationEvent('deviceorientation', {beta:0, gamma:value}));
  },gamma);
  await page.waitForFunction(() => performance.now() > 350);
  await tilt(0);
  await tilt(24);
  await page.waitForTimeout(350);
  await tilt(24);
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','10');
  await tilt(0);
  await tilt(-24);
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','20');
});

test('a slightly missed touch counts once without activating distant cats', async ({ page }) => {
  await page.goto('./');
  const drum = page.getByRole('button',{name:'Bass drum cat'});
  const {x, y, height} = await drum.evaluate(node => node.getBoundingClientRect().toJSON());
  const meter = page.getByRole('progressbar');
  await page.touchscreen.tap(x-25,y+height/2);
  await expect(meter).toHaveAttribute('aria-valuenow','10');
  await page.touchscreen.tap(2,y+height/2);
  await expect(meter).toHaveAttribute('aria-valuenow','10');
});

test('holding and sliding off a box opens it immediately and scores only once', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium','Uses Chromium input events for a held finger');
  await page.addInitScript(() => { Math.random = () => .35; });
  await page.goto('./');
  const drum = page.getByRole('button',{name:'Bass drum cat'});
  for (let i=0; i<10; i++) await drum.tap();
  const box = page.getByRole('button',{name:'Open box 1'});
  await expect(box).toBeVisible();
  const {x,y} = await box.evaluate(node => {
    const r = node.getBoundingClientRect();
    return {x:r.left+r.width/2,y:r.top+r.height*.75};
  });
  const input = await page.context().newCDPSession(page);
  const meter = page.getByRole('progressbar');
  await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await expect(meter).toHaveAttribute('aria-valuenow','10');
  await page.waitForTimeout(900);
  await input.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+140,y}]});
  await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect(meter).toHaveAttribute('aria-valuenow','10');
});

test('a completed touch unlocks playback without a second drum hit', async ({ page }) => {
  await page.addInitScript(() => {
    const session = {type:'auto'};
    Object.defineProperty(navigator,'audioSession',{value:session});
    let released = false;
    window.addEventListener('touchend', () => { released = true; }, true);
    window.AudioContext = class extends AudioContext {
      get state(): AudioContextState { return 'suspended'; }
      async resume() {
        if (released) document.documentElement.dataset.resumed = session.type;
      }
    };
  });

  await page.goto('./');
  await page.getByRole('button',{name:'Bass drum cat'}).tap();
  await expect(page.locator('html')).toHaveAttribute('data-resumed','playback');
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','10');
});

test.describe('full-screen gestures', () => {
  test('magnet recovers from a swallowed release and scatters on interruption', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => .45; });
    await page.goto('./');
    const drum = page.getByRole('button',{name:'Bass drum cat'});
    for (let i=0;i<10;i++) await drum.tap();
    const pad = page.locator('.magnet');
    await expect(pad).toBeVisible();
    const spread = () => pad.locator('img').evaluateAll(images => {
      const xs = images.map(image => image.getBoundingClientRect().x);
      return Math.max(...xs)-Math.min(...xs);
    });
    await page.evaluate(() => {
      for (const name of ['pointerup','lostpointercapture','touchend']) {
        window.addEventListener(name,event => event.stopImmediatePropagation(),{capture:true,once:true});
      }
    });
    await pad.tap();
    await expect.poll(spread).toBeLessThan(140);
    await pad.tap();
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','10');
    await expect.poll(spread).toBeGreaterThan(200);
    await page.mouse.move(180,400);
    await page.mouse.down();
    await expect.poll(spread).toBeLessThan(140);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect.poll(spread).toBeGreaterThan(200);
    await page.mouse.up();
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','10');
  });

  test('holding the washer spins until release, then flings the cats', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => .75; });
    await page.goto('./');
    const drum = page.getByRole('button',{name:'Bass drum cat'});
    for (let i=0;i<10;i++) await drum.tap();
    const wheel = page.locator('.washer .wheel');
    await expect(wheel).toBeVisible();
    await page.mouse.move(180,400);
    await page.mouse.down();
    await expect(wheel).not.toHaveCSS('rotate','none');
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','0');
    await page.mouse.up();
    await expect(wheel.locator('.rider').first()).not.toHaveCSS('translate','none');
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','10');
  });

  test('a flush pulls the cats into the drain and brings them back', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => .85; });
    await page.goto('./');
    const drum = page.getByRole('button',{name:'Bass drum cat'});
    for (let i=0;i<10;i++) await drum.tap();
    const wheel = page.locator('.flush .wheel');
    await expect(wheel).toBeVisible();
    const width = () => wheel.evaluate(node => node.getBoundingClientRect().width);
    const initial = await width();
    await page.touchscreen.tap(30,120);
    await expect.poll(width,{intervals:[40]}).toBeLessThan(initial*.4);
    await expect.poll(width).toBeCloseTo(initial,0);
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','10');
  });
});

test('rainbow cats accept a dragged fish, a fish tap and a direct cat tap', async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => .99; });
  await page.goto('./');
  const drum = page.getByRole('button',{name:'Bass drum cat'});
  for (let i=0;i<10;i++) await drum.tap();
  const fish = page.getByRole('button',{name:'Feed the giant fish to a cat'});
  const cats = page.locator('.rainbow-cat');
  const meter = page.getByRole('progressbar');
  await expect(fish).toBeVisible();
  await fish.dragTo(cats.nth(2));
  await expect(cats.nth(2).locator('.sing')).toBeAttached();
  await expect(meter).toHaveAttribute('aria-valuenow','10');
  await expect(fish.locator('svg')).toHaveCSS('translate','none');
  await fish.tap();
  await expect(cats.first().locator('.sing')).toBeAttached();
  await expect(meter).toHaveAttribute('aria-valuenow','20');
  await cats.nth(1).tap();
  await expect(meter).toHaveAttribute('aria-valuenow','30');
});

test('the dog is audible while the other sounds are muted', async ({ page }) => {
  await page.addInitScript(() => {
    // Select the dog on the seventh tap. Measure the mixed output, not just a play call.
    Math.random = () => .99;
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        const analyser = this.createAnalyser();
        analyser.connect(this.destination);
        Object.defineProperty(this,'destination',{get:() => analyser});
        const data = new Float32Array(analyser.fftSize);
        Object.defineProperty(window,'peak',{get:() => {
          analyser.getFloatTimeDomainData(data);
          return Math.max(...data);
        }});
      }
    };
  });
  await page.goto('./');
  const drum = page.getByRole('button',{name:'Bass drum cat'});
  for (let i = 0; i < 7; i++) await drum.tap();
  await expect(page.locator('img[src="assets/dog.webp"]')).toBeAttached();
  await page.waitForTimeout(300);
  await page.waitForFunction(() => Reflect.get(window,'peak') > .06, undefined, {timeout:600});
});
