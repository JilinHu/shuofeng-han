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
    const p = await browser.newPage({ viewport: { width: 1540, height: 1030 }, offline: true });
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.stack);
    });
    await p.goto(pathToFileURL(path.resolve('test.html')).href);
    await p.waitForFunction(() => window.game && document.querySelector('#sleep').hidden);
    await p.evaluate(() => {
      const ctx = document.querySelector('#atlas').getContext('2d'),
        write = ctx.fillText.bind(ctx);
      window.labels = [];
      ctx.fillText = (s, ...args) => {
        labels.push(s);
        return write(s, ...args);
      };
      game.g.history.setRate(0);
    });
    await p.keyboard.press('m');
    const shot = async (name) =>
      p.locator('#atlas').screenshot({ path: '../outputs/' + name + '.jpg', quality: 96 });
    await shot('border-overview');
    await p.locator('#mapMore').click();
    await p.locator('#mapMore').click();
    await shot('border-middle');
    await p.locator('#hereMap').click();
    await shot('border-capital');
    const labels = await p.evaluate(() => window.labels);
    assert(!labels.some((v) => ['市', '募', '医', '寿春', '临淄', '江陵'].includes(v)));
    assert(
      labels.includes('驻军 21 人') && ['弓手', '骑兵', '矛兵', '盾兵'].every((v) => labels.includes(v)),
    );
    await p.evaluate(() => {
      game.g.realm.coins = 3000;
      game.g.army.orderTroops(4);
      window.labels = [];
    });
    await p.locator('#hereMap').click();
    assert(await p.evaluate(() => window.labels.includes('驻军 0 人')));
    await p.evaluate(() => {
      game.g.p.set(-372, 0, -269);
      window.labels = [];
    });
    await p.locator('#hereMap').click();
    await shot('border-west');
    assert(await p.evaluate(() => labels.includes('楼兰') && labels.includes('弓手 14 人')));
    await p.keyboard.press('b');
    await p.locator('[data-do="site-9"]').click();
    assert.equal(await p.locator('#localKind').count(), 0);
    assert.match(await p.locator('.localDrill').innerText(), /盾兵/);
    await p.keyboard.press('b');
    await p.evaluate(() => {
      const { g } = game;
      g.army.orderTroops(3);
      const desk = g.realm.npcs.find((n) => n.kind === 'recruiter' && n.site.id === 9);
      g.p.set(desk.x, 0, desk.z + 1.65);
      game.advance(0.03);
    });
    await p.keyboard.press('e');
    await p.locator('[data-do="recruit-shield"]').waitFor({ timeout: 5000 });
    assert.equal(await p.locator('[data-do^="recruit-"]').count(), 1);
    await p.locator('[data-do="recruit-shield"]').click();
    assert.equal(await p.evaluate(() => game.g.realm.soldiers(game.g.realm.towns[9]).length), 1);
    await p.keyboard.press('m');
    await p.locator('#hereMap').click();
    assert(await p.evaluate(() => labels.includes('盾兵 1 人')));
    const marches = await p.evaluate(() => {
      const { g } = game,
        r = g.realm;
      for (const e of g.enemies) {
        e.health = 0;
        e.respawn = g.time + 300;
      }
      const groups = [];
      for (let id = 15; id <= 19; id++) {
        const t = r.towns[id];
        t.owned = true;
        for (let j = 0; j < 3; j++) g.army.enlist(t.training, g.p, { base: id });
        const units = r.available(t);
        const err = r.dispatch(id, 'capital', 3);
        if (err) throw Error(err);
        groups.push({ t, units });
      }
      for (let n = 0; n < 600; n++) {
        g.time += 1 / 30;
        g.army.step(1 / 30);
      }
      return groups.map(({ t, units }) => [
        t.site.name,
        units.map((u) => Math.round(Math.hypot(u.pos.x - t.site.x, u.pos.z - t.site.z))),
      ]);
    });
    console.log(marches);
    assert(marches.every(([, group]) => group.every((d) => d > 35)));
    assert.deepEqual(errors, []);
    console.log('OK live army badges, local drill and recruiter');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
