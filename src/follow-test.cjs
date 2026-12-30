const assert = require('node:assert/strict');
const { Scene } = require('three');

(async () => {
  const { createBattle } = await import('./battle.js');
  const { createSaveData } = await import('./save.js');
  // Two walls with staggered openings, one narrow enough to break the five files.
  const wall = (x, z, w) => ({ x, z, w, d: 0.8, h: 5 });
  const obstacles = [
    wall(-20, -40, 12),
    wall(14, -40, 18),
    wall(-8, -52, 24),
    wall(26, -52, 6),
    wall(13, -58, 1.2),
  ];
  const g = createBattle(
    new Scene(),
    { obstacles, things: [] },
    { play() {} },
    () => {},
    () => {},
  );
  const a = g.army;
  g.history.setRate(0);
  const codec = createSaveData(g);
  const troops = () => a.allies.filter((u) => u.following && u.health);
  const dt = 1 / 60;
  const step = (seconds) => {
    const team = troops();
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      g.time += dt;
      const before = team.map((u) => u.pos.clone());
      a.step(dt);
      team.forEach(({ pos }, j) => {
        assert(pos.distanceTo(before[j]) < 0.6, 'unit jumped');
        assert(
          !obstacles.some((b) => Math.abs(b.x - pos.x) < b.w && Math.abs(b.z - pos.z) < b.d),
          'wall penetrated',
        );
      });
    }
  };
  const check = (label, n) => {
    const team = troops();
    assert.equal(team.length, n);
    const lost = team.filter((u) => u.pos.distanceTo(g.p) > 15 || u.speed > 0.1 || u.mode !== 'idle');
    assert.deepEqual(
      lost.map((u) => [u.i, u.pos.x, u.pos.z, u.speed]),
      [],
      label,
    );
    assert(!a.allies.some((u) => u.watch && u.following));
    console.log('OK', label);
  };
  a.orderTroops(4);
  assert.equal(troops().length, 21);
  troops().forEach((u, i) => u.pos.set(2 + i * 0.95, 0, -38.6));
  g.p.set(4, 0, -70);
  step(0.4);
  codec.apply(JSON.parse(codec.encode()));
  for (const e of g.enemies) {
    e.health = 0;
    e.respawn = 9999;
  }
  step(22);
  check('mixed column reload and staggered gates', 21);
  // A moving leader doubles back and stops with the normal ranks inside a wall.
  g.facing = 0;
  g.speed = 6;
  for (let i = 0; i < 140; i++) {
    g.p.x += 0.1;
    step(dt);
  }
  g.p.set(8, 0, -49);
  g.speed = 0;
  step(17);
  check('regroup next to wall', 21);
  assert(troops().every((u) => u.pos.z > -51.2));
  a.orderTroops(3);
  const horse = a.allies.find((u) => u.health && u.kind === 'horse' && !u.watch);
  a.toggle(horse);
  g.p.set(-2, 0, -32);
  step(14);
  check('individual rider follows after recall', 1);
  assert.equal(troops()[0], horse);
  // An enemy across a wall must not keep a follower running into the parapet.
  const enemy = g.enemies[0];
  enemy.health = enemy.maxHP;
  enemy.pos.set(5, 0, -41.6);
  enemy.stun = g.time + 15;
  horse.pos.set(5, 0, -38.6);
  horse.nextThink = 0;
  step(5);
  assert(!horse.target);
  check('ignore inaccessible combat target', 1);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
