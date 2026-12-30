// Inspect the actual rig in the horse's coordinate frame, without a renderer.
const assert = require('node:assert/strict');
const { Scene, Vector3 } = require('three');

async function main() {
  const { createBattle, dist } = await import('./battle.js');
  const dt = 1 / 60;
  const fixture = (obstacles = []) =>
    createBattle(
      new Scene(),
      { obstacles, things: [] },
      { play() {} },
      () => {},
      () => {},
    );
  const wall = (side) => ({ x: 200 + 0.92 * side, z: 0, w: 0.32, d: 2.2, h: 4 });
  function setup(x, z, blocks = []) {
    const g = fixture(blocks);
    g.p.set(200 + x, 0, z);
    g.horse.root.position.set(200, 0, 0);
    g.horse.root.rotation.y = 0;
    return g;
  }
  function run(g, up) {
    const horse = g.horse.root,
      r = g.hero.root;
    const pose = () => {
      g.draw(dt);
      r.updateMatrixWorld(true);
      horse.updateMatrixWorld(true);
    };
    pose();
    const start = g.p.clone();
    const anchor = horse.position.clone();
    const local = (name, y = 0) =>
      horse.worldToLocal(r.getObjectByName(name).localToWorld(new Vector3(0, y, 0)));
    let lastHip = local('hips'),
      lastHead = local('head'),
      lastFeet = [local('foot1'), local('foot-1')];
    if (up) g.interact();
    else g.dismount();
    assert.equal(g.transfer?.up, up);
    assert(start.equals(g.p));
    const side = g.transfer.side;
    let lift = +!up,
      maxMotion = 0,
      crossed = false,
      grasped = false,
      frames = 0;
    while (g.transfer) {
      assert(++frames < 280, 'Transfer did not finish');
      const old = g.p.clone();
      g.move(dt, {});
      pose();
      const hip = local('hips'),
        head = local('head'),
        feet = [local('foot1'), local('foot-1')];
      const m = g.transfer,
        height = m?.lift ?? +g.ride;
      assert((height - lift) * (up ? 1 : -1) >= -1e-8);
      assert(hip.distanceTo(lastHip) < 0.09 && head.distanceTo(lastHead) < 0.13);
      assert(feet.every((foot, i) => foot.distanceTo(lastFeet[i]) < 0.18));
      maxMotion = Math.max(maxMotion, hip.distanceTo(lastHip));
      assert(g.p.distanceTo(old) < 0.065);
      assert(horse.position.equals(anchor));
      if (m?.gesture) {
        const over = side === 1 ? feet[1] : feet[0];
        if (Math.abs(over.x) < 0.09 && over.z < -0.42 && over.y > 1.62) crossed = true;
        if (m.u > 0.25 && m.u < 0.61) {
          const grip = local('fore' + side, -0.31);
          if (grip.distanceTo(new Vector3(0.175 * side, 1.58, 0.245)) < 0.085) grasped = true;
        }
      }
      lift = height;
      lastHip = hip;
      lastHead = head;
      lastFeet = feet;
    }
    assert(grasped && crossed, 'No contact at the withers or no visible leg crossing');
    assert.equal(g.ride, up);
    if (up) assert(g.p.equals(anchor) && lastHip.y > 1.55 && lastHip.y < 1.7);
    else assert(dist(g.p, anchor) > 1.2 && Math.abs(lastHip.y - 0.916) < 0.05);
    console.log(
      up ? 'Mount' : 'Dismount',
      'side',
      side,
      'frames',
      frames,
      'max hip displacement',
      maxMotion.toFixed(3),
    );
    return side;
  }
  for (const [g, side] of [
    [fixture(), 1],
    [setup(0, -2.4), 1],
    [setup(0, 2.7), 1],
    [setup(-1.75, -0.1, [wall(1)]), -1],
    [setup(1.75, -0.1, [wall(-1)]), 1],
  ]) {
    assert.equal(run(g, true), side);
    assert.equal(run(g, false), side);
  }
  const blocked = setup(0, -2.75, [wall(-1), wall(1)]);
  blocked.interact();
  assert(!blocked.ride && !blocked.transfer);
  blocked.p.copy(blocked.horse.root.position);
  blocked.ride = true;
  blocked.dismount();
  assert(blocked.ride && !blocked.transfer);
  console.log('OK both sides obstructed');
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
