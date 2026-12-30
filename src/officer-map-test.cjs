// Run against the local debug build in a fresh offline browser profile.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function main() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const p = await browser.newPage({ offline: true, viewport: { width: 1440, height: 900 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.stack));
    const key = (k) => p.keyboard.press(k);
    const marker = (name) => p.locator('[data-officer="' + name + '"]');
    const shot = (name) => p.screenshot({ path: '../outputs/Shuofeng-' + name + '.jpg', quality: 95 });
    const ready = () => p.waitForFunction(() => window.game && document.getElementById('sleep').hidden);
    const checkTracking = () =>
      p.evaluate(() => {
        const g = game.g,
          li = g.realm.hired.get('李广');
        return (
          !!li &&
          g.waypoint?.officer === li.commander &&
          g.waypoint.x === li.pos.x &&
          g.waypoint.z === li.pos.z
        );
      });
    p.setDefaultTimeout(15000);
    await p.goto(pathToFileURL(path.resolve(__dirname, 'test.html')).href);
    await ready();
    await p.evaluate(() => {
      const { g } = game;
      g.history.setRate(0);
      for (const e of g.enemies) if (e.camp === 0) g.army.damage(e, 99999, e.yaw);
      g.p.set(0, 0, -78);
      for (let i = 0; i < 350; i++) g.move(1 / 60, {});
      const n = g.realm.npcs.find((n) => n.kind === 'recruiter' && n.site.id === 0);
      g.p.set(n.x, 0, n.z + 1.7);
      game.advance(0.03);
    });
    await key('e');
    await p.locator('[data-do="hire-李广"]').click();
    await p.locator('[data-do="leave"]').click();
    await p.evaluate(() => {
      for (let i = 0; i < 150; i++) game.g.move(1 / 60, {});
      game.advance(0.04);
    });
    await key('m');
    const li = marker('李广');
    await li.waitFor();
    assert.equal(await li.getAttribute('aria-pressed'), 'false');
    assert.match(await li.getAttribute('title'), /随行/);
    await shot('officer');
    await li.click();
    assert.equal(await li.getAttribute('aria-pressed'), 'true');
    assert(await checkTracking());
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.getItem('shuofeng.han.auto')).waypoint?.officer),
      '李广',
    );
    await key('m');
    await p.waitForFunction(() => document.getElementById('destination').textContent.includes('李广'));
    await p.evaluate(() => {
      const { g } = game;
      g.p.set(0, 0, -68);
      g.angle = 0;
      for (let i = 0; i < 150; i++) g.move(1 / 60, {});
      game.advance(0.04);
    });
    assert(await checkTracking());
    await shot('officer-radar');
    await p.reload();
    await ready();
    assert(await checkTracking());
    await key('3');
    await p.evaluate(() => {
      for (let i = 0; i < 330; i++) game.g.move(1 / 60, {});
      game.advance(0.04);
    });
    await key('m');
    assert.match(await li.getAttribute('title'), /驻守上郡/);
    assert(await checkTracking());
    await li.click();
    assert.equal(await p.evaluate(() => game.g.waypoint), null);
    console.log('OK Li Guang at Shangjun, live travel, save, reload, return and cancel');
    await key('m');
    await p.evaluate(() => {
      const { g } = game,
        r = g.realm;
      for (let i = 0; i < 16 && g.history.bc > 123; i++) g.history.advanceToEvent();
      r.coins = 2000;
      const n = r.npcs.find((n) => n.kind === 'recruiter' && n.site.id === 0);
      g.p.set(n.x, 0, n.z + 1.6);
      r.npc = n;
      for (const name of ['卫青', '霍去病']) {
        const error = r.hire(name);
        if (error) throw Error(error + ' ' + g.history.bc);
      }
      g.army.orderTroops(3);
      game.advance(0.04);
    });
    await key('m');
    await shot('officer-group');
    for (const width of [1440, 800, 375]) {
      await p.setViewportSize({ width, height: 900 });
      const boxes = await p
        .locator('#officerPins button')
        .evaluateAll((buttons) => buttons.map((b) => b.getBoundingClientRect().toJSON()));
      assert.equal(boxes.length, 6);
      const rect = await p.locator('#atlas').boundingBox();
      for (const [i, a] of boxes.entries()) {
        assert(
          a.left >= rect.x &&
            a.right <= rect.x + rect.width &&
            a.top >= rect.y &&
            a.bottom <= rect.y + rect.height * 0.91,
        );
        for (const b of boxes.slice(i + 1))
          assert(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
      }
      await marker('卫青').click();
      assert.equal(await p.evaluate(() => game.g.waypoint?.officer), '卫青');
      await li.click();
      assert(await checkTracking());
    }
    await key('m');
    await p.evaluate(() => {
      const { g } = game;
      g.army.damage(g.realm.hired.get('李广'), 99999, 0);
      for (let i = 0; i < 20; i++) g.move(1 / 60, {});
      game.advance(0.04);
    });
    await key('m');
    assert.equal(await li.count(), 0);
    assert.equal(await p.evaluate(() => game.g.waypoint), null);
    assert.equal(await p.locator('#officerPins button').count(), 5);
    assert.deepEqual(errors, []);
    console.log('OK three generals together, 1440 / 800 / 375 px, tracking stops during convalescence');
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
