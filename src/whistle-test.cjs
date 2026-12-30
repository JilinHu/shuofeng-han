// CPU-only checks for Q, the actual approach path and the handoff to E.
const assert = require('node:assert/strict');
const { Scene } = require('three');

async function main() {
  const { createBattle, dist } = await import('./battle.js');
  const { createSaveData } = await import('./save.js');
  const dt = 1 / 60;
  const noop = () => {};
  const make = (obstacles) =>
    createBattle(new Scene(), { obstacles, things: [] }, { play: noop }, noop, noop);

  function run(label, x, z, { facing = Math.PI, obstacles = [], moving = false, repeat = false } = {}) {
    let g = make(obstacles);
    g.p.set(200, 0, 0);
    g.facing = facing;
    g.angle = 0; // The camera always points north, even when the player faces east.
    g.horse.root.position.set(x, 0, z);
    const prev = g.horse.root.position.clone();
    let rear = false, still = 0, frames = 0, peak = 0;
    g.call();
    assert.ok(prev.equals(g.horse.root.position), 'Q moved the horse immediately');
    for (; frames < 24 * 60 && still < 36; frames++) {
      if (repeat && frames % 12 === 10 && frames < 180) g.call();
      if (moving && frames === 70) {
        const save = createSaveData(g);
        const packed = save.pack(save.encode());
        g = make(obstacles);
        const load = createSaveData(g);
        load.apply(load.decode(packed));
        assert.ok(prev.equals(g.horse.root.position), 'Position changed on load');
      }
      const running = moving && frames < 135;
      g.move(dt, running ? { KeyW: true, ShiftLeft: true } : {});
      const horse = g.horse.root.position, gap = dist(horse, g.p);
      const speed = dist(prev, horse) / dt;
      const close = dist(prev, g.p) <= 35;
      assert.ok(speed <= (close ? 16 : 90) + 1e-5, label + ' jumped at frame ' + frames + ': ' + speed);
      if (close) peak = Math.max(peak, speed);
      for (const o of obstacles)
        assert.ok(Math.abs(horse.x - o.x) > o.w || Math.abs(horse.z - o.z) > o.d, 'Horse entered a wall');
      const ahead = (horse.x - g.p.x) * Math.sin(g.facing) + (horse.z - g.p.z) * Math.cos(g.facing);
      if (gap < 13 && ahead <= -4) rear = true;
      still = !running && gap < 3 && speed < 0.05 ? still + 1 : 0;
      prev.copy(horse);
    }
    assert.ok(rear && peak > 3, label + ' did not run up from behind');
    assert.equal(still, 36, label + ' did not settle beside the player');
    if (moving) assert.ok(g.p.z < -8, 'Player could not keep running during recall');
    const across = (prev.x - g.p.x) * Math.cos(g.facing) - (prev.z - g.p.z) * Math.sin(g.facing);
    assert.ok(Math.abs(across) > 0.95, label + ' stopped in line with the player');
    assert.equal(g.findTarget()?.kind, 'horse');
    g.call();
    for (let i = 0; i < 90; i++) g.move(dt, {});
    assert.ok(dist(prev, g.horse.root.position) < 0.1, 'Q displaced a horse already at the shoulder');
    g.interact();
    assert.ok(g.transfer?.up, 'E did not start mounting');
    for (let i = 0; i < 280 && g.transfer; i++) g.move(dt, {});
    assert.ok(g.ride);
    g.call();
    for (let i = 0; i < 90; i++) g.move(dt, {});
    assert.ok(g.ride && dist(prev, g.p) < 0.1, 'Recall while mounted moved the horse');
    console.log('OK', label, 'frames', frames, 'peak nearby speed', peak.toFixed(2));
  }

  run('front approach with camera offset and repeated Q', 215, 0, { facing: Math.PI / 2, repeat: true });
  run('long recall, moving player and save/reload', 202, 78, { moving: true });
  run('route around a solid wall', 200, -28, { obstacles: [{ x: 200, z: -14, w: 4, d: 0.8, h: 4 }] });
  {
    const g = make([]);
    g.p.set(200,0,0);
    g.horse.root.position.set(202.9,0,0);
    const soldier = g.army.allies[0];
    soldier.pos.set(200,0,-1);
    g.army.select(soldier);
    g.call();
    assert(!g.calling && g.findTarget()?.kind==='horse');
    g.interact();
    assert(g.transfer?.up, 'a nearby horse should be mountable immediately after Q');
  }
  for (const hz of [30,60,120]) for (const pace of ['idle','walk','sprint']) {
    const g = make([]);
    g.army.step = noop;
    g.p.set(200,0,0);
    const hp = g.horse.root.position;
    hp.set(200,0,pace==='idle' ? 4 : 23);
    g.call();
    const keys = pace==='idle' ? {} : {KeyW:true,ShiftLeft:pace==='sprint'};
    while(g.time<5 && dist(g.p,hp)>=3.05)g.move(1/hz,keys);
    const arrival = g.time;
    assert(g.calling && g.target?.kind==='horse', 'E must appear on entering reach');
    if(pace==='idle')assert(arrival<1.4);
    else {
      for(let i=0;i<hz*2;i++){
        g.move(1/hz,keys);
        assert.equal(g.target?.kind,'horse','lost the saddle while moving');
      }
    }
    const start = hp.clone();
    g.interact();
    assert(g.transfer?.up && !g.calling && start.equals(hp));
    for(let i=0;i<hz*4 && g.transfer;i++)g.move(1/hz,keys);
    assert(g.ride && start.equals(hp));
    console.log('OK',pace,hz,'Hz, first E after',arrival.toFixed(2),'seconds');
  }
  {
    const g=make([{x:200,z:1.4,w:4,d:.2,h:5}]);
    g.p.set(200,0,0);
    g.horse.root.position.set(200,0,2.9);
    g.call();
    g.interact();
    assert(!g.transfer && g.calling && g.findTarget()?.kind!=='horse','no mounting through walls');
  }
  const wall = { x: 200, z: 1, w: 17, d: 0.5, h: 4 };
  const corner = make([wall]);
  corner.p.set(200, 0, 0);
  corner.horse.root.position.set(200, 0, -15);
  corner.call();
  for (let i = 0; i < 600 && corner.calling; i++) {
    corner.move(dt, {});
    assert.ok(corner.horse.root.position.z < 0.5, 'Horse ran through the wall behind the player');
  }
  assert.equal(corner.findTarget()?.kind, 'horse');
  corner.interact();
  assert.ok(corner.transfer?.up);
  console.log('OK fallback beside a rider standing against a wall');

  const boxed = make([wall, { ...wall, z: -1 }]);
  boxed.p.set(200, 0, 0);
  const start = boxed.horse.root.position.clone();
  boxed.call();
  for (let i = 0; i < 300; i++) boxed.move(dt, {});
  assert.ok(start.equals(boxed.horse.root.position) && !boxed.calling);
  console.log('OK blocked summons never teleports');
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
