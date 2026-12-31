async function main() {
  const { chromium } = require('playwright'),
    assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path'),
    { pathToFileURL } = require('node:url');
  const release = process.argv.includes('release');
  const url = pathToFileURL(path.resolve(release ? '../outputs/Shuofeng.html' : 'test.html')).href;
  const channel = process.env.BROWSER_CHANNEL || 'chrome';
  const browser = await chromium.launch({
    channel,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const errors = [];
  const ctx = await browser.newContext({
    offline: true,
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  let p;
  async function open() {
    p = await ctx.newPage();
    p.setDefaultTimeout(12000);
    p.on('pageerror', (e) => {
      console.log(e.stack);
      errors.push(String(e));
    });
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await p.goto(url);
    await ready();
  }
  const ready = () =>
    p.waitForFunction(() => document.querySelector('#sleep').hidden, null, { timeout: 24000 });
  const key = (k) => p.keyboard.press(k);
  const button = (id) => p.locator('[data-save="' + id + '"]');
  const click = (id) => button(id).click();
  const storage = () => p.evaluate(() => JSON.parse(localStorage.getItem('shuofeng.han.auto')));
  const reload = async () => {
    await p.reload();
    await ready();
  };
  try {
    await open();
    await key('h');
    await p.locator('[data-action="advance"]').click();
    await p.locator('[data-rate="0"]').click();
    await key('l');
    await click('write1');
    assert.match(await p.locator('#archiveNote').innerText(), /写入/);
    assert.equal((await storage()).history.bc, 138);
    await key('l');
    if (!release) {
      const out = await p.evaluate(() => {
        const { g, archive } = game,
          { army: a, realm: r } = g;
        for (const u of g.enemies) if (u.camp === 0) a.damage(u, 99999, u.yaw, 0, false, 'player');
        g.p.set(0, 0, -78);
        for (let i = 0; i < 360; i++) g.move(1 / 60, {});
        game.advance(1 / 60);
        if (!r.towns[0].owned) throw Error('conquest');
        r.train(0, 'spear');
        r.dispatch('capital', 0, 4);
        for (let i = 0; i < 2820; i++) g.move(1 / 30, {});
        for (const kind of ['merchant', 'recruiter']) {
          const npc = r.npcs.find((u) => u.site.id === 0 && u.kind === kind);
          g.p.set(npc.x, 0, npc.z + 1.6);
          r.npc = npc;
          const err = kind === 'merchant' ? r.buy(3) : r.hire('李广');
          if (err) throw Error(err);
        }
        g.reset();
        g.kills += 60;
        if (!g.court.request('imperial', 1).ok) throw Error('imperial');
        if (r.dispatch(0, 1, 2)) throw Error('counterattack');
        const d = archive.codec.snapshot();
        return [
          d.realm.towns[1].owned,
          d.realm.towns[1].trained,
          r.coins,
          r.food,
          d.realm.hired.length,
          d.realm.expedition.group.length,
          archive.codec.valid(d),
          r.towns[0].drill,
          r.towns[0].underAttack,
          r.garrison(r.towns[0]).length,
        ];
      });
      console.log('Campaign before reload', out);
      assert.deepEqual(out.slice(0, 7), [true, 1, 321, 4, 4, 12, true]);
      // No manual save. Reload during a mounted transition.
      await key('e');
      await p.waitForFunction(() => !!game.g.transfer);
      await reload();
      await p.waitForFunction(() => game.g.ride);
      const after = await p.evaluate(() => {
        const { g } = game,
          { realm: r } = g,
          t = r.towns[0];
        return [
          g.history.bc,
          g.history.rate,
          t.owned,
          t.training,
          t.trained,
          r.coins,
          r.food,
          r.hired.get('李广')?.officer,
          r.expedition?.group.length,
          r.expedition?.target === r.towns[1],
          r.npcs.filter((n) => n.active).length,
          r.garrison(t).length,
          g.army.allies.filter((a) => a.march?.to === 1).length,
          g.court.prestige,
          !!g.court.remaining('imperial'),
        ];
      });
      console.log('After reload', after);
      // Shangjun only trains spearmen. Seven owned towns now keep three active NPCs each.
      assert.deepEqual(after, [138, 0, true, 'spear', 1, 321, 4, true, 12, true, 21, 4, 14, 40, true]);
      await p.evaluate(() => {
        game.g.realm.coins += 17;
      });
      await p.waitForFunction(
        () => JSON.parse(localStorage.getItem('shuofeng.han.auto'))?.realm.coins === 338,
        null,
        { timeout: 16000 },
      );
      console.log('OK active-page periodic save');
    } else {
      await key('b');
      const before = (await storage()).waypoint;
      await p.locator('[data-do="merchant"]').click();
      await p.locator('[data-do="buy-1"]').waitFor();
      await reload();
      assert.deepEqual((await storage()).waypoint, before);
      assert.match(await p.locator('#yearLabel').textContent(), /138/);
    }
    await key('l');
    await click('write2');
    if (!release) await p.screenshot({ path: '../outputs/Shuofeng-save.jpg', quality: 95 });
    await click('write1');
    await click('cancel');
    assert.match(await p.locator('#saveSlots article').first().textContent(), /180 钱/);
    const [download] = await Promise.all([p.waitForEvent('download'), click('export')]);
    const backup = fs.readFileSync(await download.path());
    assert.equal(JSON.parse(backup).history.bc, 138);
    await click('restart');
    await click('confirm');
    await p.waitForFunction(() => document.querySelector('#yearLabel').textContent.includes('141'));
    assert.equal((await storage()).realm.hired.length, 3);
    await key('l');
    await click('read1');
    await click('confirm');
    await p.waitForFunction(() => document.querySelector('#yearLabel').textContent.includes('138'));
    assert.equal((await storage()).realm.coins, 180);
    await key('l');
    await p
      .locator('#openCampaign')
      .setInputFiles({
        name: 'broken.json',
        mimeType: 'application/json',
        buffer: Buffer.from('{"version":1}'),
      });
    await p.waitForFunction(() => document.querySelector('#archiveNote').textContent.includes('无法识别'));
    assert.equal((await storage()).realm.coins, 180);
    await p
      .locator('#openCampaign')
      .setInputFiles({ name: 'test.json', mimeType: 'application/json', buffer: backup });
    await click('confirm');
    await p.locator('#menu').waitFor({ state: 'hidden' });
    assert.equal((await storage()).realm.coins, release ? 180 : 338);
    if (!release)
      await p.evaluate(() => {
        game.g.realm.coins = 638;
        game.g.realm.food = 3;
      });
    await p.close();
    await open();
    await key('l');
    const reopened = await storage();
    console.log('Reopened', reopened.history.bc, reopened.realm.coins, reopened.realm.food);
    assert.equal(reopened.history.bc, 138);
    if (!release) {
      assert.equal(reopened.realm.coins, 638);
      assert.equal(reopened.realm.food, 3);
      assert.equal(reopened.realm.towns[1].owned, true);
      assert.equal(reopened.realm.hired.length, 4);
    }
    for (const width of [900, 760, 480, 375]) {
      await p.setViewportSize({ width, height: 760 });
      const sizes = await p.locator('.panel').evaluate((n) => [n.clientWidth, n.scrollWidth]);
      assert(sizes[1] <= sizes[0] + 1, width + 'px ' + sizes);
    }
    await p.close();
    p = await ctx.newPage();
    await p.addInitScript(() => {
      localStorage.setItem('shuofeng.han.auto', '{corrupted');
    });
    await p.goto(url);
    await ready();
    assert.match(await p.locator('#yearLabel').textContent(), /138/);
    assert.deepEqual(errors, []);
    console.log(
      'OK manual save, reload, re-open, import/export, new campaign, invalid file and damaged auto fallback',
      release ? 'release' : 'test',
    );
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
