// Play through an audience and the round trip using the real terrain and the auto save.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
async function main() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const p = await browser.newPage({ offline: true, viewport: { width: 1440, height: 900 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const ready = () => p.waitForFunction(() => window.game && document.querySelector('#sleep').hidden);
    const key = (k) => p.keyboard.press(k);
    const shot = (name) => p.screenshot({ path: '../outputs/Shuofeng-' + name + '.jpg', quality: 95 });
    const emperor = () =>
      p.evaluate(() => {
        const { g } = game;
        const n = g.emperorAtCourt();
        if (!n) return null;
        g.p.set(n.x + 2.45, 0, n.z);
        g.angle = -Math.PI / 2;
        g.facing = -Math.PI / 2;
        g.pitch = 0.08;
        game.advance(0.03);
        return g.findTarget()?.kind;
      });
    p.setDefaultTimeout(15000);
    await p.goto(pathToFileURL(resolve('test.html')).href);
    await ready();
    assert.equal(await emperor(), 'emperor');
    assert.equal(
      await p.evaluate(() => {
        const { g } = game;
        g.angle = 0;
        const kind = g.findTarget()?.kind;
        g.angle = -Math.PI / 2;
        return kind;
      }),
      'fire',
    );
    await p.waitForFunction(() => document.getElementById('prompt').textContent.includes('觐见天子'));
    await key('e');
    const submit = p.locator('#submitEdict');
    await submit.waitFor();
    assert(await submit.isDisabled());
    assert.match(await p.locator('#courtCost').innerText(), /尚缺 16/);
    await key('g');
    // Leave the target undefended to isolate march, capture, return and audience logic.
    const earned = await p.evaluate(() => {
      const { g } = game;
      g.history.setRate(0.5);
      for (const u of g.enemies) if (u.camp === 0) g.army.damage(u, 99999, u.yaw, 0, false, 'player');
      g.kills += 80;
      g.court.refresh();
      return g.court.prestige;
    });
    await key('e');
    await p.locator('[data-petition="imperial"]').click();
    await p.locator('[data-target="0"]').click();
    await submit.click();
    assert.match(await p.locator('#courtCost').innerText(), /已扣 80/);
    assert.equal(await p.evaluate(() => game.g.court.prestige), earned - 80);
    assert.equal(await emperor(), null);
    assert.equal(await p.evaluate(() => game.g.realm.imperialLead.kind), 'horse');
    await key('g');
    const state = await p.evaluate(() => {
      const { g } = game;
      const { realm: r } = g;
      for (let i = 0; i < 60 * 80 && r.expedition && !r.expedition.returning; i++) g.move(1 / 60, {});
      game.advance(0.02);
      return [
        r.towns[0].owned,
        r.expedition?.secured,
        r.expedition?.returning,
        r.garrison(r.towns[0]).length,
      ];
    });
    assert.deepEqual(state, [true, true, true, 0]);
    await key('g');
    await p.locator('#court').waitFor();
    assert.match(await p.locator('#courtName').innerText(), /回銮/);
    assert(await submit.isDisabled());
    await shot('homeward');
    await p.reload();
    await ready();
    const restored = await p.evaluate(() => {
      const { g } = game;
      return [g.realm.expedition?.returning, g.history.rate, g.court.prestige, g.court.log.length];
    });
    assert.deepEqual(restored, [true, 0.5, earned - 80, 1]);
    assert.equal(await emperor(), null);
    const arrived = await p.evaluate(() => {
      const { g } = game,
        r = g.realm;
      const group = r.expedition.group.slice();
      const before = g.time;
      for (let i = 0; i < 60 * 100 && r.expedition; i++) g.move(1 / 60, {});
      for (let i = 0; i < 12; i++) g.move(1 / 60, {});
      game.advance(0.04);
      return [
        !r.expedition,
        !r.imperialLead,
        !g.army.allies.some((u) => u.elite),
        group.every((u) => Math.abs(u.pos.x) < 21 && u.pos.z > -13 && u.pos.z < 24),
        g.time - before > 5,
        g.court.prestige,
      ];
    });
    assert.deepEqual(arrived, [true, true, true, true, true, earned - 80]);
    assert.equal(await emperor(), 'emperor');
    await key('e');
    await p.locator('#court').waitFor();
    assert.match(await p.locator('#audienceHeading').innerText(), /朝见/);
    for (const width of [800, 375]) {
      await p.setViewportSize({ width, height: 820 });
      const overflow = await p.locator('.panel').evaluate((el) => el.scrollWidth - el.clientWidth);
      assert(overflow <= 1, 'court panel overflow ' + width);
    }
    assert.deepEqual(errors, []);
    console.log(
      'OK audience, budget, cavalry, capture, saved march back to the capital, audience after return',
    );
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
