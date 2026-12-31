// CPU-only battle tests. Use the actual recruitment desks, supplies and collision resolver.
const assert = require('node:assert/strict');
const { Scene } = require('three');

async function main() {
  const { createBattle } = await import('./battle.js');
  const { addPostObstacles } = await import('./posts.js');
  const { populate } = await import('./supplies.js');
  const { createSaveData } = await import('./save.js');
  const { watchRoute } = await import('./stations.js');
  const level = { obstacles: [], things: [] };
  populate(new Scene(), level.things, [], (x, z, w, d, h) =>
    level.obstacles.push({ x, z, w: w / 2, d: d / 2, h }),
  );
  const posts = addPostObstacles(level);
  function setup() {
    for (const { npc, block } of posts) {
      block.disabled = npc.site.id !== 'capital';
      block.h = block.disabled ? -1 : 3.14;
    }
    const g = createBattle(
      new Scene(),
      level,
      { play() {} },
      () => {},
      () => {},
    );
    const a = g.army,
      r = g.realm;
    g.history.setRate(0);
    r.coins = 4000;
    r.npcs.push(...posts.map((p) => p.npc));
    function step(seconds) {
      for (let i = 0; i < Math.round(60 * seconds); i++) g.move(1 / 60, {});
    }
    function capture(town) {
      // Each simulated capture starts a separate assault at full strength.
      g.health = 100;
      for (const u of g.enemies) if (u.health && u.camp === town.id) a.damage(u, 10000, u.yaw);
      g.p.set(town.site.x, 0, town.site.z);
      for (let i = 0; i < 360 && !town.owned; i++) g.move(1 / 60, {});
      assert(town.owned, town.site.name + ' not captured');
      for (const { block, npc } of posts)
        if (npc.site === town.site) {
          block.h = 3.14;
          block.disabled = false;
        }
      return checkWatch(a, r, town);
    }
    function talk(town) {
      const npc = r.npcs.find((n) => n.site === town.site && n.kind === 'recruiter');
      g.p.set(npc.x, 0, npc.z + 1.8);
      g.interact();
      assert.equal(r.npc, npc);
      assert(r.ready('recruiter'));
    }
    function recruit(n) {
      for (let i = 0; i < n; i++) assert.equal(r.recruit(r.home().id==='capital'?['spear','horse','shield','bow'][i%4]:r.home().training), '');
    }
    function contracts() {
      return a.allies.filter((u) => u.contract);
    }
    function stationed(town, team) {
      assert(team.length);
      const places = team.map((u) => u.pos.clone());
      for (let frame = 0; frame < 240; frame++) {
        if (frame % 6 === 0) {
          const here = r.garrison(town);
          for (const [i, u] of team.entries()) {
            const label = town.site.name + ' ' + u.i + ' ' + u.kind;
            assert(here.includes(u) && !u.following && !u.march, label + ' left its garrison');
            assert(u.pos.distanceTo(u.home) < 0.55, label + ' missed its post');
            assert.equal(u.mode, 'idle', label + ' did not stop');
            assert.equal(u.speed, 0, label + ' still animating a stride');
            assert(u.pos.distanceTo(places[i]) < 0.01, label + ' drifting');
            for (const v of here) {
              if (u === v) continue;
              const gap = 0.96 + 0.3 * Number(u.kind === 'horse') + 0.3 * Number(v.kind === 'horse');
              assert(u.pos.distanceTo(v.pos) >= gap, label + ' crowded by ' + v.i);
            }
          }
        }
        g.move(1 / 60, {});
      }
    }
    return { g, a, r, step, capture, talk, recruit, contracts, stationed };
  }

  function checkWatch(a, r, town) {
    const watch = a.allies.filter((u) => u.watch && u.base === town.id);
    assert.deepEqual(watch.map((u) => u.watch).sort(), [1, 2, 3, 4], town.site.name);
    assert(watch.every((u) => u.health && !u.march && !u.following && !u.contract));
    assert.equal(r.garrison(town).length, 0, 'a captured town should start with no garrison');
    assert.equal(r.available(town).length, 0);
    assert(r.issue(town), 'watchmen should refuse a local summons');
    assert(r.dispatch(town.id, 'capital', 1), 'watchmen should not be transferable');
    return watch;
  }

  // Advance only the army to keep strategy and new drills out of the way.
  function checkRoutes(g, a, sentries) {
    const seen = sentries.map(() => new Set());
    const paused = new Set();
    for (let i = 0; i < 70 * 60; i++) {
      g.time += 1 / 60;
      a.step(1 / 60);
      sentries.forEach((u, j) => {
        seen[j].add(u.beat);
        if (u.lookUntil > g.time && u.speed === 0) paused.add(u);
      });
    }
    sentries.forEach((u, j) => {
      assert.equal(seen[j].size, watchRoute(u).length, 'incomplete route for sentry ' + u.i);
      assert(paused.has(u), 'no lookout pause for sentry ' + u.i);
    });
  }

  {
    const { g, a, r } = setup();
    g.p.set(40, 0, -80);
    const sentries = g.enemies.filter((u) => u.watch);
    const towns = r.list.filter((t) => !t.owned);
    for (const town of towns) {
      const watch = sentries.filter((u) => u.camp === town.id);
      assert.deepEqual(watch.map((u) => u.watch).sort(), [1, 2]);
      assert(watch.every((u) => !r.available(town).includes(u)));
    }
    checkRoutes(g, a, sentries);
    console.log('OK two sentries at each of fourteen outposts complete their routes and pause on lookout');
  }

  {
    const { g, a, r, step, capture, talk, recruit, contracts } = setup();
    const towns = r.list.filter((t) => !t.owned);
    // Capturing fourteen settlements takes longer than one spear drill.
    for (const town of towns) {
      for(const other of towns)other.drill=0;
      const watch = capture(town);
      for (const u of watch) a.toggle(u);
      assert(watch.every((u) => !u.following), 'an individual watchman accepted an order to follow');
    }
    assert.equal(a.allies.filter((u) => u.watch).length, 76);
    assert.equal(a.alive, a.allies.filter((u) => u.health && !u.watch).length);
    const codec = createSaveData(g);
    // Older saves have only two assigned routes. Reload twice to detect duplicate staff.
    const old = JSON.parse(codec.encode());
    old.army.allies = old.army.allies.filter((u) => !u.watch || u.watch <= 2);
    old.realm.hired = old.army.allies.flatMap((u,i) => u.officer ? [i] : []);
    codec.apply(old);
    for (const town of towns) checkWatch(a, r, town);
    codec.apply(JSON.parse(codec.encode()));
    assert.equal(a.alive, a.allies.filter((u) => u.health && !u.watch).length);
    checkRoutes(g, a, towns.flatMap((town) => checkWatch(a, r, town)));
    console.log('OK all nineteen towns, four sentries each, empty garrisons and two-sentry save upgrade');

    // Ready each class immediately to verify that none of the 24 watch posts
    // take a local drill slot or count against the paid recruitment allowance.
    for (let i = 0; i < 10; i++) {
      for (const town of towns) town.drill = 1;
      step(0.3);
    }
    for (const town of towns) assert.equal(r.garrison(town).length, 10);
    talk(towns[0]);
    recruit(10);
    talk(towns[1]);recruit(5);talk(towns[2]);recruit(2);talk(towns[0]);
    assert.equal(contracts().length, 17);
    assert.equal(r.garrison(towns[0]).length, 20);
    assert(r.recruit('spear'));
    assert(codec.valid(JSON.parse(codec.encode())));
    console.log('OK regional drill and paid troops alongside permanent sentries');
  }

  {
    const { g, a, r, step, capture } = setup();
    const town = r.towns[0];
    const fallen = capture(town)[3];
    a.damage(fallen, 10000, fallen.yaw);
    const codec = createSaveData(g);
    codec.apply(JSON.parse(codec.encode()));
    const watch = () => a.allies.filter((u) => u.base === town.id && u.watch);
    assert.equal(watch().length, 4);
    assert.equal(watch().filter((u) => u.health).length, 3);
    assert(!r.train(town.id, 'horse'));
    step(59);
    assert.equal(watch().filter((u) => u.health).length, 3);
    // Separate watch replacement from the now mandatory 60-second spear drill.
    town.drill = 0;
    step(2);
    const restored = checkWatch(a, r, town);
    assert(!restored.some((u) => u.i === fallen.i));
    console.log('OK reload preserves the sixty-second watch replacement delay');
  }

  {
    const { g, a, r, step, capture } = setup();
    const town = r.towns[0];
    const original = capture(town);
    g.p.set(0, 0, 10);
    for (const u of original) a.damage(u, 10000, u.yaw);
    const enemy = g.enemies.find((u) => u.camp === town.id && !u.patrol && !u.watch && u.kind === 'spear');
    enemy.health = enemy.maxHP;
    enemy.mode = 'idle';
    enemy.pos.set(town.site.x, 0, town.site.z);
    step(11);
    assert(!town.owned, 'the enemy could not retake an undefended town');
    assert(!a.allies.some((u) => u.watch && u.base===town.id));
    capture(town);
    assert.equal(a.allies.filter((u) => u.watch && u.base===town.id).length, 4);
    console.log('OK a lost town retires its sentries and receives four new ones on recapture');
  }

  {
    const { g, a, r, step, talk, recruit, contracts, stationed } = setup();
    const city = r.towns.capital;
    talk(city);
    a.toggle(a.allies.find(u => u.kind === 'horse' && !u.watch));
    a.orderTroops(1);
    recruit(39);
    assert.equal(contracts().length, 39);
    assert.equal(r.strength(city).room,1);
    step(1);
    assert.equal(a.followers, 1, 'new recruits were automatically enlisted in the current expedition');
    assert.equal(a.order, 'charge');
    assert(contracts().every((u) => r.available(city).includes(u)));
    a.orderTroops(3);
    a.orderTroops(1);
    assert.equal(a.followers, 0, 'an empty charge order should not conscript the garrison');
    assert.equal(a.order, 'hold');
    step(5);
    stationed(city, contracts());
    const soldier = contracts()[0];
    g.p.copy(soldier.pos);
    g.p.z += 1.5;
    for (const follow of [true, false]) {
      a.select(soldier);
      g.interact();
      assert.equal(soldier.following, follow, 'E should toggle a selected recruit');
    }
    g.p.set(0, 0, -7);
    a.orderTroops(4);
    assert(contracts().every((u) => u.following));
    step(4);
    a.orderTroops(3);
    step(15);
    stationed(city, contracts());
    console.log('OK full paid roster, active charge unchanged, E, F and return to separate posts');

    // Older saves assigned the same five positions to every batch of paid recruits.
    const save = createSaveData(g);
    const old = JSON.parse(save.encode());
    old.army.allies
      .filter((u) => u.contract)
      .forEach((u, i) => {
        u.home = u.pos = [((i % 5) - 2) * 1.7, 0, 14.7];
        u.mode = 'walk';
        u.speed = 3.7;
      });
    save.apply(old);
    step(15);
    assert.equal(contracts().length, 39);
    stationed(city, contracts());
    console.log('OK old save with overlapping positions settles into separate posts');
  }

  {
    const { g, a, r, step, capture, talk, recruit } = setup();
    const capital = r.towns.capital,
      frontier = r.towns[0],
      enemy = r.towns[1];
    const watch = capture(frontier);
    talk(frontier);
    recruit(3);
    frontier.drill = 1;
    step(0.3);
    const locals = r.garrison(frontier);
    assert.equal(locals.length, 4);
    assert.equal(r.dispatch(capital.id, frontier.id, 3), '');
    const relief = a.allies.filter((u) => u.march?.to === frontier.id);
    assert.equal(relief.length, 3);
    const reserve = r.garrison(capital);
    assert(reserve.length > 1);
    function expectFollowers(expected) {
      assert.equal(a.followers, expected.length);
      for (const u of a.allies)
        assert.equal(u.following, expected.includes(u), 'wrong follow state for soldier ' + u.i);
      assert(relief.every((u) => u.march?.to === frontier.id), 'a summons interrupted a march');
      assert(watch.every((u) => !u.march && !u.following), 'a summons removed a sentry');
    }
    g.p.set(capital.site.x, 0, capital.site.z);
    a.orderTroops(4);
    expectFollowers(reserve);
    assert.deepEqual(r.garrison(frontier), locals);

    a.orderTroops(1);
    assert.equal(a.order, 'charge');
    // No eligible local troops, no nearby city, and an enemy city respectively.
    for (const site of [capital.site, { x: 300, z: 60 }, enemy.site]) {
      g.p.set(site.x, 0, site.z);
      a.orderTroops(4);
      expectFollowers(reserve);
      assert.equal(a.order, 'charge', 'an empty summons cancelled the active charge');
    }
    g.p.set(frontier.site.x, 0, frontier.site.z);
    a.orderTroops(4);
    expectFollowers([...reserve, ...locals]);

    // One member of the capital escort is still far from home after the recall.
    // Neither its posting alone nor proximity to another city makes it available.
    reserve[0].pos.copy(g.p);
    a.orderTroops(3);
    a.orderTroops(4);
    expectFollowers(locals);
    g.p.set(capital.site.x, 0, capital.site.z);
    a.orderTroops(4);
    expectFollowers([...reserve.slice(1), ...locals]);
    console.log('OK F gathers only present local troops and preserves escorts, marches and sentries');
  }

  {
    const { g, a, r, step, capture, talk, recruit, contracts, stationed } = setup();
    const town = r.towns[0];
    const invader = g.enemies.find((u) => u.camp === town.id && u.kind === 'spear' && !u.patrol);
    const watch = capture(town);
    talk(town);
    recruit(4);
    assert.equal(a.followers, 0);
    assert.equal(a.order, 'hold');
    for (const kind of ['spear', 'horse', 'bow']) {
      assert.equal(r.train(town.id, kind),kind===town.training);
      town.drill = 1;
      step(0.3);
    }
    assert.equal(town.trained, 3);
    const locals = a.allies.filter((u) => u.contract || u.origin === town.id);
    assert.equal(locals.length, 7);
    assert.equal(r.issue(town), '');
    assert(locals.every((u) => u.following));
    assert(watch.every((u) => !u.following));
    step(2);
    recruit(9);
    assert.equal(a.followers, 7, 'a previous local summons must not cover future recruits');
    a.orderTroops(3);
    assert(r.dispatch('capital',town.id,5));
    assert.equal(r.dispatch('capital', town.id, 4), '');
    const relief = a.allies.filter((u) => u.march?.to === town.id);
    assert.equal(relief.length, 4);
    const beats = watch.map((u) => u.beat);
    const moved = new Set();
    for (let i = 0; i < 24; i++) {
      step(1);
      watch.forEach((u, j) => {
        if (u.beat !== beats[j]) moved.add(u);
      });
    }
    assert.equal(moved.size, 4, 'reinforcements blocked a patrol route');
    const guards = [...locals, ...contracts().slice(4), ...relief];
    stationed(town, guards);
    console.log('OK mixed local training, local summons, late recruits and four reinforcements');

    invader.health = invader.maxHP;
    invader.mode = 'idle';
    invader.stun = g.time + 4;
    invader.pos.copy(contracts()[0].pos);
    invader.pos.z += 7;
    step(1);
    assert(
      guards.some((u) => u.pos.distanceTo(u.home) > 1),
      'defenders did not intercept the enemy',
    );
    a.damage(invader, 10000, invader.yaw);
    step(9);
    stationed(town, guards);
    console.log('OK local defenders intercept an enemy, then stop at individual posts');

    const codec = createSaveData(g);
    const snapshot = JSON.parse(codec.encode());
    codec.apply(snapshot);
    const patrols = a.allies.filter((u) => u.watch && u.base===town.id);
    assert.equal(patrols.length, 4);
    for (const [i, u] of patrols.entries()) {
      assert.equal(u.watch, watch[i].watch);
      assert.equal(u.beat, watch[i].beat);
      assert.equal(u.lookUntil, watch[i].lookUntil);
      assert(u.pos.equals(watch[i].pos));
    }
    a.orderTroops(4);
    assert(patrols.every((u) => !u.following && !u.march));
    a.orderTroops(3);
    const w = patrols[0];
    const next = watchRoute(w)[w.beat];
    g.p.set(next.x, 0, next.z);
    const beat = w.beat;
    for (let i = 0; i < 18 && w.beat === beat; i++) step(1);
    assert.notEqual(w.beat, beat, 'the player blocking a checkpoint should not stop the whole patrol');
    console.log('OK city watch survives reload, ignores army orders and passes an occupied checkpoint');
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
