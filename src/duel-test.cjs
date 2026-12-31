// CPU-only. Use real movement, army, reward and save code. Script only the
// rival's precommitted move, so assertions are independent of the random seed.
const assert = require('node:assert/strict');
const { Scene } = require('three');

async function main() {
  const { createBattle } = await import('./battle.js');
  const { addPostObstacles } = await import('./posts.js');
  const { createSaveData } = await import('./save.js');
  const { scaledDamage } = await import('./army.js');
  const { decide, ideal, half, side, windowSize, tie } = await import('./duel.js');
  const strike = (offset = 0) => ({ action: 'strike', offset });
  const guard = (offset = 0) => ({ action: 'guard', offset });
  const dt = 1 / 60;
  const pos = (u) => u.pos || u.p;
  const ignore = () => {};

  assert.equal(windowSize, 0.25);
  assert.equal(tie, 0.045);
  for (const [a, b, winner, factor] of [
    [strike(), null, 0, 2],
    [strike(-0.25), null, 0, 2],
    [strike(0.25), guard(0.251), 0, 2],
    [strike(-0.251), null, -1, 0],
    [strike(0.251), guard(), -1, 0],
    [strike(-0.21), guard(0.25), 1, 0.5],
    [guard(-0.25), strike(0.15), 0, 0.5],
    [guard(-0.251), strike(0.23), 1, 2],
    [guard(), guard(), -1, 0],
    [null, null, -1, 0],
    [strike(-0.1), strike(0.1), -1, 0],
    [strike(0.2), strike(-0.155), -1, 0],
    [strike(0.2), strike(-0.154), 1, 2],
    [strike(0.03), strike(-0.21), 0, 2],
  ]) {
    const result = decide(a, b), reverse = decide(b, a);
    assert.equal(result.winner, winner);
    assert.equal(result.factor, factor);
    assert.equal(reverse.winner, winner < 0 ? -1 : 1 - winner);
    assert.equal(reverse.factor, factor);
  }
  console.log('OK symmetric decisions, timing edges, attack, parry, ties and misses');

  function fixture(name = 'player') {
    const level = { obstacles: [], things: [] };
    const desks = addPostObstacles(level);
    const g = createBattle(new Scene(), level, { play: ignore }, ignore, ignore);
    const d = g.duel, r = g.realm, codec = createSaveData(g);
    const mine = () => name === 'player' ? g : r.hired.get(name);
    const foe = () => g.enemies.find((u) => u.kind === 'boss' && u.camp === 0);
    const state = () => d.state;
    const health = () => [mine().health, foe().health];
    function until(done, seconds = 10) {
      for (let i = 0; i < seconds * 60 && !done(); i++) {
        const before = state()?.pair.map((u) => pos(u).clone());
        g.move(dt, {});
        if (before && state() && state().pair.every((u) => u.health)) {
          for (const [j, u] of state().pair.entries())
            assert(pos(u).distanceTo(before[j]) < 0.24, 'a rider teleported');
          if (g.dueling) assert(g.horse.root.position.equals(g.p));
        }
      }
      assert(done(), 'timed out in ' + state()?.stage);
    }
    g.history.setRate(0);
    assert(!d.enemy() && d.start(name));
    if (name === 'player') {
      g.interact();
      until(() => g.ride && !g.transfer);
      g.p.set(200, 0, 40);
      g.horse.root.position.copy(g.p);
    } else {
      while (g.history.bc > 129) g.history.advanceToEvent();
      r.npcs.push(...desks.map((d) => d.npc));
      const desk = r.npcs.find((n) => n.kind === 'recruiter' && n.site.id === 'capital');
      g.p.set(desk.x, 0, desk.z + 1.7);
      g.interact();
      r.coins = 900;
      assert.equal(r.hire(name), '');
      g.p.set(221, 0, 40);
      mine().pos.set(200, 0, 40);
    }
    foe().pos.set(200, 0, 10);
    assert.equal(d.enemy(), foe());
    if (!g.ride) assert(d.start('player'), 'player challenged while dismounted');
    assert(d.start('未招募'));
    assert(d.choices().includes(mine()));
    g.court.refresh();

    function start() {
      assert.equal(d.start(name), '');
      assert(d.start(name), 'started a second duel');
      assert(!d.input('strike'));
      assert(mine().dueling && foe().dueling);
      const old = health();
      g.army.damage(foe(), 9999, 0);
      if (mine() !== g) {
        g.army.damage(mine(), 9999, 0);
        assert(r.orderOfficer(name, { town: 'capital' }), 'a duelist was reassigned');
      }
      assert.deepEqual(health(), old, 'outside damage reached a duelist');
    }
    function reload() {
      const before = d.snapshot(), hp = health();
      const data = codec.decode(codec.pack(codec.encode()));
      assert(data?.duel);
      assert.deepEqual(data.duel, before);
      for (const bad of [{ camp: -5 }, { who: '无此将' }, { round: 9 }, { t: -1 },
                         { mine: { action: 'other', offset: 0 } }])
        assert(!codec.valid({ ...data, duel: { ...data.duel, ...bad } }));
      codec.apply(data);
      assert.deepEqual(d.snapshot(), before);
      assert.deepEqual(health(), hp);
      assert(state().pair[0] === mine() && state().pair[1] === foe(), 'stale unit reference');
      assert(mine().dueling && foe().dueling);
    }
    function charge(n, action, rival, losses, save = false) {
      until(() => state()?.stage === 'pass' && state().round === n);
      const initial = pos(mine()).clone(), hp = health();
      assert(Math.abs(initial.distanceTo(foe().pos) - 2 * Math.hypot(half, side)) < 0.06);
      state().theirs = { ...rival };
      if (action) {
        until(() => state().t >= ideal + action.offset);
        assert(d.input(action.action));
        assert(!d.input('strike'), 'second action accepted');
        assert.deepEqual(state().theirs, rival);
        if (save) reload();
      }
      until(() => !!state()?.result);
      assert(!d.input('guard'));
      assert.deepEqual(health(), hp.map((v, i) => Math.max(0, v - losses[i])));
      if (!mine().health || !foe().health) return;
      if (save) reload();
      until(() => state().stage !== 'pass');
      assert.equal(state().stage, n === 3 ? 'finish' : 'turn');
      assert(pos(mine()).distanceTo(initial) > 2 * half - 0.1);
      assert(foe().pos.distanceTo(initial) < 2 * side + 0.1, 'riders did not cross');
      assert.deepEqual(health(), hp.map((v, i) => v - losses[i]), 'double hit');
    }
    return { g, d, foe, mine, state, until, start, reload, charge, codec };
  }

  const enemyVsPlayer = scaledDamage(28 * 1.4 * 0.78, 'front');
  {
    const { g, d, foe, start, reload, charge, state, until, codec } = fixture();
    // Measure an ordinary frontal mounted thrust, excluding random blocking.
    const enemy = foe();
    enemy.guardAt = g.time + 3;
    const base = g.army.damage(enemy, 63, enemy.yaw + Math.PI);
    assert.equal(base, scaledDamage(63, 'front', true));
    enemy.health = enemy.maxHP;
    const legacy = codec.snapshot();
    delete legacy.duel;
    assert(codec.valid(legacy));
    start();
    reload();
    charge(1, strike(), strike(0.3), [0, 2 * base], true);
    reload();
    charge(2, guard(), strike(), [0, Math.round(enemyVsPlayer / 2)]);
    charge(3, strike(), guard(), [Math.round(base / 2), 0]);
    assert.deepEqual(state().score, [2, 1]);
    reload();
    until(() => !state());
    assert(g.ride && !g.dueling && !foe().dueling && d.cooldown > 0);
    assert(d.start(), 'no delay between duels');
    assert.match(g.realm.news[0].message, /2 比 1/);
    codec.apply(legacy);
    assert(!state());
    console.log('OK player, three passes, real damage, both parries, saved formation, pass, turn and finish');
  }
  {
    const { g, d, mine, start, reload, charge, state, until } = fixture('卫青');
    const spectator = g.p.clone();
    const base = scaledDamage(26 * g.army.weapon(mine()), 'front');
    const incoming = scaledDamage(44 * 1.4 * 0.86, 'front');
    start();
    charge(1, strike(), strike(-0.02), [0, 0]);
    charge(2, strike(0.03), strike(-0.2), [0, 2 * base], true);
    charge(3, strike(-0.2), strike(0.02), [2 * incoming, 0]);
    assert.deepEqual(state().score, [1, 1]);
    reload();
    until(() => !d.state);
    assert(g.p.equals(spectator) && !mine().dueling && mine().following);
    assert.match(g.realm.news[0].message, /平局/);
    console.log('OK Wei Qing rode in both directions, timing wins, losses, ties and spectator continuity');
  }
  {
    const { start, state, charge } = fixture();
    start();
    charge(1, guard(), guard(), [0, 0]);
    charge(2, strike(-0.32), strike(0.3), [0, 0]);
    charge(3, guard(0.31), strike(), [2 * enemyVsPlayer, 0]);
    assert.deepEqual(state().score, [0, 1]);
    console.log('OK two guards, early miss and late guard in actual passes');
  }
  for (const name of ['player', '李广']) {
    const { g, foe, charge, state, start, until, codec } = fixture(name);
    const cash = g.realm.coins, fame = g.court.prestige, personal = name === 'player';
    foe().health = 1;
    start();
    charge(1, personal ? strike() : guard(), strike(0.2), [0, 1]);
    until(() => !state());
    g.court.refresh();
    assert.equal(g.kills, 1);
    assert.equal(g.playerKills, +personal);
    assert.equal(g.realm.coins - cash, personal ? 95 : 47);
    assert.equal(g.court.prestige - fame, personal ? 5 : 1);
    assert(foe().respawn > g.time);
    assert(codec.decode(codec.pack(codec.encode())));
    console.log('OK enemy death, reward, prestige and respawn for', name);
  }
  for (const name of ['player', '卫青']) {
    const { g, mine, foe, charge, state, start, until, codec } = fixture(name);
    const rider = mine(), opponent = foe();
    rider.health = 1;
    start();
    charge(1, null, strike(), [1, 0]);
    until(() => !state());
    assert(!rider.dueling && !opponent.dueling);
    assert.equal(g.kills, 0);
    if (name === 'player') {
      assert(g.dead && !g.ride);
      until(() => !g.dead);
      assert.equal(g.health, 100);
    } else {
      assert(mine()===rider&&!mine().health&&g.army.allies.includes(rider));
      assert.equal(g.health,100);
      assert(mine().respawn>g.time+175);
      g.time=mine().respawn+0.5;g.realm.step();
      assert.equal(mine().base,'capital');
      assert.equal(mine().health,mine().maxHP);
    }
    assert(codec.decode(codec.pack(codec.encode())));
    console.log('OK defeat, release and recovery for', name);
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
