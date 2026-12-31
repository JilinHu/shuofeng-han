// Offline battle regression. Use real posts, E interaction and the campaign save codec.
const assert = require('node:assert/strict');
const { Scene } = require('three');

async function main() {
  const { createBattle } = await import('./battle.js');
  const { addPostObstacles } = await import('./posts.js');
  const { createSaveData } = await import('./save.js');
  const level = { obstacles: [], things: [] };
  const posts = addPostObstacles(level);
  const noop = () => {};
  const g = createBattle(new Scene(), level, { play: noop }, noop, noop);
  const r = g.realm, a = g.army, cap = r.towns.capital, codec = createSaveData(g);
  const doctor = (t) => r.npcs.find((n) => n.site === t.site && n.kind === 'doctor');
  r.npcs.push(...posts.map(({ npc }) => npc));
  g.history.setRate(0);
  const tick = (seconds) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) g.move(1 / 60, {});
  };
  const talk = (t) => {
    const n = doctor(t);
    g.p.set(n.x, 0, n.z + 1.8);
    tick(0.1);
    g.interact();
    assert.equal(r.npc, n);
    assert(r.ready('doctor'));
  };
  const reload = () => {
    const saved = codec.decode(codec.pack(codec.encode()));
    assert(saved);
    codec.apply(saved);
  };
  assert(r.list.every((t) => doctor(t)));
  const old = JSON.parse(codec.encode());
  for (const t of old.realm.towns) delete t.herbsUntil;
  codec.apply(old);
  assert(r.list.every((t) => t.herbsUntil === 0));
  const bad = JSON.parse(codec.encode());
  bad.realm.towns[0].herbsUntil = -1;
  assert(!codec.valid(bad));
  talk(cap);
  assert(r.boostClinic(), 'paid even with no patients');
  assert.equal(r.coins, 180);
  a.allies[0].health = 1;
  tick(8.2);
  assert.equal(a.allies[0].health, 5);
  r.coins = 39;
  assert(r.boostClinic());
  assert.equal(r.coins, 39);
  r.coins = 180;
  g.p.set(0, 0, 0);
  assert(r.boostClinic(), 'remote purchase succeeded');
  talk(cap);
  assert.equal(r.boostClinic(), '');
  assert(r.boostClinic(), 'accepted duplicate payment');
  assert.equal(r.coins, 140);
  assert.equal(r.clinic(cap).seconds, 60);
  console.log('OK old saves, one HP every two seconds, payment and duplicate guards');
  const before = a.allies[0].health, until = cap.herbsUntil;
  tick(4);
  reload();
  assert.equal(until, cap.herbsUntil);
  assert.equal(r.coins, 140);
  tick(4);
  assert.equal(a.allies[0].health, before + 16);
  assert.equal(r.clinic(cap).seconds, 52);
  // Advance only the realm clock for the expiration check, so the test
  // soldier is not diverted to intercept a patrol on the northern road.
  const tend = (seconds) => {
    for (let i = 0; i < Math.round(seconds * 10); i++) {
      g.time += 0.1;
      r.step();
    }
  };
  tend(52.3);
  assert.equal(r.clinic(cap).seconds, 0);
  const after = a.allies[0].health;
  tend(4);
  assert.equal(a.allies[0].health, after + 2, 'boost persisted past expiry');
  a.allies[0].health = a.allies[0].maxHP - 1;
  tend(4);
  assert.equal(a.allies[0].health, a.allies[0].maxHP);
  console.log('OK fourfold rate across reload, expiry and health cap');
  codec.apply(old);
  // A capital detachment joins the local garrison at another friendly post.
  const city = r.list.find(t=>t.owned && t!==cap && r.soldiers(t).length);
  const localGuard = r.soldiers(city)[0];
  const squad = a.allies.slice(0,3);
  for(const u of squad) {
    a.toggle(u);
    u.pos.set(city.site.x+6,0,city.site.z);
    u.health=5;
  }
  localGuard.pos.set(city.site.x,0,city.site.z);
  localGuard.health=5;
  squad[2].pos.x+=50;
  const quote = r.clinic(city);
  assert.deepEqual([quote.injured,quote.followers,quote.cost],[3,2,44]);
  assert(r.boostClinic(city,42));
  assert.equal(r.coins,177);
  assert.equal(r.boostClinic(city,44),'');
  assert.equal(r.coins,133);
  tend(2.1);
  assert.deepEqual([localGuard,...squad].map(u=>u.health),[9,9,9,5]);
  squad[2].pos.set(47,0,39);
  assert.equal(r.clinic(cap).followers,1);
  assert.equal(r.clinic(cap).cost,40);
  assert.equal(r.clinic(city).cost,44);
  console.log('OK visiting followers, local guard, city walls, stale prices and off-site exclusion');
  codec.apply(old);
  const dai=r.towns[12], follower=a.allies[0], sentry=a.allies.find(u=>u.base===12 && u.watch);
  g.p.set(dai.site.x+19,0,dai.site.z);
  assert.equal(r.location(),dai);
  a.toggle(follower);
  follower.pos.copy(g.p);
  sentry.pos.set(dai.site.x-17,0,dai.site.z+16);
  follower.health=sentry.health=5;
  assert.equal(r.clinic(dai).patients,2);
  tend(2.1);
  assert.deepEqual([follower.health,sentry.health],[6,6]);
  follower.pos.x+=5;
  assert.equal(r.clinic(dai).followers,0);
  codec.apply(old);
  const wang=r.towns[19];
  const watch=g.enemies.find(u=>u.watch && u.camp===19);
  const line=g.enemies.find(u=>!u.watch && u.camp===19 && u.kind!=='boss');
  for(const u of [line,watch]){
    u.pos.set(wang.site.x+17,0,wang.site.z-15);
    u.health=5;
  }
  tend(2.1);
  assert.deepEqual([line.health,watch.health],[6,25]);
  codec.apply(old);
  const front = r.towns[0], n = doctor(front);
  g.p.set(n.x, 0, n.z + 1.8);
  assert.equal(r.closestNpc(), null, 'enemy outpost offered treatment');
  for (const e of g.enemies) if (e.camp === 0) a.damage(e, 99999, e.yaw);
  g.p.set(front.site.x, 0, front.site.z);
  tick(5.6);
  assert(front.owned);
  talk(front);
  const guard = a.allies.find((u) => u.watch && u.base === front.id);
  assert(guard);
  guard.health = a.allies[0].health = 1;
  assert.equal(r.boostClinic(), '');
  assert.equal(r.clinic(cap).seconds, 0);
  assert.equal(r.clinic(front).patients, 1);
  tick(8);
  assert.equal(guard.health, 17);
  assert.equal(a.allies[0].health, 5);
  // Isolate the realm step so that the tactical AI cannot clear these states.
  const [away, engaged, duel, column, dead] = a.allies;
  for (const s of [away, engaged, duel, column]) s.health = 2;
  away.pos.set(-150, 0, 0);
  engaged.active = true;
  duel.dueling = true;
  column.march = {};
  dead.health = 0;
  const frozen = [away, engaged, duel, dead];
  const expected = frozen.map((u) => u.health);
  const invader = g.enemies.find((e) => e.health && e.kind !== 'boss');
  invader.pos.copy(guard.pos);
  const wounds = guard.health;
  for (let i = 0; i < 20; i++) {
    g.time += 0.2;
    r.step();
  }
  assert.deepEqual(frozen.map((u) => u.health), expected);
  assert(column.health>2);
  assert(front.underAttack && r.clinic(front).paused);
  assert.equal(guard.health, wounds);
  console.log('OK doctors at liberated posts, local-only boost, marching patients and siege, duel and death exclusions');
  for (const u of a.allies) if (u.watch && u.base === front.id) a.damage(u, 99999, u.yaw);
  g.p.set(0, 0, 5);
  const local = g.enemies.find((e) => e.camp === front.id && !e.patrol && e.kind === 'spear');
  local.health = local.maxHP;
  local.pos.set(front.site.x, 0, front.site.z);
  tend(11);
  assert(!front.owned && front.herbsUntil === 0, 'lost post retained a paid boost');
  console.log('OK loss of a city closes the clinic and ends its paid treatment');
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
