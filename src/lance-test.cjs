const assert = require('node:assert/strict');
const { Scene } = require('three');

(async () => {
  const { createBattle } = await import('./battle.js');
  const { createSaveData } = await import('./save.js');
  const noop = () => {};
  function world() {
    const g = createBattle(new Scene(), { things: [], obstacles: [] }, { play: noop }, noop, noop);
    g.history.setRate(0);
    return g;
  }
  function ride(kind, key) {
    const g = world();
    g.p.set(300, 0, 60);
    g.ride = true;
    g.horse.root.position.copy(g.p);
    g.horse.root.rotation.y = g.facing;
    g.gear.kind = kind;
    const step = (k, frames = 1) => {
      for (let i = 0; i < frames; i++) g.move(1 / 60, k);
    };
    step(key);
    assert(!g.charging);
    step(key, 44);
    if (kind !== 'spear') {
      assert(!g.charging);
      assert.equal(g.guard, kind === 'sword');
      assert.equal(g.gear.aim, kind !== 'sword');
      return;
    }
    assert(g.charging && !g.guard && g.speed > 10 && g.energy < 100);
    const run = [g.speed, g.p.z, g.energy];
    step({});
    assert(!g.charging && !g.guard);
    step({ primary: true }, 24);
    assert(g.windup);
    step({ alt: true, primary: true }, 35);
    assert(!g.windup && g.charging && !g.guard && !g.attack);
    step({ alt: true, Space: true });
    assert(!g.charging && !g.guard);
    return run;
  }
  assert.deepEqual(ride('spear', { alt: true }), ride('spear', { KeyK: true }));
  for (const kind of ['sword','bow','crossbow']) ride(kind, { alt: true });
  console.log('OK mounted right button, charge timing, cancellation, braking, shield and aim');

  const g = world(), r = g.realm, codec = createSaveData(g);
  const posts = [['程不识',13,'定襄'],['李蔡',12,'代郡'],['韩安国',9,'雒阳']];
  assert.equal(r.coins, 180);
  assert.equal(r.hired.size, posts.length);
  for (const [name,id,city] of posts) {
    const u = r.hired.get(name), t = r.towns[id];
    assert.equal(r.duty(u), '驻守' + city);
    assert.equal(u.base, id);
    assert(u.officer && u.health && !u.march && !u.following && !u.watch);
    assert(r.garrison(t).includes(u) && !r.available(t).includes(u));
    assert(Math.hypot(u.pos.x-t.site.x, u.pos.z-t.site.z) < 35);
    assert(!r.eligible(r.roster().find(o => o.name === name)));
  }
  const opening = JSON.parse(codec.encode());
  assert.equal(r.orderOfficer('李蔡', {town: 'capital'}), '');
  assert.equal(r.orderOfficer('程不识', {follow: true}), '');
  g.army.damage(r.hired.get('韩安国'), 99999, 0);
  codec.apply(JSON.parse(codec.encode()));
  assert.equal(r.hired.get('李蔡').march.to, 'capital');
  assert(r.hired.get('程不识').following);
  assert.match(r.duty(r.hired.get('韩安国')), /长安休养/);
  const legacy = JSON.parse(JSON.stringify(opening));
  legacy.army.allies = legacy.army.allies.filter(u => !u.officer);
  legacy.realm.hired = [];
  codec.apply(legacy);
  assert.equal(r.hired.size, 0);
  assert.equal(r.wages().amount, 28);
  assert(posts.every(([name]) => r.eligible(r.roster().find(o => o.name === name))));
  codec.apply(opening);
  codec.apply(JSON.parse(codec.encode()));
  assert.equal(g.army.allies.filter(u => u.officer).length, 3);
  assert.equal(r.wages().amount, 37);
  console.log('OK starting posts, dispatch, recall, injury, legacy saves, new game and reload');
})().catch(e => { console.error(e); process.exitCode = 1; });
