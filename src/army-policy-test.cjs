// Pure simulation and instance-buffer checks. Run with node army-policy-test.cjs.
const assert = require('node:assert/strict');

async function main() {
  const T = await import('three');
  const { createArmy, trainingTimes, limit, borrowLimit } = await import('./army.js');
  const { createRealm } = await import('./realm.js');
  const { createCourt } = await import('./court.js');
  const { createRanks } = await import('./ranks.js');
  const { populate } = await import('./supplies.js');
  const empty = () => {};
  const dt = 1 / 60;
  function setup() {
    const g = { time: 0, p: new T.Vector3(0, 0, 5), angle: 0, speed: 0, enemies: [], kills: 0 };
    const army = (g.army = createArmy(g, null, {
      audio: { play: empty },
      say: empty,
      burst: empty,
      wound: empty,
      collide: () => false,
    }));
    g.history = { bc: 141, merit: 0 };
    g.court = createCourt(g);
    g.realm = createRealm(g, empty);
    const slot = (kind) => army.training.find((s) => s.kind === kind);
    const step = (seconds = dt) => {
      g.time += seconds;
      g.realm.advanceSchool(g.realm.towns.capital, seconds);
      army.step(dt);
    };
    const fall = (a, by = 'field') => army.damage(a, 100000, a.yaw, 0, false, by);
    return { g, army, slot, step, fall };
  }
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' != ' + b);
  function test(title, run) {
    run(setup());
    console.log('OK', title);
  }

  test('Training keeps fractional progress through both edicts', ({ army, slot, g }) => {
    const t = g.realm.towns.capital;
    g.realm.advanceSchool(t, 18);
    close(t.drill, 18 / 60);
    for (const policy of [{ drill: true, remount: true }, { remount: true }, { drill: true }, {}]) {
      army.setPolicy(policy);
      for (const s of army.training)
        close(
          s.period,
          trainingTimes[s.kind] * (policy.drill ? 0.65 : 1) * (s.kind === 'horse' && policy.remount ? 0.75 : 1),
        );
      close(t.drill, 18 / 60);
    }
    t.drill = 1;
    army.setPolicy({ drill: true });
    close(t.drill, 1);
  });

  test('Provisions affect living allies, recruits and loans; no stacking or revival', ({
    g,
    army,
    fall,
    step,
  }) => {
    const [hurt, full, dead] = army.allies;
    const foe = g.enemies[0],
      original = foe.maxHP;
    fall(dead);
    hurt.health = 28;
    army.setPolicy({ provisions: true, drill: true });
    assert.equal(hurt.health, 63);
    assert.equal(full.health, 183);
    assert.equal(dead.health, 0);
    assert.equal(foe.maxHP, original);
    full.health -= 4;
    army.setPolicy({ provisions: true, drill: true });
    assert.equal(full.health, 179);
    army.borrow(['horse'], 'A');
    const horse = army.allies.at(-1);
    assert.equal(horse.maxHP, 200);
    step(38.99);
    assert.equal(army.raised, 0);
    step(0.02);
    assert.equal(army.raised, 1);
    assert.equal(army.allies[2].health, 145);
    assert.equal(army.allies[2].kind, 'spear');
    assert.equal(dead.health, 0);
    army.setPolicy({});
    assert.equal(full.health, 148);
    assert.equal(hurt.health, 63);
    assert.equal(horse.health, 165);
    assert.equal(dead.health, 0);
    assert.equal(army.allies[2].health, 110);
  });

  test('Loans keep independent slots, follow orders and cannot be replenished after death', ({
    army,
    g,
    step,
    fall,
  }) => {
    const kinds = ['horse', 'shield', 'bow', 'spear', 'horse', 'shield', 'spear', 'bow', 'horse'];
    assert.equal(army.borrow(['boss', 'unknown'], 'A'), 0);
    assert.equal(army.borrow(kinds, 'A'), 8);
    assert.equal(army.alive, 38);
    assert.equal(army.followers, 8);
    const loans = army.allies.filter((s) => s.borrowed);
    assert.ok(loans.every((a) => a.commander === 'A' && a.following));
    g.history = { bc: 141, merit: 0 };
    g.court = createCourt(g);
    g.realm = createRealm(g, empty);
    army.orderTroops(3);
    assert.equal(army.followers, 0);
    army.orderTroops(4);
    assert.equal(army.followers, 29);
    army.orderTroops(1);
    assert.equal(army.order, 'charge');
    const target = g.enemies[0];
    target.pos.copy(loans[2].pos);
    target.pos.z -= 9;
    army.orderTroops(2);
    assert.equal(loans[2].mode, 'draw');
    target.pos.copy(target.home);
    fall(loans[0]);
    assert.equal(army.borrowedAlive, 7);
    assert.equal(army.regularAlive, 21);
    assert.equal(army.borrow(['bow'], 'A'), 0);
    g.p.set(-90, 0, 50);
    for (let j = 0; j < 19; j++) step(241);
    assert.equal(army.regularAlive, 40);
    assert.equal(army.alive, 56);
    assert.equal(army.raised, 19);
    assert.equal(army.allies.length, 77);
    assert.deepEqual(army.allies.slice(-8), loans);
    assert.equal(new Set(army.allies.map((a) => a.i)).size, 77);
    fall(army.allies[3]);
    assert.equal(army.regularAlive, 39);
    step(4.3);
    assert.equal(army.regularAlive, 39);
    step(241);
    assert.equal(army.regularAlive, 40);
    assert.equal(army.borrowedAlive, 7);
    army.select(loans[3]);
    g.target = { unit: loans[3] };
    target.lock = target.target = loans[3];
    army.arrows.push({ target: loans[4], shooter: target }, { shooter: loans[3], target });
    assert.equal(army.returnBorrowed(), 7);
    assert.equal(army.returnBorrowed(), 0);
    assert.equal(army.alive, 49);
    assert.equal(army.selected, null);
    assert.equal(g.target, null);
    assert.equal(target.target, null);
    assert.equal(target.lock, null);
    assert.equal(army.arrows.length, 0);
    assert.ok(army.allies.every((a) => !a.borrowed));
    step(181);
    assert.equal(army.raised, 21);
    assert.equal(army.borrow(kinds, 'B'), 8);
    assert.equal(army.alive, 58);
    assert.ok(army.allies.slice(-8).every((a) => a.pos.distanceTo(g.p) < 13));
    army.setPolicy({ drill: true, provisions: true, remount: true });
    army.reset();
    assert.equal(army.alive, 30);
    assert.equal(army.regularAlive, 21);
    assert.equal(army.borrowedAlive, 0);
    assert.equal(army.allies[0].health, 148);
    assert.ok(army.training.every((s) => s.period === trainingTimes[s.kind]));
  });

  test('Eight borrowed horses clear props and the full regular formation', ({ g, army, step }) => {
    g.p.set(-90, 0, 50);
    for (let i = 0; i < 19; i++) step(241);
    g.p.set(0, 0, 5);
    army.borrow(Array(8).fill('horse'), 'A');
    const loans = army.allies.filter((a) => a.borrowed);
    assert.equal(loans.length, 8);
    populate(new T.Group(), [], [], (x, z, w, d) => {
      for (const a of loans) {
        assert.ok(Math.abs(a.pos.x - x) > w / 2 + 0.8 || Math.abs(a.pos.z - z) > d / 2 + 0.8);
      }
    });
    for (const a of loans) {
      for (const b of army.allies) if (a !== b) assert.ok(a.pos.distanceTo(b.home) > 1.6);
    }
  });

  test('Reputation kills distinguish the player from allied hits', ({ g, fall }) => {
    fall(g.enemies[0], 'player');
    fall(g.enemies[1], 'melee');
    fall(g.enemies[2], 'arrow');
    fall(g.enemies[0], 'player');
    assert.equal(g.playerKills, 1);
    assert.equal(g.kills, 3);
  });

  test('Full-detail and distance batches fit 48 allies and every enemy', ({ army, g, step }) => {
    assert.equal(limit + borrowLimit, 48);
    g.p.set(-90, 0, 50);
    for (let j = 0; j < 19; j++) step(241);
    army.borrow(Array(8).fill('horse'), 'A');
    assert.equal(army.alive, 57);
    const scene = new T.Scene(),
      ranks = createRanks(scene);
    for (const kind of ['shield', 'bow', 'horse'])
      for (const distance of [5, 80]) {
        for (const a of [...army.allies, ...g.enemies]) {
          a.pos.copy(g.p);
          a.pos.x += distance;
          if (a.kind !== 'boss') a.kind = kind;
        }
        ranks.draw(dt, g);
        const part = distance === 5 ? 'body' : kind === 'horse' ? 'distantHorse' : 'distantFoot';
        assert.equal(scene.getObjectByName('Infantry 0' + part).count, 74);
        scene.traverse((o) => {
          if (!o.isInstancedMesh) return;
          assert.ok(o.count <= o.instanceMatrix.count, o.name + ' overflow');
          if (o.count)
            assert.ok(o.instanceMatrix.array.subarray(0, o.count * 16).every(Number.isFinite), o.name);
        });
      }
  });
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
