// Exercise the same battle, chronology, and court used by the browser, without WebGL.
const assert = require('node:assert/strict');
const { Scene } = require('three');

async function main() {
  const { createBattle } = await import('./battle.js');
  const { createSaveData } = await import('./save.js');
  const { episodes, yearName, secondsPerYear } = await import('./chronicle.js');
  const { camps, landmarks, siteName } = await import('./world.js');
  const years = [141, 138, 133, 129, 127, 123, 121, 119, 117, 110, 107, 104, 101, 100, 99, 91, 89, 87];
  const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + ' expected ' + y);
  function check(name, run) {
    const things = ['drum', 'well'].map((kind, i) => ({ kind, x: i ? -10 : 10, z: 0, reach: 2, until: 0 }));
    const g = createBattle(
      new Scene(),
      { obstacles: [], things },
      { play() {} },
      () => {},
      () => {},
    );
    const h = g.history,
      a = g.army,
      c = g.court;
    const step = (n = 9) => {
      for (let i = 0; i < n; i++) g.move(1 / 60, {});
    };
    const kill = (source = 'player', e = g.enemies.find((u) => u.health)) =>
      a.damage(e, 10000, e.yaw, 0, false, source);
    const slot = (kind) => a.training.find((x) => x.kind === kind);
    run({ g, h, a, c, step, kill, slot, things });
    console.log('OK', name);
  }

  check('Pay once at the last step, including resumed duties and old saves', ({g,h}) => {
    const codec = createSaveData(g);
    const before = g.realm.coins;
    h.signal('join');
    assert.equal(g.realm.coins,before);
    h.advanceToEvent();
    codec.apply(JSON.parse(codec.encode()));
    h.take(0);
    h.signal('ride');
    assert.equal(g.realm.coins,before+80);
    assert.equal(h.record[0].paid,80);
    assert.match(g.realm.news[0].message,/赏钱 \+80/);
    const data = JSON.parse(codec.encode());
    codec.apply(data);
    h.take(0);
    h.signal('ride');
    assert.equal(g.realm.coins,before+80);
    delete data.history.record[0].paid;
    codec.apply(data);
    assert.equal(g.realm.coins,before+80);
    assert.equal(h.record[0].paid,undefined);
  });

  check('Slower years and legacy calendar progress', ({ h, g }) => {
    assert.equal(secondsPerYear, 432);
    h.step(secondsPerYear/2);
    near(h.progress, 0.5);
    h.setRate(0.5);
    h.step(secondsPerYear/2);
    near(h.progress, 0.75);
    const codec = createSaveData(g);
    const legacy = JSON.parse(codec.encode());
    legacy.history.secondsPerYear=288;
    legacy.history.elapsed=216;
    codec.apply(legacy);
    near(h.progress,0.75);
    assert.equal(h.rate,0.5);
    delete legacy.history.secondsPerYear;
    legacy.history.elapsed = 18;
    legacy.history.rate = 0;
    codec.apply(legacy);
    near(h.progress, 0.75);
    h.step(20);
    near(h.progress, 0.75);
    h.setRate(0.5);
    codec.apply(JSON.parse(codec.encode()));
    h.step(secondsPerYear/2);
    assert.equal(h.bc, 140);
    near(h.progress, 0);
  });

  check('55 years, all eras, 18 events, time controls, ending', ({ h, g, step }) => {
    assert.deepEqual(
      episodes.map((e) => e.bc),
      years,
    );
    const eras = [
      [141, '景帝后元三年'],
      [140, '建元元年'],
      [134, '元光元年'],
      [128, '元朔元年'],
      [122, '元狩元年'],
      [116, '元鼎元年'],
      [110, '元封元年'],
      [104, '太初元年'],
      [100, '天汉元年'],
      [96, '太始元年'],
      [92, '征和元年'],
      [88, '后元元年'],
      [87, '后元二年'],
    ];
    for (const [bc, name] of eras) assert.equal(yearName(bc), name);
    assert.deepEqual([h.bc, h.age, h.stage, h.rate], [141, 16, '少年', 1]);
    h.setRate(0);
    step(60);
    near(g.time, 1);
    near(h.progress, 0);
    h.setRate(4);
    step(60);
    near(h.progress, 4 / secondsPerYear);
    h.setRate(12);
    step(60);
    near(h.progress, 16 / secondsPerYear);
    h.setRate(-1);
    assert.equal(h.rate, 12);
    h.step((secondsPerYear - 16) / 12);
    for (let bc = 140; bc >= 87; bc--) {
      assert.deepEqual([h.bc, h.age, h.era], [bc, 157 - bc, yearName(bc)]);
      assert.doesNotMatch(h.era, /undefined/);
      if (bc !== 87) h.step(secondsPerYear / 12);
    }
    assert.deepEqual(
      h.record.map((e) => e.bc),
      years,
    );
    assert(h.record.slice(0, -1).every((e) => e.closed && !e.done));
    assert(h.ended && h.summary);
    h.setRate(12);
    h.advanceToEvent();
    step();
    assert.deepEqual([h.bc, h.age, h.stage, h.rate, h.progress], [87, 70, '暮年', 0, 1]);
  });

  check('Historical place names, pin toggles, preserved user waypoints', ({ g, h }) => {
    h.pin();
    assert(g.waypoint.duty);
    h.pin();
    assert.equal(g.waypoint, null);
    const site = camps[3];
    g.waypoint = { site, name: siteName(site, h.bc), x: site.x, z: site.z };
    assert.equal(g.waypoint.name, '河南地');
    while (h.bc > 127) h.advanceToEvent();
    assert.equal(g.waypoint.name, '朔方');
    const station = (id) => landmarks.find((s) => s.id === id);
    for (const [id, year, name] of [
      ['jiuquan', 121, '酒泉'],
      ['yumen', 107, '玉门关'],
    ]) {
      assert.notEqual(siteName(station(id), year + 1), name);
      assert.equal(siteName(station(id), year), name);
    }
  });

  check('Legacy rescue, interruption, missed chapters and permanent medical station', ({ h, g, step, a }) => {
    const codec = createSaveData(g);
    h.setRate(0);
    while (h.bc > 99) h.advanceToEvent();
    const i = h.chapter;
    const legacy = JSON.parse(codec.encode());
    delete legacy.history.active;
    for (const row of legacy.history.record) delete row.field;
    legacy.history.record[i].steps = 1;
    codec.apply(legacy);
    assert.equal(h.entry.steps, 0);
    assert.equal(h.field.targets().length, 3);
    legacy.history.record[i].steps = 2;
    legacy.history.record[i].finished = 99;
    legacy.history.merit = 1;
    codec.apply(legacy);
    assert.equal(h.objective, null);
    h.advanceToEvent();
    h.take(i);
    const aid = (p = h.objective.point) => {
      g.p.set(p.x, 0, p.z + 0.2);
      g.interact();
      assert(h.work);
      step(128);
    };
    const p = h.objective.point;
    g.p.set(p.x, 0, p.z);
    g.interact();
    step(15);
    g.p.set(0, 0, 0);
    step();
    assert(!h.work && !h.entry.field.mask);
    aid(h.field.targets()[2]);
    assert.equal(h.entry.field.mask, 4);
    h.advanceToEvent();
    assert.equal(h.bc, 89);
    assert.equal(h.entry.bc, 89);
    h.take(i);
    codec.apply(JSON.parse(codec.encode()));
    assert.equal(h.entry.bc, 99);
    assert.equal(h.field.targets().length, 2);
    aid();
    aid();
    for (let t = 0; t < 20 && h.entry.field.road < 1; t++) {
      const p = h.objective.point;
      g.p.set(p.x, 0, p.z);
      if (h.entry.field.road === 0.5 && !h.entry.field.dressed) aid();
      else step(60);
    }
    assert.equal(h.entry.field.road, 1);
    const broken = JSON.parse(codec.encode());
    broken.history.record[i].field.road = 1.02;
    assert(!codec.valid(broken));
    aid();
    assert.equal(h.merit, 1);
    assert.equal(h.entry.bc, 89);
    assert.equal(h.record[i].field.choice, 1);
    assert.equal(h.record[i].finished, 99);
    assert.equal(h.record[i].paid, undefined);
    codec.apply(JSON.parse(codec.encode()));
    const station = h.field.display().find((o) => o.aid);
    assert(station);
    const u = a.allies[0];
    u.pos.set(station.x, 0, station.z);
    u.health = 25;
    h.step(0.1);
    assert.equal(u.health, 30);
    h.take(i);
    assert.equal(h.entry.bc, 89);
    g.p.set(0, 0, 5);
    step();
    assert.equal(h.entry.done, false);
    a.orderTroops(3);
    assert.equal(h.merit, 2);
    h.advanceToEvent();
    h.take(i + 1);
    assert(h.ended && h.objective);
    aid();
    g.p.set(-10, 0, 1);
    g.interact();
    step(80);
    aid();
    assert.equal(h.merit, 3);
    assert.equal(h.entry.bc, 87);
    codec.apply(JSON.parse(codec.encode()));
    assert.equal(h.summary.merit, 3);
  });

  check(
    'Scout reports count local forces, provisions are optional, and far kills do not count',
    ({ g, h, a, kill, step }) => {
      h.setRate(0);
      while (h.bc > 133) h.advanceToEvent();
      const play = (target = h.objective.point) => {
        g.p.set(target.x, 0, target.z + 0.1);
        g.interact();
        step(190);
      };
      play();
      assert.equal(h.entry.steps, 1);
      assert(h.entry.field.intel.reduce((n, t) => n + t, 0) > 0);
      while (h.bc > 123) h.advanceToEvent();
      g.p.set(0, 0, -80);
      kill(
        'player',
        g.enemies.find((e) => e.camp === 4 && e.health),
      );
      step();
      assert(!h.entry.done);
      while (h.bc > 100) h.advanceToEvent();
      const codec = createSaveData(g),
        before = JSON.parse(codec.encode());
      play();
      assert(h.entry.done && !g.realm.food);
      codec.apply(before);
      g.realm.food = 0;
      play(h.field.targets()[0]);
      assert.equal(h.entry.field.phase, 1);
      play();
      assert(h.entry.done && g.realm.food === 0);
    },
  );

  // Teleport between destinations. Interactions, mounted transfers, unit orders,
  // damage and objective completion all go through the actual game logic.
  check('Complete all 17 duties and reach retirement', ({ h, g, a, c, step, kill, things }) => {
    h.setRate(0);
    for (let i = 0; i < years.length - 1; i++) {
      assert.equal(h.bc, years[i]);
      h.pin();
      const perform = (p = h.objective.point) => {
        g.p.set(p.x, 0, p.z + 0.6);
        assert.equal(g.findTarget()?.kind, 'duty', p.name);
        g.interact();
        assert(h.work, p.name);
        step(Math.ceil(p.seconds * 60) + 3);
        assert(!h.work);
      };
      for (const task of episodes[i].steps) {
        assert.equal(h.objective.type, task.type);
        assert.equal(g.waypoint?.site, task.site);
        const { x, z } = task.site;
        g.p.set(x, 0, z + 3);
        switch (task.type) {
          case 'join':
            g.realm.coins = 3000;
            a.orderTroops(4);
            step();
            break;
          case 'ride':
            g.horse.root.position.set(x + 1.9, 0, z + 1);
            assert.equal(g.findTarget()?.kind, 'horse');
            g.interact();
            step(164);
            assert(g.ride && !g.transfer);
            g.dismount();
            step(122);
            assert(!g.ride && !g.transfer);
            a.regroup();
            break;
          case 'mounted': {
            const p = h.objective.point;
            g.p.set(p.x, 0, p.z);
            g.horse.root.position.set(p.x + 1.9, 0, p.z);
            g.interact();
            step(160);
            assert(g.ride);
            assert.equal(h.objective.point, p);
            g.angle = Math.PI / 2;
            g.horse.root.position.set(p.x - 5, 0, p.z);
            for (let k = 0; k < 320 && h.objective; k++) g.move(1 / 60, { KeyW: true });
            assert.equal(h.objective, null);
            g.dismount();
            step(125);
            break;
          }
          case 'escort':
            a.regroup();
            for (let k = 0; k < 3; k++) {
              const s = a.allies[k];
              a.toggle(s);
              s.pos.set(h.objective.point.x + k * 2, 0, h.objective.point.z + 2);
              g.p.set(h.objective.point.x, 0, h.objective.point.z);
              step();
              if (k < 2) assert.equal(h.objective?.type, 'escort');
            }
            perform();
            a.regroup();
            break;
          case 'fight':
            step();
            assert.equal(h.objective.type, 'fight');
            kill(
              'player',
              g.enemies.find((e) => e.camp === task.site.id && e.health),
            );
            step();
            break;
          case 'drum':
          case 'well': {
            const object = things.find((o) => o.kind === task.type);
            g.p.set(object.x, 0, object.z + 1.1);
            assert.equal(g.findTarget()?.kind, task.type);
            if (task.type === 'well') g.health = 30;
            g.interact();
            step(93);
            // Drinking restores more than the +25 completion reward, even under stray fire.
            if (task.type === 'well') {
              assert(g.health > 55);
              perform();
            } else assert(object.until > g.time && g.buff > g.time);
            break;
          }
          case 'recall':
            g.realm.coins = 3000;
            a.orderTroops(4);
            step();
            assert.equal(h.objective.type, 'recall');
            a.orderTroops(3);
            step();
            break;
          case 'field': {
            const start = h.record.at(-1).steps;
            step();
            assert.equal(h.record.at(-1).steps, start, 'proximity is not completion');
            if (h.bc === 99 && start === 1) {
              const f = h.record.at(-1).field;
              assert(f.road < 0.01, 'running ahead cannot finish the escort');
              for (let j = 0; j < 21 && f.road < 1; j++) {
                const p = h.objective.point;
                g.p.set(p.x, 0, p.z);
                if (f.road === 0.5 && !f.dressed) perform();
                else step(60);
              }
              assert.equal(f.road, 1);
            }
            for (let i = 0; i < 4 && h.record.at(-1).steps === start; i++) perform();
            assert.equal(h.record.at(-1).steps, start + 1);
            break;
          }
          default:
            assert.fail('Unexercised objective ' + task.type);
        }
      }
      assert(createSaveData(g).valid(JSON.parse(createSaveData(g).encode())), 'save ' + h.bc);
      assert.equal(h.objective, null, 'unfinished duty in ' + h.bc);
      assert.equal(g.waypoint, null);
      assert(h.record.at(-1).done);
      assert.equal(h.merit, i + 1);
      assert([80,120,180,240].includes(episodes[i].reward));
      assert.equal(h.record[i].paid, episodes[i].reward);
      assert.equal(c.prestige, 4 * h.merit + 5 * g.playerKills + (g.kills - g.playerKills));
      h.advanceToEvent();
    }
    assert.equal(h.summary.merit, 17);
    assert.equal(h.record.filter((e) => e.done).length, 17);
    assert.equal(h.summary.kills, g.kills);
    assert.equal(h.summary.recruits, a.raised);
  });

  check('Promotion years survive saving, spending and later promotions', ({ g, c, h, kill }) => {
    const codec = createSaveData(g);
    kill();
    c.step();
    assert.equal(c.promotions['伍长'],141);
    h.advanceToEvent();
    for (let i=0;i<5;i++) kill();
    assert(c.request('drill').ok);
    assert.equal(c.rank,'屯长');
    assert.equal(c.prestige,14);
    codec.apply(JSON.parse(codec.encode()));
    assert.deepEqual(c.promotions, { 新卒:141, 伍长:141, 什长:138, 屯长:138 });
    h.advanceToEvent();
    for(let i=0;i<14;i++) kill();
    c.step();
    assert.equal(c.promotions['校尉'],133);
    assert.equal(c.threshold,180);
    g.kills = g.playerKills = 240;
    c.step();
    assert.equal(c.rank,'大将军');
    assert.equal(c.threshold,0);
    codec.apply(JSON.parse(codec.encode()));
    assert.equal(c.promotions['大将军'],133);
    assert.equal(c.salary,600);
    const data = JSON.parse(codec.encode());
    data.court.promotions['校尉'] = 139;
    assert(!codec.valid(data));
  });

  check('Courier delay, cost, save and delivery for all edicts', ({ g, c, kill }) => {
    for (let i = 0; i < 40; i++) kill();
    const codec = createSaveData(g);
    g.p.set(100, 0, 5);
    assert.equal(c.delay(), 5);
    for (const [id, group, fee] of [['drill', 0, 16], ['loan', 1, 48], ['provisions', 0, 40], ['imperial', 1, 80]]) {
      g.p.set(600, 0, 5);
      c.refresh();
      const before = c.prestige;
      assert(c.request(id, group).ok);
      assert.equal(c.eta(), 30);
      assert.equal(c.prestige, before - fee);
      assert.equal(c.remaining(id), 0);
      const data = JSON.parse(codec.encode());
      codec.apply(data);
      g.p.set(0, 0, 5);
      g.time += 29;
      c.step();
      assert(!c.request(id, group).ok);
      assert.equal(c.eta(), 1);
      g.p.set(600, 0, 5);
      g.time++;
      c.step();
      assert(!c.pending && c.remaining(id) > 0);
      assert.equal(c.prestige, before - fee);
    }
    assert.equal(g.realm.expedition.target.id, 1);
    assert.equal(c.log.length, 4);
  });

  check('Court attendance restrictions, personal and troop kills, cooldown', ({ g, c, step, kill }) => {
    assert(c.canAttend());
    for (const xyz of [
      [0, 0, -20],
      [26, 0, 5],
      [0, 0, 26],
    ]) {
      g.p.set(...xyz);
      assert(!c.canAttend());
      assert(!c.request('drill').ok);
    }
    g.p.set(0, 0, 10);
    g.dead = 1;
    assert(!c.request('drill').ok);
    g.dead = 0;
    g.transfer = {};
    assert(!c.request('drill').ok);
    g.transfer = null;
    assert(!c.request('loan', 3).ok);
    assert(!c.request('drill').ok);
    assert(!c.request('provisions').ok);
    assert.equal(c.log.length, 0);
    kill('melee');
    step();
    assert.deepEqual([g.kills, g.playerKills, c.prestige], [1, 0, 1]);
    kill('player');
    step();
    assert.deepEqual([g.kills, g.playerKills, c.prestige], [2, 1, 6]);
    assert.equal(c.rank, '伍长');
    assert(!c.request('drill').ok);
    for (let i=0;i<6;i++) kill();
    assert(c.request('drill').ok);
    assert.deepEqual([c.prestige, c.earned, c.rank], [20, 36, '屯长']);
    kill('player');
    assert(!c.request('loan').ok);
    assert.equal(c.prestige, 25);
    g.time += 24;
    step(1);
    assert(!c.request('drill').ok);
    assert(c.request('loan').ok);
    assert.equal(c.log.length, 2);
    assert.equal(c.prestige, 5);
  });

  check(
    'Only approved proposals are charged, with no retroactive costs on old saves',
    ({ g, c, kill, step }) => {
      for (let i = 0; i < 16; i++) kill();
      const codec = createSaveData(g);
      assert(c.request('drill').ok);
      assert(!c.request('drill').ok);
      assert.equal(c.prestige, 64);
      const data = JSON.parse(codec.encode());
      codec.apply(data);
      assert.equal(c.prestige, 64);
      data.court.log[0].cost = -4;
      assert(!codec.valid(data));
      data.court.log[0].cost = 4;
      delete data.court.promotions;
      codec.apply(data);
      assert.equal(c.prestige, 76);
      assert.equal(c.promotions['军候'], null);
      delete data.court.log[0].cost;
      codec.apply(data);
      assert.equal(c.prestige, 80);
      g.time += 25;
      step();
      const launch = g.realm.launch;
      g.realm.launch = () => false;
      assert(!c.request('imperial', 1).ok);
      assert.equal(c.prestige, 80);
      g.realm.launch = launch;
      assert(c.request('imperial', 1).ok);
      assert.equal(c.prestige, 0);
      kill();
      step();
      for (let i = 0; i < 2; i++) codec.apply(JSON.parse(codec.encode()));
      assert.equal(c.prestige, 5);
      assert.equal(c.rank, '军候');
      assert.deepEqual(
        c.log.map((entry) => entry.cost),
        [0, 80],
      );
    },
  );

  check(
    'Drill preserves progress, stacks with remounts, expires on play time',
    ({ g, h, c, step, slot, kill }) => {
      h.setRate(0);
      g.time = 15;
      g.realm.towns.capital.drill=.25;
      for(let i=0;i<4;i++) kill();
      assert(c.request('drill').ok);
      const horse = slot('horse'),
        spear = slot('spear');
      near(spear.period,60*.65);
      near(g.realm.towns.capital.drill,.25);
      near(horse.period,240*.65);
      while(h.bc>101)h.advanceToEvent();
      step(1);
      near(horse.period,180*.65);
      assert.equal(c.remaining('drill'),180);
      g.time=195;
      step(1);
      near(horse.period,180);
      near(spear.period,60);
      assert.equal(h.bc, 101);
      assert.equal(c.remaining('drill'), 0);
    },
  );

  check('Provisions cover wounded, new recruits and detachments, then expire', ({ g, h, a, c, step, kill }) => {
    h.setRate(0);
    for(let i=0;i<12;i++) kill();
    step(1);
    const s = a.allies[0],
      max = s.maxHP;
    s.health -= 40;
    assert(c.request('provisions').ok);
    assert.equal(c.prestige, 20);
    assert.deepEqual([s.maxHP, s.health], [max + 35, max - 5]);
    const existing = new Set(a.allies);
    g.time=61;g.realm.towns.capital.drill=1;
    step(1);
    const trainee = a.allies.find(u => !existing.has(u) && !u.aux);
    assert.equal(trainee.kind, 'spear');
    assert.equal(trainee.maxHP, 110 + 35);
    assert(c.request('loan', 0).ok);
    assert(a.allies.filter((s) => s.borrowed).every((s) => s.maxHP === 125));
    g.time = 181;
    step(1);
    assert.deepEqual([s.maxHP, s.health, trainee.maxHP], [max, max - 5, 110]);
    assert.equal(c.remaining('provisions'), 0);
  });

  for (const [group, need, kinds] of [
    [0, 20, Array(4).fill('bow')],
    [1, 48, Array(3).fill(['shield', 'spear']).flat()],
    [2, 120, Array(8).fill('horse')],
  ]) {
    check('Loan threshold ' + need + ', casualties and full recall', ({ g, h, a, c, kill, step }) => {
      h.setRate(0);
      while (h.bc > 121) h.advanceToEvent();
      assert.deepEqual(
        c.officers().map((o) => o.commander),
        ['李广', '卫青', '霍去病'],
      );
      for (let i = 1; i < need; i++) kill('melee');
      assert(!c.request('loan', group).ok);
      assert.equal(c.prestige, need - 1);
      kill('field');
      assert(c.request('loan', group).ok);
      assert.equal(c.prestige, 0);
      assert.equal(c.earned, need);
      assert.equal(c.remaining('loan'), 120);
      const borrowed = a.allies.filter((u) => u.borrowed);
      assert.deepEqual(
        borrowed.map((u) => u.kind),
        kinds,
      );
      assert(borrowed.every((u) => u.following && u.commander === c.commander));
      kill('melee', borrowed[0]);
      step();
      assert.equal(a.borrowedAlive, kinds.length - 1);
      g.time = 119;
      step(1);
      assert.equal(a.borrowedAlive, kinds.length - 1);
      assert(!c.request('loan', group).ok);
      const regular = a.regularAlive;
      a.select(borrowed[1]);
      const e = g.enemies.find((e) => e.health);
      e.target = e.lock = borrowed[1];
      g.time = 120;
      c.step();
      assert.deepEqual([a.borrowedAlive, a.regularAlive, c.commander], [0, regular, '']);
      assert(a.allies.every((u) => !u.borrowed));
      assert.equal(a.selected, null);
      assert.equal(e.target, null);
      assert.equal(e.lock, null);
      assert.equal(a.followers, 0);
      assert(!c.request('loan', group).ok);
      for (let i = 0; i < Math.floor(need / 5); i++) kill();
      for (let i = 0; i < need % 5; i++) kill('melee');
      assert(c.request('loan', group).ok);
      assert.equal(c.prestige, 0);
    });
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
