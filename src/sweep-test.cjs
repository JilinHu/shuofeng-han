// Hold and release through the same simulation inputs as the mouse. Freeze AI
// so every swing sees the same formation, but use real combat and save code.
const assert = require('node:assert/strict');
const { Scene } = require('three');

async function main() {
  const { createBattle } = await import('./battle.js');
  const { createSaveData } = await import('./save.js');
  const ignore = () => {};

  function fixture(ride = false, wall = false, hz = 60) {
    const obstacles = wall ? [{ x: 200.8, z: -0.8, w: 0.15, d: 0.15, h: 3 }] : [];
    const g = createBattle(new Scene(), { obstacles, things: [] }, { play: ignore }, ignore, ignore);
    g.army.step = ignore;
    g.p.set(200, 0, 0);
    if (ride) {
      g.ride = true;
      g.horse.root.position.copy(g.p);
      g.horse.root.rotation.y = g.facing;
    }
    // Archers do not parry. Look them up again after restore replaces the units.
    const targets = () => g.enemies.filter((e) => e.kind === 'bow' && !e.patrol).slice(0, 4);
    const [right, left, rear, far] = targets();
    right.pos.set(201.4, 0, -1.4);
    left.pos.set(198.6, 0, -1.4);
    rear.pos.set(200, 0, 2);
    far.pos.set(200, 0, -7);
    g.army.allies[0].pos.set(200, 0, -2);
    function step(frames = 1, keys = {}) {
      for (let i = 0; i < frames; i++) {
        g.move(1 / hz, keys);
        g.draw(1 / hz);
      }
    }
    function release(seconds) {
      g.pressPrimary(); // Pointer down precedes the first physics step.
      step(Math.round(seconds * hz), { primary: true });
      assert(g.windup && !g.guard && !g.charging && !g.attack);
      assert(g.speed < 0.01 && targets().every((u) => !u.guards), 'holding must not charge or hit');
      step();
      assert.equal(g.attack?.kind, 'sweep');
      assert(!g.windup);
      return g.attack.power;
    }
    return { g, targets, step, release };
  }

  for (const ride of [false, true]) {
    let previous;
    for (const seconds of [0.2, 0.6, 1.2, 2]) {
      const { g, release, step, targets } = fixture(ride);
      const power = release(seconds);
      step(75);
      assert(!g.attack && !g.windup);
      const [right, left, rear, far] = targets();
      for (const u of [rear, far, g.army.allies[0]]) assert.equal(u.health, u.maxHP);
      for (const u of [right, left]) {
        assert.equal(u.guards, 1, 'each target must resolve exactly one hit');
        assert(u.health < u.maxHP && u.vel.length() > 0);
      }
      const effect = [power, right.maxHP - right.health, right.vel.length()];
      if (seconds < 1.2) assert(power >= 0 && power < 1);
      else assert(Math.abs(1 - power) < 1e-6);
      if (seconds > 1.2)
        assert(effect.every((n, i) => Math.abs(n - previous[i]) < 1e-6), 'holding past full must not stack');
      else if (previous) assert(effect.every((n, i) => n > previous[i]), 'power, damage and push must rise');
      previous = effect;
    }
    const { g, step, targets } = fixture(ride);
    step(22, { primary: true });
    assert(g.windup);
    g.cancelSweep();
    step(60);
    assert(!g.windup && !g.attack && targets().every((u) => !u.guards));
    step(80, { alt: true });
    assert(!g.windup && !g.attack);
    assert(ride ? g.charging && !g.guard : g.guard && !g.charging);
    step();
    assert(!g.guard && !g.attack && !g.charging);
    step(25, { KeyK: true });
    assert(ride ? g.charging : g.guard);
    assert(!g.windup);
    console.log('OK', ride ? 'mounted' : 'on foot', 'hold, release, sector, scaling, cap, cancel and K');
  }

  {
    const { step, targets, release } = fixture(false, true);
    release(1.3);
    step(60);
    assert.deepEqual(targets().map((u) => u.guards), [0, 1, 0, 0]);
    console.log('OK the wall protects only the screened target');
  }

  {
    const { g, step, targets } = fixture();
    g.pressPrimary();
    g.releasePrimary(); // A tap can start and end within one rendered frame.
    assert(g.attack && !g.attack.kind && !g.windup);
    step(60);
    step(11,{primary:true});
    assert(!g.attack && !g.windup);
    step();
    assert(g.attack && !g.attack.kind);
    step(60);
    assert.deepEqual(targets().map((u) => u.guards), [2, 0, 0, 0]);
    console.log('OK fast click and 11-frame tap each give one thrust');
  }

  {
    const { g, step, targets } = fixture();
    g.sharp = 2;
    step(30,{primary:true});
    g.releasePrimary();
    assert.equal(g.attack.kind,'sweep');
    assert(Math.abs(g.attack.power-.5/1.2)<1e-6);
    step(60);
    assert.deepEqual(targets().map((u) => u.guards), [1, 1, 0, 0]);
    assert.equal(g.sharp, 1, 'one swing consumes one sharpening charge');
    console.log('OK partial charge uses one sharpening charge per swing');
  }

  {
    const { g, step } = fixture();
    g.strike();
    step(12, { primary: true });
    assert(!g.windup && g.attack && !g.attack.kind);
    step(40, { primary: true });
    assert(g.windup && g.windup.power > 0 && g.windup.power < 0.3);
    step();
    assert.equal(g.attack.kind, 'sweep');
    console.log('OK hold through recovery begins drawing only when the spear is free');
  }

  {
    const dummy = { kind: 'dummy', x: 200, z: -2, h: 1.9, reach: 2 };
    const obstacles = [{ x: dummy.x, z: dummy.z, h: dummy.h, w: 0.63, d: 0.66 }];
    const g = createBattle(new Scene(), { obstacles, things: [dummy] }, { play: ignore }, ignore, ignore);
    g.p.set(200, 0, 0);
    for (let i = 0; i < 18; i++) g.move(1 / 60, { primary: true });
    for (let i = 0; i < 30; i++) g.move(1 / 60, {});
    assert.match(g.flash, /横扫命中/);
    console.log('OK practice dummy collider allows contact with the dummy itself');
  }

  for (const hz of [30, 60, 120]) {
    const { g, step, targets, release } = fixture(false, false, hz);
    const codec = createSaveData(g);
    const power = release(1.3);
    for (let i = 0; i < hz && !targets()[0].guards; i++) step();
    const before = targets()[0].health;
    assert.deepEqual(targets().map((u) => u.guards), [1, 0, 0, 0], 'sweep should progress right to left');
    codec.apply(codec.decode(codec.pack(codec.encode())));
    assert.equal(g.attack.kind, 'sweep');
    assert.equal(g.attack.power, power);
    step(hz);
    assert.equal(targets()[0].health, before);
    assert.deepEqual(targets().map((u) => u.guards), [1, 1, 0, 0]);
    console.log('OK mid-sweep reload settles only the remaining targets at', hz, 'Hz');
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
