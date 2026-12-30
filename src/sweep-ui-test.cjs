// Exercise actual left and right mouse events in an offline profile. Only advance
// simulation explicitly for the two pose checks, using the normal draw path.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
async function main() {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const settings = { offline: true, viewport: { width: 1366, height: 768 } };
    let p = await b.newPage(settings);
    const errors = [];
    p.on('pageerror', (e) => { console.log(e.stack); errors.push(e.message); });
    const load = async (file) => {
      await p.goto(pathToFileURL(resolve(file)).href);
      await p.waitForFunction(() => document.getElementById('sleep').hidden);
      await p.mouse.move(690, 400);
    };
    const snap = (name) => p.screenshot({ path: '../outputs/Shuofeng-sweep-' + name + '.jpg', quality: 94 });
    const down = () => p.mouse.down({ button: 'left' });
    const up = () => p.mouse.up({ button: 'left' });
    const rightButton = {button:'right'};
    let meter = p.locator('#sweepMeter');
    await load('test.html');
    await down();
    await meter.waitFor();
    await p.keyboard.press('m');
    await up();
    await p.keyboard.press('m');
    assert(await p.evaluate(() => !game.g.windup && !game.g.attack));
    await down();
    await meter.waitFor();
    await p.evaluate(() => window.dispatchEvent(new Event('blur')));
    await up();
    assert(await p.evaluate(() => !game.g.windup && !game.g.attack));
    await down();
    await meter.waitFor();
    await p.mouse.down(rightButton);
    await p.waitForFunction(() => game.g.guard && !game.g.windup);
    await p.mouse.up(rightButton);
    await p.waitForFunction(() => !game.g.guard);
    await up();
    assert(await p.evaluate(() => !game.g.windup && !game.g.attack));
    await p.mouse.click(700, 380);
    await p.waitForFunction(() => game.g.attack && !game.g.attack.kind);
    await p.waitForFunction(() => !game.g.attack);
    console.log('OK cancellation on blur, menu or guard, and normal thrust on left tap');
    await p.evaluate(() => {
      const { g } = game;
      g.history.setRate(0);
      g.army.step = () => {};
      window.sim = g.move;
      g.move = () => {};
      window.framesOf = (n) => {
        for (let i = 0; i < n; i++) {
          sim(1 / 60, game.keys());
          game.advance(1 / 60);
        }
      };
    });
    const advance = (frames) => p.evaluate((n) => framesOf(n), frames);
    for (const ride of [false, true]) {
      const id = ride ? 'mounted' : 'foot';
      await p.evaluate((mounted) => {
        const { g } = game;
        g.ride = mounted;
        g.angle = 0;
        g.pitch = mounted ? 0.48 : 0.44;
        g.facing = Math.PI;
        g.p.set(0, 0, -35);
        if (mounted) {
          g.horse.root.position.copy(g.p);
          g.horse.root.rotation.y = g.facing;
        }
        window.opponents = g.enemies.filter((u) => u.kind === 'bow' && !u.patrol).slice(0, 3);
        opponents.forEach((u, i) => {
          u.pos.set(1.96 * (1-i), 0, -35 - (i===1 ? 2.72 : 1.83));
          u.yaw = (i-1)*0.75;
          u.health = u.maxHP;
          u.guards = 0;
          u.mode = 'idle';
          u.since = g.time;
        });
        framesOf(33);
      }, ride);
      if (!ride) {
        await p.mouse.down(rightButton);
        await advance(20);
        assert(await p.evaluate(()=>game.g.guard && !game.g.attack && !game.g.windup && !game.g.charging));
        await p.mouse.up(rightButton);
        await advance(1);
      }
      await down();
      await advance(32);
      const pct = parseInt(await p.locator('#sweepPercent').innerText(), 10);
      assert(pct >= 43 && pct <= 46);
      await advance(42);
      assert.equal(await p.locator('#sweepLabel').innerText(), '满力');
      assert(await p.evaluate(() => !game.g.guard && !game.g.charging && !game.g.attack));
      await snap(id+'-draw');
      await up();
      assert(await p.evaluate(() => game.g.attack?.power === 1));
      await advance(17);
      await snap(id+'-right');
      const tip = () => p.evaluate(() => {
        const m = game.g.hero.staff.matrixWorld.elements;
        return [m[12] + 2.25 * m[4], m[13] + 2.25 * m[5]];
      });
      const right = await tip();
      await advance(6);
      const left = await tip();
      assert(right[0] > 0.8 && left[0] < -0.8, 'blade crosses the player');
      assert(Math.abs(left[1] - right[1]) < 0.7, 'horizontal motion');
      assert(await p.evaluate(() => game.scene.getObjectByName('sweepTrail').visible));
      await advance(2);
      await snap(id);
      await advance(31);
      assert.deepEqual(await p.evaluate(() => opponents.map((u) => u.guards)), [1, 1, 1]);
      assert(await p.evaluate(() => !game.g.attack && !game.scene.getObjectByName('sweepTrail').visible));
      console.log('OK', id, 'right-to-left motion, three contacts, no repeated damage', right, left);
    }
    await p.close();
    p = await b.newPage(settings);
    p.on('pageerror', (e) => { console.log(e.stack); errors.push(e.message); });
    meter = p.locator('#sweepMeter');
    await load('../outputs/Shuofeng.html');
    await down();
    await meter.waitFor();
    await p.waitForFunction(() => document.getElementById('sweepPercent').textContent === '100%');
    await up();
    await meter.waitFor({ state:'hidden' });
    await p.mouse.down(rightButton);
    await p.waitForFunction(() => document.getElementById('charge').textContent === '格挡');
    await p.mouse.up(rightButton);
    await p.waitForFunction(() => document.getElementById('charge').textContent !== '格挡');
    await p.keyboard.press('e');
    await p.waitForFunction(() => document.getElementById('call').textContent === '下马');
    await down();
    await meter.waitFor();
    await up();
    await meter.waitFor({ state:'hidden' });
    await p.mouse.down(rightButton);
    await p.waitForFunction(() => document.getElementById('charge').textContent === '骑枪冲锋');
    await p.mouse.up(rightButton);
    await p.waitForFunction(() => document.getElementById('charge').textContent !== '骑枪冲锋');
    assert.deepEqual(errors, []);
    console.log('OK release build, hold and release, guard, mount and lance charge');
  } finally {
    await b.close();
  }
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
