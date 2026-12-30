const assert = require('node:assert/strict');
const { Scene } = require('three');
(async () => {
  const { createBattle } = await import('./battle.js'),
    { createSaveData } = await import('./save.js');
  const { kinds } = await import('./muster.js');
  const { prices } = await import('./realm.js');
  const g = createBattle(
    new Scene(),
    { obstacles: [], things: [] },
    { play() {} },
    () => {},
    () => {},
  );
  const { army: a, realm: r } = g,
    codec = createSaveData(g);
  g.history.setRate(0);
  assert.deepEqual(
    r.list.filter((t) => t.owned).map((t) => t.site.name),
    ['长安', '雒阳', '成都', '代郡', '定襄', '汉中'],
  );
  const start = JSON.parse(codec.encode());
  // Pre-expansion town and enemy array order. Additional enemy slots must
  // be appended once without reindexing a saved target or its commander.
  const old = JSON.parse(JSON.stringify(start));
  old.realm.towns.length = 16;
  old.army.enemies.length = 146;
  old.realm.towns[10].training = 'horse';
  old.realm.towns[10].drill = 0.6;
  old.waypoint = { name: '楼兰', x: -480, z: -236, site: 'city24', duty: false };
  codec.apply(old);
  assert.equal(r.towns[9].training, 'shield');
  assert.equal(r.towns[9].drill, 0);
  assert.equal(g.waypoint.site.id, 15);
  codec.apply(JSON.parse(codec.encode()));
  assert.equal(g.enemies.length, 231);
  for (const t of r.list) {
    if (t.id === 'capital') continue;
    if (!t.owned) {
      const soldiers = r.soldiers(t);
      assert(soldiers.length > 0 && soldiers.every((u) => u.kind === t.training));
      assert.equal(g.enemies.filter((u) => u.camp === t.id && u.kind === 'boss').length, 1);
      assert.equal(g.enemies.filter((u) => u.camp === t.id && u.watch).length, 2);
      if (t.id >= 15) assert.equal(soldiers.length, 14);
    }
  }
  const t = r.towns[15];
  for (const e of g.enemies) if (e.camp === 15) a.damage(e, 10000, e.yaw);
  g.p.set(t.site.x, 0, t.site.z);
  for (let i = 0; i < 36; i++) {
    g.time += 0.16;
    r.step();
  }
  assert(t.owned);
  assert.equal(r.soldiers(t).length, 0);
  assert.equal(a.allies.filter((u) => u.base === 15 && u.watch).length, 4);
  r.coins = 3000;
  for (const town of r.list.filter((t) => t.owned)) {
    const { site } = town;
    const npc = { x: site.x, z: site.z, kind: 'recruiter', site, reach: 3 };
    r.npcs.push(npc);
    r.npc = npc;
    g.p.set(npc.x, 0, npc.z);
    for (const k of kinds) {
      const money = r.coins,
        allowed = town.id === 'capital' || town.training === k;
      const error = r.recruit(k);
      assert.equal(!error, allowed, site.name + ' ' + k + ' ' + error);
      assert.equal(r.coins, money - (allowed ? prices[k] : 0));
      if (town.id !== 'capital') assert.equal(r.train(town.id, k), allowed);
    }
  }
  assert.equal(r.soldiers(t).length, 1);
  const money = r.coins;
  r.advanceSchool(t, 95);
  assert.equal(r.soldiers(t).length, 2);
  assert.equal(r.coins, money);
  assert.equal(r.dispatch('capital', 15, 3), '');
  for (const u of a.allies.filter((u) => u.march?.to === 15)) {
    u.pos.set(t.site.x, 0, t.site.z);
    r.arrive(u);
  }
  assert.equal(r.soldiers(t).length, 5);
  assert(r.soldiers(t).every((u) => u.kind === 'bow'));
  codec.apply(JSON.parse(codec.encode()));
  assert(t.owned);
  assert.equal(r.soldiers(t).length, 5);
  assert.equal(r.issue(t), '');
  assert.equal(r.soldiers(t).length, 0);
  console.log(
    'OK legacy pins and save, 14 frontier garrisons, Loulan ownership, local recruiting, transfers and muster counts',
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
