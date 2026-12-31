const { chromium } = require('playwright');
const path = require('node:path'),
  { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const production = process.argv.includes('release');
async function main() {
  const { createFrameLimit } = await import('./clock.js');
  for (const hz of [30, 59.94, 60, 75, 90, 120, 144, 165, 240]) {
    const clock = createFrameLimit();
    let count = 0;
    for (let i = 0; i < hz * 10; i++) count += Number(clock.due(10000 + (i * 1000) / hz));
    assert.ok(Math.abs(count - Math.min(hz, 60) * 10) < 1.1, hz + ' Hz yielded ' + count + ' frames');
    assert.ok(clock.due(90000) && !clock.due(90001));
    clock.reset();
    assert.ok(clock.due(90002));
  }
  console.log('Frame limiter passed synthetic 30 to 240 Hz checks');
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || (production ? 'msedge' : 'chrome'),
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline: true });
    const errors = [];
    p.on('pageerror', (error) => errors.push(error.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 200));
    });
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('Remote: ' + r.url());
    });
    await p.goto(pathToFileURL(path.resolve(production ? '../outputs/Shuofeng.html' : 'test.html')).href);
    const until = (f) => p.waitForFunction(f, null, { timeout: 20000 });
    await until(
      () =>
        document.getElementById('sleep').hidden &&
        document.getElementById('prompt').textContent.includes('上马'),
    );
    assert.equal(await p.evaluate(() => typeof window.game), production ? 'undefined' : 'object');
    const measure = async (ms) =>
      p.evaluate(async (ms) => {
        const now = () => ({ at: performance.now(), ...game.stats() });
        const a = now();
        await new Promise((done) => setTimeout(done, ms));
        const b = now();
        return {
          fps: +(((b.frameNo - a.frameNo) * 1000) / (b.at - a.at)).toFixed(2),
          frames: b.frameNo - a.frameNo,
          passes: b.shadowPasses,
          calls: b.calls,
          scale: b.scale,
        };
      }, ms);
    const check = (name, sample) => {
      console.log(name, sample);
      assert.ok(sample.fps > 0 && sample.fps < 61);
      assert.equal(sample.passes, 1);
    };
    await until(() => /^\d+ FPS/.test(document.getElementById('fps').textContent));
    if (!production) check('Start courtyard', await measure(3000));
    else {
      await p.waitForTimeout(1740);
      await p.screenshot({ path: '../outputs/Shuofeng.jpg', quality: 94 });
    }
    const key = (k) => p.keyboard.press(k);
    await p.mouse.move(620, 418);
    if (!production) {
      const before = await p.evaluate(() => game.g.angle);
      await p.mouse.move(790, 440, { steps: 6 });
      const turn = await p.evaluate(() => game.g.angle);
      assert.ok(turn - before > 0.72);
      console.log('Free mouse without buttons', turn - before);
    }
    await key('r');
    await key('p');
    await until(() => document.getElementById('hud').classList.contains('portrait'));
    await key('p');
    await p.mouse.move(662, 440);
    if (!production) {
      await p.evaluate(() => (game.g.angle = -0.6));
      await until(() => document.getElementById('prompt').textContent.includes('随行'));
      await key('e');
      await until(() => game.g.army.followers === 1);
      await key('r');
    }
    await key('m');
    await p.locator('#menu').waitFor();
    if (!production) assert.equal((await measure(500)).frames, 0);
    const b = await p.locator('#atlas').boundingBox();
    await p.mouse.click(b.x + b.width * 0.23, b.y + b.height * 0.17);
    if (!production) assert.ok(await p.evaluate(() => !!game.g.waypoint));
    await p.locator('#close').click();
    await until(() => !document.getElementById('nav').hidden);
    await key('r');
    await key('e');
    await until(() => document.getElementById('call').textContent === '下马');
    assert.equal(await p.locator('#prompt').isVisible(), false);
    await key('f');
    await until(() => +document.getElementById('expedition').textContent >= 21);
    await p.keyboard.down('k');
    await until(() => document.getElementById('charge').textContent === '骑枪冲锋');
    if (!production) {
      await until(() => game.g.p.z < -30);
      assert.ok(await p.evaluate(() => game.g.army.allies.some((a) => a.pos.z < -12)));
    } else await p.waitForTimeout(3150);
    await p.keyboard.up('k');
    await p.keyboard.down('Space');
    await p.waitForTimeout(370);
    await p.keyboard.up('Space');
    await key('t');
    await key('1');
    await key('2');
    if (!production) {
      check('Field battle', await measure(2900));
      console.log(
        'Riders at gate',
        await p.evaluate(() => [game.g.p.z, game.g.army.followers, game.g.army.hits]),
      );
      await p.evaluate(() => {
        const { g } = game;
        g.reset();
        g.p.set(157, 0, -372);
      });
      await until(() => !document.getElementById('bossBar').hidden);
      assert.ok((await p.locator('#mission').textContent()).includes('漠北'));
    }
    await key('3');
    await until(() => +document.getElementById('expedition').textContent === 0);
    await key('r');
    await p.keyboard.down('k');
    await until(() => document.getElementById('charge').textContent === '格挡');
    await p.keyboard.up('k');
    await key('o');
    await p.locator('#quality').click();
    assert.match(await p.locator('#quality').textContent(), /流畅/);
    await p.locator('#resume').click();

    if (!production) await p.evaluate(() => { game.g.kills += 16; });
    // The court and calendar must remain usable in the real file without a debug console.
    await key('g');
    await p.locator('#court').waitFor();
    assert.match(await p.locator('#audienceHeading').textContent(), /汉武帝/);
    assert.match(await p.locator('#courtCost').textContent(), /消耗 16 声望/);
    const canDrill = await p.locator('#submitEdict').isEnabled();
    if (!production) assert(canDrill);
    if (canDrill) {
      await p.locator('#submitEdict').click();
      assert.match(await p.locator('#courtName').textContent(), /批复/);
      assert.match(await p.locator('#courtCost').textContent(), /已扣 16 声望/);
    } else assert.match(await p.locator('#courtCost').textContent(), /尚缺/);
    await key('h');
    await p.locator('[data-rate="0.5"]').click();
    assert.match(await p.locator('#journal').textContent(), /576 秒一年/);
    await p.locator('[data-rate="12"]').click();
    await p.locator('[data-action="advance"]').click();
    assert.match(await p.locator('#journal .today').textContent(), /前138年/);
    await p.locator('[data-rate="0"]').click();
    await p.locator('[data-action="pin"]').click();
    await until(
      () =>
        document.querySelector('#yearLabel').textContent.includes('138'),
    );
    if (canDrill) assert.match(await p.locator('#activeOrders').textContent(), /整训/);
    await until(() => document.querySelector('#destination').textContent.includes('陇西'));
    await key('h');
    for (let k = 0; k < 5; k++) await p.locator('[data-action="advance"]').click();
    assert.match(await p.locator('#journal .today').textContent(), /前121年/);
    if (production) {
      await p.screenshot({ path: '../outputs/Shuofeng-journal.jpg', quality: 95 });
      await key('m');
      await p.screenshot({ path: '../outputs/Shuofeng-map.jpg', quality: 95 });
    }
    await key('g');
    await p.locator('[data-petition="loan"]').click();
    assert.match(await p.locator('#officers').textContent(), /霍去病/);
    if (production) await p.screenshot({ path: '../outputs/Shuofeng-court.jpg', quality: 95 });
    else {
      await key('g');
      await p.evaluate(() => {
        const { g } = game;
        for (const a of g.enemies.filter((e) => e.health).slice(0, 33))
          g.army.damage(a, 9999, a.yaw, 0, false, 'player');
        g.time += 25;
      });
      await until(() => game.g.court.prestige >= 160);
      await key('g');
      await p.locator('#officers button').nth(2).click();
      await p.locator('#submitEdict').click();
      assert.equal(await p.evaluate(() => game.g.army.borrowedAlive), 8);
      await key('g');
      await until(() => document.getElementById('activeOrders').textContent.includes('援军'));
      await p.evaluate(() => (game.g.time += 25));
      await key('g');
      await p.locator('[data-petition="provisions"]').click();
      await p.locator('#submitEdict').click();
      assert.equal(await p.evaluate(() => game.g.army.allies.at(-1).maxHP), 200);
    }
    await key('h');
    for (let k = 0; k < 11; k++) await p.locator('[data-action="advance"]').click();
    assert.match(await p.locator('#journal .today').textContent(), /前87年/);
    await key('g');
    assert.doesNotMatch(await p.locator('#audienceHeading').textContent(), /汉武帝/);
    await key('g');
    await until(() => document.getElementById('ageMark').textContent.includes('70'));
    assert.deepEqual(errors, []);
    console.log('Offline browser checks passed', production ? 'release' : 'test');
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
