// No GPU or DOM. Issue orders through the realm, then run actual battle ticks.
const assert = require('node:assert/strict');
const { Scene } = require('three');

async function main() {
  const { createBattle, dist } = await import('./battle.js');
  const { addPostObstacles } = await import('./posts.js');
  const { createSaveData } = await import('./save.js');
  const noop = () => {};
  const wall = { x: 0, z: -46, w: 6, d: 0.8, h: 4 };
  const level = { obstacles: [wall], things: [] };
  const desks = addPostObstacles(level);
  const g = createBattle(new Scene(), level, { play: noop }, noop, noop);
  const a = g.army, r = g.realm, codec = createSaveData(g);
  const capital = r.towns.capital, frontier = r.towns[0];
  const name = '李广';
  const officer = () => r.hired.get(name);
  const savedOfficer = (data) => data.army.allies.find((s) => s.officer && s.commander === name);
  const kill = (u) => a.damage(u, 10000, u.yaw, 0, false, 'melee');
  function step(seconds) {
    const u = officer();
    const prev = u?.pos.clone();
    for (let i = 0; i < Math.round(60 * seconds); i++) {
      g.move(1 / 60, {});
      if (!u?.health) continue;
      assert(dist(u.pos, prev) < 0.5, 'officer jumped in one frame');
      assert(Math.abs(u.pos.x) > wall.w || Math.abs(u.pos.z - wall.z) > wall.d, 'walked through the wall');
      prev.copy(u.pos);
    }
  }
  function issue(command) {
    const position = officer().pos.clone();
    const waypoint = g.waypoint;
    const others = () => a.allies.filter((u) => !u.officer).map((u) => [u.i, u.following, u.march, u.base]);
    const before = others();
    assert.equal(r.orderOfficer(name, command), '');
    assert.equal(g.waypoint, waypoint, 'officer orders replaced the player navigation target');
    assert(officer().pos.equals(position), 'teleported when the order was issued');
    assert.deepEqual(others(), before, 'officer order also moved ordinary soldiers');
  }
  function reload() {
    const pos = officer().pos.clone();
    const goal = r.officerGoal(officer());
    const decoded = codec.decode(codec.pack(codec.encode()));
    assert(decoded);
    codec.apply(decoded);
    assert(officer().pos.equals(pos), 'loading changed the officer position');
    assert.deepEqual(r.officerGoal(officer()), goal, 'loading lost the destination');
  }
  function stationed(town) {
    const u = officer();
    assert.equal(u.base, town.id);
    assert(!u.following && !u.march && r.garrison(town).includes(u));
    assert(!r.available(town).includes(u), 'regular transfers must exclude commanders');
    assert.equal(u.speed, 0, 'officer never stopped');
    assert(r.duty(u).includes('驻守' + r.label(town)), r.duty(u));
  }

  g.history.setRate(0);
  const beforeCapture = JSON.parse(codec.encode());
  for (const e of g.enemies) if (e.camp === 0) kill(e);
  g.p.set(frontier.site.x, 0, frontier.site.z);
  step(5.6);
  assert(frontier.owned);
  r.npcs.push(...desks.map((d) => d.npc));
  const npc = r.npcs.find((n) => n.site === capital.site && n.kind === 'recruiter');
  g.p.set(npc.x, 0, npc.z + 1.8);
  g.interact();
  assert.equal(r.hire(name), '');
  g.waypoint = { x: 35, z: 24, name: '路标' };
  const old = JSON.parse(codec.encode());
  for (const u of old.army.allies) delete u.fieldPost;
  codec.apply(old);
  assert(officer().following && r.duty(officer()).includes('随行'));
  assert(r.orderOfficer('卫青', { town: 0 }), 'unhired officer accepted orders');
  console.log('OK pre-order saves, recruitment and eligibility');

  issue({ town: 0 });
  assert(!officer().following && !r.garrison(capital).includes(officer()));
  const start = officer().pos.clone();
  step(2);
  assert(dist(start, officer().pos) > 2);
  const field = { x: 41, z: -32 };
  issue(field);
  assert(dist(field, r.officerGoal(officer())) < 0.1);
  for (const invalid of [{ town: 99 }, { x: NaN, z: 2 }, { x: 0 }, { x: 1000, z: -500 }]) {
    assert(r.orderOfficer(name, invalid), 'invalid destination accepted');
    assert(dist(field, r.officerGoal(officer())) < 0.1, 'failed order displaced a valid one');
  }
  step(2);
  reload();
  const malformed = JSON.parse(codec.encode());
  savedOfficer(malformed).march.points.at(-1).x = 999;
  assert(!codec.valid(malformed), 'off-map destination accepted from imported save');
  step(16);
  assert(dist(officer().pos, field) < 0.8 && !officer().following);
  reload();
  const held = officer().pos.clone();
  step(3);
  assert(dist(held, officer().pos) < 0.1 && officer().speed === 0);
  assert(dist(field, r.officerGoal(officer())) < 0.1);
  assert.equal(g.waypoint.name, '路标');
  const forged = JSON.parse(codec.encode());
  forged.army.allies[0].fieldPost = field;
  assert(!codec.valid(forged), 'ordinary soldier accepted a field order');
  console.log('OK redirect to field, bad orders, saved march, steady guard and intact navigation');

  r.trackOfficer(name);
  issue({ town: 0 });
  step(4);
  reload();
  step(23);
  stationed(frontier);
  assert.equal(g.waypoint.officer, name);
  assert.equal(dist(g.waypoint, officer().pos), 0);
  g.realm.coins = 3000;
  a.orderTroops(4);
  assert(a.followers > 0 && !officer().following, 'capital summons affected a frontier officer');
  a.orderTroops(3);
  issue({ town: 'capital' });
  assert(!r.garrison(frontier).includes(officer()));
  step(27);
  stationed(capital);
  reload();
  stationed(capital);
  console.log('OK two-way city transfer, wall detour, live tracking, local summons and garrison reload');

  issue(field);
  step(3);
  issue({ follow: true });
  assert(officer().following && !r.officerGoal(officer()));
  assert(r.duty(officer()).includes('随行'));
  step(10);
  assert(dist(officer().pos, g.p) < 8, 'recalled officer did not rejoin the player');
  issue({ town: 0 });
  step(1);
  kill(officer());
  assert(r.orderOfficer(name, field), 'fallen commander accepted orders');
  step(5);
  assert(officer() && !officer().health && !g.waypoint && r.duty(officer()).includes('休养'));
  assert(codec.decode(codec.pack(codec.encode())));
  console.log('OK return to escort, interruption by injury, tracking cleanup and post-battle save');

  // Start again with an enemy banner. A commander sent to attack must not
  // enter the city's garrison until control actually changes hands.
  codec.apply(beforeCapture);
  while (g.history.bc > 129) g.history.advanceToEvent();
  r.coins = 500;
  g.p.set(npc.x, 0, npc.z + 1.8);
  g.interact();
  for (const general of [name, '卫青']) assert.equal(r.hire(general), '');
  for (const e of g.enemies) if (e.camp === 0) kill(e);
  assert.equal(r.orderOfficer('卫青', field), '');
  issue({ town: 0 });
  step(5);
  reload();
  const second = r.hired.get('卫青');
  for (let i = 0; i < 24 && !frontier.owned; i++) {
    assert.notEqual(officer().base, 0, 'officer joined the enemy garrison');
    step(1);
  }
  step(3);
  assert(frontier.owned, 'officer did not secure the undefended town');
  stationed(frontier);
  assert(dist(second.pos, field) < 0.8 && !second.following);
  assert.equal(r.orderOfficer('卫青', { town: 'capital' }), '');
  assert(codec.decode(codec.pack(codec.encode())), 'could not save a return to the original base');
  step(16);
  assert(r.garrison(capital).includes(second));
  stationed(frontier);
  console.log('OK independent simultaneous orders, enemy town capture and return from the field');
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
