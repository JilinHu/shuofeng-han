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
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 }, offline: true });
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.stack);
    });
    await p.goto(pathToFileURL(path.resolve('test.html')).href);
    await p.waitForFunction(() => window.game && document.querySelector('#sleep').hidden);
    const report = await p.evaluate(() => {
      const { g, level, archive } = game;
      // Isolate pathfinding from casualties and arrow knockback while combatants
      // are disabled and the formation waits inside the breached city.
      g.army.towers.step = () => {};
      g.history.setRate(0);
      g.realm.coins = 3000;
      g.army.orderTroops(4);
      const troops = () => g.army.allies.filter((a) => a.following && a.health);
      const results = [];
      // Reopen a save with troops already pressed against the outside of
      // the inner north wall. No fresh follow order should be necessary.
      g.p.set(88, 0, 21);
      troops()
        .slice(0, 4)
        .forEach((a, i) => a.pos.set(15 + i, 0, -13.7));
      const save = JSON.parse(archive.codec.encode());
      archive.codec.apply(save);
      for (const e of g.enemies) {
        e.health = 0;
        e.respawn = 9999;
      }
      function run(label, x, z, seconds, dir = Math.PI) {
        g.p.set(x, 0, z);
        g.speed = 1;
        g.facing = dir;
        const group = troops();
        let jumps = 0,
          walls = 0;
        const solids = level.obstacles.filter(
          (b) => b.h > 3 && !b.disabled && Math.abs(b.x - x) < 165 && Math.abs(b.z - z) < 165,
        );
        for (let i = 0; i < seconds * 30; i++) {
          const last = group.map((a) => [a.pos.x, a.pos.z]);
          g.time += 1 / 30;
          g.army.step(1 / 30);
          group.forEach(({ pos: q }, j) => {
            if (Math.hypot(q.x - last[j][0], q.z - last[j][1]) > 1.1) jumps++;
            if (solids.some((b) => Math.abs(q.x - b.x) < b.w - 0.01 && Math.abs(q.z - b.z) < b.d - 0.01))
              walls++;
          });
        }
        const lost = group
          .filter(
            (a) =>
              a.pos.distanceTo(g.p) > (group.length > 21 ? 21 : 16) || (a.mode === 'walk' && a.speed > 0.1),
          )
          .map((a) => [
            a.i,
            a.kind,
            Math.round(a.pos.x),
            Math.round(a.pos.z),
            Math.round(a.speed * 10) / 10,
          ]);
        results.push({ label, n: group.length, jumps, walls, lost });
      }
      run('east', 88, 21, 34, Math.PI / 2);
      run('return', 0, 9, 34);
      run('west', -88, 21, 34, -Math.PI / 2);
      run('south', 0, 92, 42, 0);
      run('north', 0, -51, 43);
      function lead(x, z, pace) {
        const dx = x - g.p.x,
          dz = z - g.p.z;
        const steps = Math.ceil((30 * Math.hypot(dx, dz)) / pace);
        g.facing = Math.atan2(dx, dz);
        g.speed = pace;
        for (let i = 0; i < steps; i++) {
          g.p.x += dx / steps;
          g.p.z += dz / steps;
          g.time += 1 / 30;
          g.army.step(1 / 30);
        }
      }
      lead(0, 10, 6.2);
      run('through both north gates', 0, 10, 12, 0);
      lead(0, -34, 6.2);
      lead(58, -34, 12.8);
      lead(75, -34, 6.2);
      lead(75, 21, 6.2);
      run('right turn outside wall', 75, 21, 23, 0);
      lead(55, 21, 6.2);
      lead(75, 21, 6.2);
      run('reverse in gate', 75, 21, 12, Math.PI / 2);
      run('stop against wall', 66, 8, 12, Math.PI / 2);
      const c = g.siege.gates.find((c) => c.id === 5);
      troops().forEach((a, i) => a.pos.set(c.x + 45 + 2 * (i % 5), 0, c.back + Math.floor(i / 5) * 2));
      const gates = g.siege.snapshot();
      gates.find((v) => v.id === 5).mode = 'sealed';
      g.siege.restore(gates);
      g.p.set(c.x, 0, c.front - 14);
      for (let i = 0; i < 60; i++) {
        g.time += 1 / 30;
        g.army.step(1 / 30);
      }
      if (troops().some((a) => a.speed || a.pos.x < c.x + c.w)) throw Error('sealed gate crossed');
      Object.assign(
        gates.find((v) => v.id === 5),
        { mode: 'breach', hp: 0 },
      );
      g.siege.restore(gates);
      run('Dunhuang breach', c.x, c.front - 14, 35);
      archive.codec.apply(save);
      for (const e of g.enemies) {
        e.health = 0;
        e.respawn = 9999;
      }
      g.p.set(0, 0, 11);
      for (let i = 0; i < 19; i++) {
        const u = g.army.enlist(['horse', 'shield', 'bow', 'spear'][i % 4], g.p, {
          base: 'capital',
          officer: i === 0,
        });
        if (!u) throw Error('reinforcements missing');
        g.army.toggle(u);
      }
      if (troops().length !== 40) throw Error('wrong column size');
      run('full garrison', -93, 21, 45, -Math.PI / 2);
      return results;
    });
    console.log(JSON.stringify(report));
    for (const result of report) {
      assert(result.n >= 20);
      assert.equal(result.jumps, 0);
      assert.equal(result.walls, 0);
      assert.deepEqual(result.lost, []);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
