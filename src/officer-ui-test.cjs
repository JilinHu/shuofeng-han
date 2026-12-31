// Browser regression. Build test.html and the standalone release first.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

async function main() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const p = await browser.newPage({ offline: true, viewport: { width: 1440, height: 950 } });
    const errors = [];
    p.on('pageerror', (err) => errors.push(err.message));
    p.setDefaultTimeout(35000);
    const key = (k) => p.keyboard.press(k);
    const shot = (name) => p.screenshot({ path: '../outputs/Shuofeng-' + name + '.jpg', quality: 94 });
    const ready = () => p.waitForFunction(() => document.getElementById('sleep').hidden);
    const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('shuofeng.han.auto')));
    const li = (data) => data.army.allies.find((u) => u.officer && u.commander === '李广');
    const store = (action) => p.locator('[data-do="' + action + '"]');
    const board = p.locator('#atlas');
    const send = p.locator('#sendOfficer');
    const pick = async (x, y) => {
      const b = await board.boundingBox();
      await board.click({ position: { x: x * b.width / 780, y: y * b.height / 780 } });
    };
    await p.goto(pathToFileURL(resolve('test.html')).href);
    await ready();
    await key('b');
    assert.equal(await p.locator('#officerName option').count(), 3);
    await key('b');
    // Capture Shangjun and hire two contemporaries at the regular recruitment desk.
    await p.evaluate(() => {
      const { g } = game, r = g.realm;
      g.history.setRate(0);
      while (g.history.bc > 129) g.history.advanceToEvent();
      r.coins = 800;
      for (const e of g.enemies) if (e.camp === 0) g.army.damage(e, 99999, e.yaw);
      g.p.set(0, 0, -78);
      for (let i = 0; i < 360; i++) g.move(1 / 60, {});
      const desk = r.npcs.find((n) => n.site.id === 'capital' && n.kind === 'recruiter');
      g.p.set(desk.x, 0, desk.z + 1.7);
      r.npc = desk;
      for (const name of ['李广', '卫青']) {
        const err = r.hire(name);
        if (err) throw Error(err);
      }
      g.p.set(0, 0, 11.65);
      g.angle = 0;
      g.waypoint = { name: '路标', x: 74, z: -190 };
      game.advance(0.035);
    });
    await key('b');
    await store('site-0').click();
    await p.selectOption('#officerName', '李广');
    assert.equal(await p.inputValue('#officerTown'), '0');
    assert.equal(await store('transfer').innerText(), '调将驻守');
    await store('transfer').click();
    assert.match(await p.locator('#reply').textContent(), /李广.*上郡/);
    assert(await store('transfer').isDisabled());
    assert.equal(li(await saved()).march.to, 0);
    await shot('transfer');
    for (const width of [820, 375, 320]) {
      await p.setViewportSize({ width, height: 850 });
      assert(await p.evaluate(() => {
        const row = document.querySelector('#transfers .line'), b = row.getBoundingClientRect();
        const panel = document.querySelector('.panel');
        return panel.scrollWidth <= panel.clientWidth + 2 &&
          [...row.children].every((el) => el.getBoundingClientRect().right < b.right + 2);
      }), 'district overflow at ' + width);
    }
    await p.setViewportSize({ width: 1440, height: 950 });
    await store('site-1').click();
    assert.equal(await store('transfer').innerText(), '派将攻城');
    await p.selectOption('#officerTown', 'capital');
    assert.equal(await store('transfer').innerText(), '调将驻守');
    await key('m');
    await p.click('#mapCommand');
    await p.selectOption('#mapOfficer', '李广');
    await send.click();
    await p.locator('#exactPoint').check();
    await pick(520, 442);
    assert.equal(li(await saved()).march.to, 0, 'preview committed an order');
    await send.click();
    const after = await saved();
    assert.equal(li(after).march.mission, '驻点');
    assert.equal(after.waypoint.name, '路标');
    assert(after.army.allies.find((u) => u.officer && u.commander === '卫青').following);
    await shot('dispatch');
    await p.reload();
    await ready();
    await key('m');
    await p.click('#mapCommand');
    await p.selectOption('#mapOfficer', '李广');
    assert.equal(await send.innerText(), '更改军令');
    await send.click();
    await p.click('#allChina');
    await pick(390, 451); // 上郡 at z=-80 on the expanded map.
    assert.match(await p.locator('#officerHint').textContent(), /上郡/);
    await send.click();
    assert.equal(li(await saved()).march.to, 0);
    await key('m');
    await p.evaluate(() => {
      for (let i = 0; i < 1500; i++) game.g.move(1 / 60, {});
      game.advance(0.04);
    });
    await key('b');
    await store('site-0').click();
    assert.match(await p.locator('#transfers').textContent(), /驻将 李广/);
    await p.selectOption('#officerName', '李广');
    await p.selectOption('#officerTown', 'capital');
    await store('transfer').click();
    assert.equal(li(await saved()).march.to, 'capital');
    console.log('OK B and M, town 0, preview, retask, independent save, arrival, both directions');
    // Exercise the production bundle in its own profile with the same saved campaign.
    const release = await browser.newPage({ offline: true, viewport: { width: 1440, height: 950 } });
    release.setDefaultTimeout(35000);
    release.on('pageerror', (err) => errors.push(err.message));
    await release.addInitScript((s) => {
      if (location.protocol === 'file:' && !localStorage.getItem('shuofeng.han.auto'))
        localStorage.setItem('shuofeng.han.auto', JSON.stringify(s));
    }, after);
    await release.goto(pathToFileURL(resolve('../outputs/Shuofeng.html')).href);
    await release.waitForFunction(() => document.getElementById('sleep').hidden);
    assert.equal(await release.evaluate(() => typeof window.game), 'undefined');
    await release.keyboard.press('m');
    await release.click('#mapCommand');
    await release.selectOption('#mapOfficer', '李广');
    assert.equal(await release.innerText('#sendOfficer'), '更改军令');
    await release.click('#recallOfficer');
    assert.match(await release.innerText('#officerHint'), /李广.*随行/);
    await release.reload();
    await release.waitForFunction(() => document.getElementById('sleep').hidden);
    await release.keyboard.press('m');
    await release.click('#mapCommand');
    await release.selectOption('#mapOfficer', '李广');
    assert.equal(await release.innerText('#sendOfficer'), '地图派遣');
    assert(await release.locator('#recallOfficer').isDisabled());
    await release.close();
    console.log('OK production offline reload, order restored, recall persisted');
    await key('b');
    // Arrange a short line at the gate to check projected labels and bar lengths.
    await p.evaluate(() => {
      const { g } = game;
      g.army.orderTroops(3);
      g.p.set(0, 0, -22.3);
      g.horse.root.position.set(5.6, 0, -17);
      g.angle = Math.PI;
      g.pitch = 0.14;
      for (const [name, x] of [['李广', 1.4], ['卫青', -1.4]]) {
        const u = g.realm.hired.get(name);
        u.march = null;
        u.pos.set(x, 0, -18.5);
        u.home.copy(u.pos);
        u.yaw = Math.PI;
        u.health = Math.round(u.maxHP * 0.8);
      }
      for (const u of g.army.allies.slice(0,9)) {
        if (u.i < 2) {
          u.pos.set(u.i ? -3.5 : 3.5, 0, -19.05);
          u.health = u.maxHP / 2;
          u.struck = g.time; // Hold the measured ratio during the clinic tick.
        } else u.pos.set((u.i - 5) * 1.53, 0, -15.7);
        u.home.copy(u.pos);
      }
      game.advance(0.056);
    });
    await p.waitForFunction(() => document.querySelectorAll('#unitPlates .ally.named b').length === 2);
    await p.waitForTimeout(400);
    const plates = await p.evaluate(() => [...document.querySelectorAll('#unitPlates .ally:not([hidden])')]
      .map((el) => [el.textContent, el.firstChild.style.transform]));
    assert(plates.some(([s]) => s === '李广') && plates.some(([s]) => s === '卫青'));
    assert(plates.every(([s]) => !/\d/.test(s)));
    assert(plates.some(([s, scale]) => !s && scale === 'scaleX(0.5)'),JSON.stringify(plates));
    await shot('names');
    assert.deepEqual(errors, []);
    console.log('OK officer names and half-length HP bars without numerals');
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
