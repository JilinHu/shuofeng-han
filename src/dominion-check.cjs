const { chromium } = require('playwright'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url'),
  assert = require('node:assert/strict');
async function main() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline: true });
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.stack);
      console.log(e.stack);
    });
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await p.goto(pathToFileURL(path.resolve('test.html')).href);
    const key = (k) => p.keyboard.press(k),
      btn = (name) => p.locator(`[data-do="${name}"]`),
      shot = (name) => p.screenshot({ path: '../outputs/Shuofeng-' + name + '.jpg', quality: 94 });
    p.setDefaultTimeout(6500);
    await p.waitForFunction(() => !!window.game && document.getElementById('sleep').hidden);
    const talk = async (kind, id = 'capital') => {
      const at = await p.evaluate(
        ([kind, id]) => {
          const { g } = game,
            n = g.realm.npcs.find((x) => x.site.id === id && x.kind === kind);
          g.p.set(n.x, 0, n.z + 2);
          g.angle = 0;
          game.advance(0.03);
          return g.target?.kind;
        },
        [kind, id],
      );
      assert.equal(at, kind);
      await key('e');
      await p.locator('.speaker').waitFor();
    };
    await key('b');
    await btn('merchant').click();
    assert.equal(await p.evaluate(() => game.g.waypoint.name), '长安 · 行商');
    await talk('merchant');
    await btn('ask').click();
    assert.match(await p.locator('#speech').textContent(), /上郡/);
    await btn('buy-1').click();
    assert.deepEqual(await p.evaluate(() => [game.g.realm.coins, game.g.realm.food]), [156, 2]);
    await btn('other').click();
    await p.evaluate(() => (game.g.health = 60));
    await key('z');
    assert.deepEqual(await p.evaluate(() => [game.g.health, game.g.realm.food]), [100, 1]);
    await talk('recruiter');
    await btn('recruit-bow').click();
    assert.equal(await p.evaluate(() => game.g.realm.coins), 101);
    assert.match(await p.locator('#reply').innerText(), /弓手已驻守长安北门/);
    assert.equal(await p.evaluate(() => game.g.army.followers), 0);
    assert(await p.evaluate(() => game.g.realm.garrison(game.g.realm.towns.capital).some((u) => u.contract)));
    await btn('leave').click();
    const status = await p.evaluate(() => {
      const { g } = game;
      for (const u of g.enemies) if (u.camp === 0) g.army.damage(u, 99999, u.yaw, 0, false, 'player');
      g.p.set(0, 0, -78);
      for (let i = 0; i < 360; i++) g.move(1 / 60, {});
      game.advance(0.02);
      return [
        g.realm.towns[0].owned,
        g.realm.npcs.filter((n) => n.active).length,
        g.realm.coins,
        g.court.prestige,
        g.playerKills,
      ];
    });
    console.log('After conquest', status);
    assert.ok(status[0] && status[1] === 21 && status[2] > 221 && status[3] >= 20);
    await key('b');
    assert.match(await p.locator('#district').innerText(), /驻军 0 人\s*·\s*另有巡哨 4 人/);
    assert.match(await p.locator('#wages').innerText(), /军饷 \d+ 钱/);
    assert.match(await p.locator('.payNote').innerText(), /每 5 分钟发饷一次/);
    await shot('watch');
    assert.equal(await p.locator('#localKind').count(),0);
    assert.equal(await p.evaluate(() => game.g.realm.towns[0].training), 'spear');
    await btn('site-capital').click();
    await p.locator('#toSite').selectOption('0');
    await p.locator('#toCount').selectOption('4');
    await btn('dispatch').click();
    assert.equal(await p.evaluate(() => game.g.army.allies.filter((x) => x.march?.to === 0).length), 4);
    await btn('site-0').click();
    await shot('district');
    await key('b');
    await talk('recruiter', 0);
    await shot('recruit');
    await btn('hire-李广').click();
    assert.ok(await p.evaluate(() => game.g.realm.hired.get('李广')?.officer));
    await btn('leave').click();
    await p.evaluate(() => {
      const { g } = game;
      g.p.set(0, 0, -79);
      for (let i = 0; i < 1470; i++) g.move(1 / 30, {});
      game.advance(0.02);
    });
    const garrison = await p.evaluate(() => {
      const r = game.g.realm;
      return [r.garrison(r.towns[0]).length, r.towns[0].trained];
    });
    assert.equal(garrison[1], 0);
    await p.evaluate(() => {
      for (let i = 0; i < 1320; i++) game.g.move(1 / 30, {});
      game.advance(0.02);
    });
    const trained = await p.evaluate(() => {
      const r = game.g.realm,
        t = r.towns[0];
      return [r.garrison(t).length, t.trained, t.training];
    });
    console.log('Upper commandery after 49 and 93 seconds', garrison, trained);
    assert.ok(trained[0] >= 5 && trained[1] === 1 && trained[2] === 'spear');
    await key('r');
    await key('b');
    await btn('site-1').click();
    await p.evaluate(() => { game.g.kills += 80; });
    await btn('petition').click();
    await p.locator('[data-target="1"].picked').waitFor();
    const balance = await p.evaluate(() => game.g.court.prestige);
    assert.match(await p.locator('#courtCost').innerText(), /消耗 80 声望/);
    await shot('imperial-court');
    await p.locator('#submitEdict').click();
    assert.equal(await p.evaluate(() => game.g.court.prestige), balance - 80);
    assert.deepEqual(
      await p.evaluate(() => {
        const ex = game.g.realm.expedition;
        return [ex.group.length, ex.target.id];
      }),
      [12, 1],
    );
    await key('m');
    await shot('territory');
    await key('b');
    await btn('site-0').click();
    await shot('district');
    for (const width of [800, 480, 375]) {
      await p.setViewportSize({ width, height: 760 });
      const result = await p.locator('.panel').evaluate((e) => [e.scrollWidth, e.clientWidth]);
      console.log('Panel width', width, result);
      assert.ok(result[0] <= result[1] + 1);
    }
    await key('b');
    await key('f');
    assert.equal(await p.evaluate(() => game.g.realm.expedition.group.some((u) => u.following)), false);
    assert.deepEqual(errors, []);
    console.log(
      'OK city NPCs, money, rations, real camp capture, officer, training, redeployment, imperial order & navigation',
    );
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
