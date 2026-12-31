// Real movement, five passes, timing, damage, rewards and save restoration.
const assert = require('node:assert/strict');
const { Scene } = require('three');

async function main() {
  const { createBattle } = await import('./battle.js');
  const { addPostObstacles } = await import('./posts.js');
  const { createSaveData } = await import('./save.js');
  const { decide, ideal, half, side, windowSize } = await import('./duel.js');
  const strike = (offset = 0) => ({ action: 'strike', offset });
  const dt = 1 / 60;
  const pos = (u) => u.pos || u.p;
  const ignore = () => {};

  assert.equal(windowSize, 0.15);
  for (const offset of [-.15,0,.15]) assert.equal(decide(strike(offset)).winner,0);
  for (const input of [null, strike(-.151), strike(.151)]) assert.equal(decide(input).winner,1);

  for (const sign of [-1,1]) {
    assert.equal(decide(strike(sign*.05)).reason,'正中金线');
    assert.equal(decide(strike(sign*.051)).reason,'突刺命中');
  }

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
    function charge(n, action, losses, save = false) {
      until(() => state()?.stage === 'pass' && state().round === n);
      const initial = pos(mine()).clone(), hp = health();
      assert(Math.abs(initial.distanceTo(foe().pos) - 2 * Math.hypot(half, side)) < 0.06);
      assert(!d.input('guard'));
      if (action) {
        until(() => state().t >= ideal + action.offset);
        assert(d.input(action.action));
        assert(!d.input('strike'), 'second action accepted');

        if (save) reload();
      }
      until(() => !!state()?.result);
      assert(!d.input('guard'));
      assert.deepEqual(health(), hp.map((v, i) => Math.max(0, v - losses[i])));
      if (!mine().health || !foe().health) return;
      if (save) reload();
      until(() => state().stage !== 'pass');
      assert.equal(state().stage, n === 5 ? 'finish' : 'turn');
      assert(pos(mine()).distanceTo(initial) > 2 * half - 0.1);
      assert(foe().pos.distanceTo(initial) < 2 * side + 0.1, 'riders did not cross');
      assert.deepEqual(health(), hp.map((v, i) => v - losses[i]), 'double hit');
    }
    return { g, d, foe, mine, state, until, start, reload, charge, codec };
  }

  {
    const {g,start,charge,state,reload,until,foe}=fixture();
    start();
    reload();
    charge(1,strike(),[0,145],true);
    charge(2,strike(-.32),[25,0]);
    charge(3,strike(.10),[0,106]);
    charge(4,null,[25,0]);
    reload();
    charge(5,strike(),[0,foe().health]);
    assert.deepEqual(state().score,[3,2]);
    until(()=>!state());
    assert.equal(g.playerKills,1);
    assert.equal(foe().health,0);
    console.log('OK full-health commander defeated in five passes, save and reload');
  }
  {
    const {start,charge,state,until,reload,foe}=fixture('卫青');
    start();
    charge(1,null,[140,0]);
    charge(2,strike(.32),[140,0]);
    charge(3,strike(),[0,145]);
    charge(4,strike(-.32),[140,0]);
    charge(5,strike(),[0,145]);
    assert.deepEqual(state().score,[2,3]);
    reload();
    until(()=>!state());
    assert(foe().health);
    console.log('OK two wins do not execute the rival');
  }
  {
    const {start,charge,until,foe}=fixture('卫青');
    start();
    for(let i=1;i<=3;i++)charge(i,strike(),[0,145]);
    charge(4,null,[140,0]);
    charge(5,null,[140,foe().health]);
    until(()=>!foe().health);
  }
  for (const name of ['player', '李广']) {
    const { g, foe, charge, state, start, until, codec } = fixture(name);
    const cash = g.realm.coins, fame = g.court.prestige, personal = name === 'player';
    foe().health = 1;
    start();
    charge(1, strike(), [0, 1]);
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
    charge(1, null, [1, 0]);
    until(() => !state());
    assert(!rider.dueling && !opponent.dueling);
    assert.equal(g.kills, 0);
    if (name === 'player') {
      assert(g.dead && !g.ride);
      const fallen = g.p.clone();
      until(() => !g.dead);
      assert(g.p.distanceTo(fallen)<0.001);
      assert.equal(g.health, 125);
    } else {
      assert(mine()===rider&&!mine().health&&g.army.allies.includes(rider));
      assert.equal(g.health,125);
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
