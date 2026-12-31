const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 }, offline: true });
    const errors = [];
    p.setDefaultTimeout(6500);
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.stack);
    });
    await p.goto(pathToFileURL(path.resolve('test.html')).href);
    await p.waitForFunction(() => window.game && document.querySelector('#sleep').hidden);
    const key = (k) => p.keyboard.press(k);
    const shot = async (name) =>
      p.locator('.panel').screenshot({ path: '../outputs/' + name + '.jpg', quality: 94 });
    await p.evaluate(()=>game.g.p.set(5,0,9));
    await key('r');
    assert.equal(await p.evaluate(()=>game.g.p.x),5);
    await key('m');
    assert.equal(await p.locator('#officerPins button:visible').count(), 3);
    assert.deepEqual(await p.evaluate(() => [...game.g.realm.hired].map(([name,u]) =>
      [name, u.base, Boolean(u.officer && u.health && !u.following && !u.march)])),
      [['程不识',13,true],['李蔡',12,true],['韩安国',9,true]]);
    await shot('opening-generals');
    for (const id of ['keys', 'controls', 'cameraPrefs', 'mapDispatch'])
      assert(!(await p.locator('#' + id).isVisible()), id);
    assert.equal(await p.locator('#reset').count(),0);
    for (const id of ['quality','resume']) assert(await p.locator('#'+id).isVisible());
    await p.locator('[data-page="controls"]').click();
    assert.equal(await p.locator('#keys .row').count(), 21);
    assert(!(await p.locator('#atlas').isVisible()));
    await shot('controls');
    await key('o');
    assert(!(await p.locator('#menu').isVisible()));
    await p.evaluate(() => {
      const { g } = game;
      g.history.setRate(0);
      g.history.step(0);
      while (g.history.bc > 119) g.history.advanceToEvent();
      g.time += 0.3;
      g.realm.step();
      for (let i = 0; i < 220; i++) {
        g.time += 0.05;
        g.army.step(0.05);
        g.realm.step();
      }
      g.realm.coins = 1500;
      const desk = g.realm.npcs.find((v) => v.site.id === 'capital' && v.kind === 'recruiter');
      g.p.set(desk.x, 0, desk.z + 1.5);
      g.realm.npc = desk;
      const err = g.realm.hire('李广');
      if (err) throw Error(err);
      g.realm.hired.get('李广').pos.set(-186, 0, 290);
    });
    await key('m');
    assert.equal(await p.locator('#northern button:visible').count(), 2);
    assert.equal(await p.locator('#officerPins button:visible').count(), 4);
    await p.mouse.move(0, 0);
    await shot('commanders');
    await p.locator('#northern button').first().click();
    assert(await p.evaluate(() => game.g.waypoint?.column));
    await p.locator('#mapCommand').click();
    assert(await p.locator('#mapOfficer').isVisible());
    await p.locator('#mapCommand').click();
    await p.locator('#hereMap').click();
    assert.equal(await p.locator('#scaleReadout').innerText(), '3.0×');
    await p.locator('#mapMore').click();
    await p.locator('#mapMore').click();
    assert.equal(await p.locator('#northern button:visible').count(), 0);
    await p.locator('#allChina').click();
    for (const [width, height] of [
      [1366, 768],
      [1024, 720],
      [800, 900],
      [375, 812],
    ]) {
      await p.setViewportSize({ width, height });
      const dims = await p
        .locator('.panel')
        .evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
      console.log(width, height, dims);
      if (width === 375) await shot('commanders-phone');
      assert(dims[0] <= 1 && dims[1] <= 1);
    }
    await key('m');
    await p.setViewportSize({ width: 1440, height: 960 });
    await p.locator('#fps').click();
    assert(await p.locator('#controls').isVisible());
    await key('o');
    await p.locator('#minibtn').click();
    assert(await p.locator('#atlas').isVisible());
    assert(!(await p.locator('#controls').isVisible()));
    assert.deepEqual(errors, []);
    console.log('OK map only, independent controls, Han commanders and responsive maps');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
