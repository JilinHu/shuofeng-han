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
  g.realm.coins = 3000;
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

  // Officers can join after the rank and file. Do not reorder the saved army.
  enemy.health=0;
  g.p.set(100,0,100);
  const officers=a.allies.filter(u=>u.officer).slice(0,2);
  const order=a.allies.map(u=>u.i);
  for(const u of a.allies.slice(0,5))a.toggle(u);
  for(const u of officers)a.toggle(u);
  assert.deepEqual(a.allies.map(u=>u.i),order);
  troops().forEach((u,i)=>u.pos.set(100+i,0,105));
  codec.apply(codec.snapshot());
  step(6);
  const leaders=troops().filter(u=>u.officer), line=troops().filter(u=>!u.officer);
  assert.equal(leaders.length,2);
  assert.equal(a.followers,8);
  for(const u of leaders)assert(line.every(v=>u.pos.distanceTo(g.p)+1<v.pos.distanceTo(g.p)));
  a.toggle(leaders[0]);
  step(4);
  assert.equal(leaders[1].rank,0);
  assert(Math.abs(leaders[1].slot.distanceTo(g.p)-2.65)<0.01);
  console.log('OK officers lead the formation after joining late, reload and recall');
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
