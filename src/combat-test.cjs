// Exercise the game simulation without a browser, renderer, scenery or audio.
const assert = require('node:assert/strict');
const T = require('three');

async function main() {
  const { createBattle, dist } = await import('./battle.js');
  const { createSaveData } = await import('./save.js');
  const { camps } = await import('./world.js');
  const { createFrameLimit } = await import('./clock.js');
  const dt = 1 / 60;

  function check(name, run, obstacles = []) {
    const g = createBattle(
      new T.Scene(),
      { obstacles, things: [] },
      { play() {} },
      () => {},
      () => {},
    );
    function step(frames = 1, keys = {}) {
      for (let i = 0; i < frames; i++) {
        g.move(dt, keys);
        g.draw(dt);
      }
    }
    run(g, g.army, step);
    console.log('OK', name);
  }

  // Move one regular opponent to an empty stretch of plain for controlled contact.
  function opponent(g, kind, gap) {
    const e = g.enemies.find((a) => a.kind === kind && !a.patrol);
    e.home.copy(g.p);
    e.home.z -= gap;
    e.pos.copy(e.home);
    e.yaw = 0;
    return e;
  }

  check('A mounted mixed column marches at foot pace, then charges or rides free', (g,a,step)=>{
    const rider=a.allies.find(u=>u.kind==='horse');
    const foot=a.allies.find(u=>u.kind==='bow');
    g.ride=true;
    g.p.set(120,0,300);
    g.horse.root.position.copy(g.p);
    rider.pos.set(124,0,304);
    foot.pos.set(122,0,304);
    a.toggle(rider);
    a.toggle(foot);
    const run={KeyW:true,ShiftLeft:true};
    step(240,run);
    for(const u of [g,rider,foot])assert(Math.abs(u.speed-4.7)<.12,'mixed pace '+u.speed);
    step(60,{KeyK:true,KeyW:true});
    assert(g.charging && g.speed>12);
    step(90,run);
    assert(Math.abs(g.speed-4.7)<.01);
    a.damage(foot,10000,0);
    step(60,run);
    assert(g.speed>12 && rider.following);
  });

  check('Imperial riders wait for delayed infantry on both legs', (g,a)=>{
    assert(g.realm.launch(0));
    const team=g.realm.expedition.group;
    for(const mission of ['护驾','回銮']){
      const lead=team[0], foot=team[1];
      team.forEach((u,i)=>{
        const x=100+i*4;
        u.pos.set(x,0,300);
        u.march={mission,index:0,points:[{x,z:200}]};
      });
      for(let i=0;i<60;i++){g.time+=dt;a.step(dt);}
      for(const u of team)assert(Math.abs(u.speed-4.7)<.01);
      foot.pos.z+=15;
      const before=lead.pos.clone();
      for(let i=0;i<45;i++){g.time+=dt;a.step(dt);}
      assert(lead.pos.distanceTo(before)<.001);
      for(let i=0;i<90;i++){g.time+=dt;a.step(dt);}
      assert(lead.pos.z<before.z-3 && foot.pos.z-lead.pos.z<=10.1);
    }
  });

  check('Fallen hero stays in battle while followers fight, including across saves', (g, army, step) => {
    const codec = createSaveData(g);
    g.p.set(200,0,0);
    g.health = 1;
    const ally = army.allies.find(u=>u.health && !u.watch && !u.officer && !u.courtGeneral && !u.elite);
    army.toggle(ally);
    ally.pos.copy(g.p);
    ally.pos.z -= 2;
    const foe = opponent(g,'bow',4);
    foe.stun = 10;
    function arrow() {
      army.arrows.push({target:g, shooter:foe, start:foe.pos.clone(), end:g.p.clone(),
        at:g.time, duration:.01, commanded:false, angle:0});
      step();
    }
    arrow();
    assert(g.dead && !g.health);
    const fallen = g.p.clone();
    step(100);
    assert(g.dead && ally.following && foe.health < foe.maxHP);
    const reload = () => codec.apply(JSON.parse(codec.encode()));
    reload();
    step(70);
    assert(g.dead);
    step(12);
    assert(!g.dead && g.health===125 && g.energy===100);
    assert(g.p.distanceTo(fallen)<.01 && army.followers===1 && army.order==='follow');
    assert(army.allies.some(u=>u.following && u.pos.distanceTo(g.p)<15));
    reload();
    arrow();
    assert.equal(g.health,125);
    step(122);
    arrow();
    assert(g.health<125);
    assert.equal(army.followers,1);
  });

  check('Supply clock pauses alone, survives saves and never stacks eight bags', (g,a)=>{
    const r=g.realm, codec=createSaveData(g), rider=()=>a.allies.find(u=>u.kind==='horse'&&!u.officer);
    const tick=seconds=>{g.time+=seconds;a.step(dt);r.step();};
    r.food=8;
    tick(150);
    assert.equal(r.food,8);
    a.toggle(rider());
    tick(60);
    assert.equal(r.rationLeft,60);
    assert.equal(a.weapon(rider()),1);
    assert.equal(rider().maxHP,165);
    codec.apply(codec.snapshot());
    tick(60);
    assert.equal(r.food,7);
    assert.equal(a.weapon(rider()),1.1);
    assert.equal(rider().maxHP,182);
    assert(r.eat());
    codec.apply(codec.snapshot());
    tick(120);
    assert.equal(r.food,6);
    assert.equal(rider().maxHP,182);
    assert.equal(a.weapon(rider()),1.1);
    a.orderTroops(3);
    tick(180);
    assert.equal(r.food,6);
    assert.equal(a.weapon(rider()),1);
    a.toggle(rider());
    tick(30);
    assert.equal(r.eat(),'');
    tick(90);
    assert.equal(r.food,5);
    tick(30);
    assert.equal(r.food,4);
    const legacy=codec.snapshot();
    delete legacy.realm.rationLeft;
    codec.apply(legacy);
    assert.equal(r.rationLeft,120);
  });

  check('Rations boost distant followers, survive reload and expire without healing', (g,a,step)=>{
    const codec=createSaveData(g), rider=a.allies[0], hp=rider.maxHP;
    g.p.set(350,0,280);
    assert(g.realm.eat());
    a.toggle(rider);
    assert.equal(g.realm.eat(),'');
    assert.equal(rider.maxHP,Math.round(hp*1.1));
    assert.equal(a.weapon(rider),1.1);
    assert.equal(a.weapon(g.enemies[0]),1);
    codec.apply(JSON.parse(codec.encode()));
    assert.equal(a.rationSeconds,120);
    const u=a.allies[0];
    a.setPolicy({provisions:true});
    assert.equal(u.maxHP,Math.round((hp+35)*1.1));
    u.health=Math.round(u.maxHP/2);
    g.time+=120;a.step(dt);
    assert.equal(a.rationSeconds,0);
    assert.equal(u.maxHP,hp+35);
    assert(Math.abs(u.health-u.maxHP/2)<1);
    assert.equal(a.weapon(u),1);
  });

  for (const enemy of [false, true]) {
    check((enemy ? 'Enemy' : 'Han') + ' archers vs shields and spearmen vs cavalry', (g, army) => {
      const attackers = enemy ? g.enemies : army.allies;
      const defenders = enemy ? army.allies : g.enemies;
      const soldier = (side, kind) => side.find(u => u.kind === kind && !u.officer && !u.watch);
      const spear = soldier(attackers, 'spear'), bow = soldier(attackers, 'bow');
      const shield = soldier(defenders, 'shield'), horse = soldier(defenders, 'horse');
      g.time = 2;
      spear.pos.set(35,0,5);
      horse.pos.set(35,0,7);
      shield.pos.set(40,0,8);
      for (const u of [shield,horse]) { u.yaw = Math.PI/2; u.stun = 3; }
      Object.assign(spear, {lock:horse, since:1.65, done:false, yaw:0, stun:0, mode:'thrust'});
      army.arrows.push({target:shield, shooter:bow, start:bow.pos.clone(), end:shield.pos.clone(),
        at:1, duration:.5, commanded:false, angle:0});
      const hp = [shield.health,horse.health];
      army.step(dt);
      assert.equal(hp[0]-shield.health, Math.round(29*.5*.49*1.03));
      assert.equal(hp[1]-horse.health, Math.round(33*1.5*.49*1.03));
      assert.equal(army.damage(shield, 36, shield.yaw, 0, false, 'arrow'), Math.round(36*.5*.49*1.35));
      assert.equal(army.damage(horse, 33, horse.yaw, 0, false, 'melee'), Math.round(33*.49*1.35));
    });
  }

  check('Fourteen enemy bases, 231 opponents, 21 selectable soldiers', (g, army) => {
    assert.equal(camps.length, 21);
    assert.equal(g.enemies.length, 231);
    for (const camp of camps.filter(c=>!c.han)) {
      const troops = g.enemies.filter((e) => e.camp === camp.id && !e.patrol);
      const leaders = troops.filter((e) => e.kind === 'boss');
      assert.equal(leaders.length, 1);
      assert.equal(leaders[0].name, camp.boss);
      const soldiers=g.realm.soldiers(g.realm.towns[camp.id]);
      assert(soldiers.length>0);
      assert(soldiers.every(e=>e.kind===g.realm.towns[camp.id].training && e.health>0 && e.health<leaders[0].health));
    }
    assert.equal(army.allies.filter(u=>!u.watch&&!u.officer).length, 27);
    assert.equal(army.allies.filter(u=>u.officer).length, 3);
    assert.equal(army.followers, 0);
    for (const a of army.allies) {
      army.select(a);
      assert.ok(army.selected === a);
    }
    army.select(g.enemies[0]);
    assert.equal(army.selected, null);
  });

  check('Player health cap and old saves migrate once', (g) => {
    const codec=createSaveData(g), data=codec.snapshot();
    assert.equal(g.health,125);
    delete data.player.maxHP;
    data.player.health=60;
    codec.apply(data);
    assert.equal(g.health,75);
    codec.apply(codec.snapshot());
    assert.equal(g.health,75);
    const invalid=codec.snapshot();
    invalid.player.health=126;
    assert(!codec.valid(invalid));
  });

  check('General stats and legacy wounds survive repeated saves', (g, army) => {
    const codec = createSaveData(g);
    const old = codec.snapshot();
    const officer = old.army.allies.find(a => a.officer && a.kind === 'horse');
    const boss = old.army.enemies.find(a => a.kind === 'boss' && !a.camp);
    assert.equal(officer.maxHP, 450);
    assert.equal(boss.maxHP, 660);
    Object.assign(officer, {maxHP:250, health:100});
    Object.assign(boss, {maxHP:440, health:220});
    delete old.army.chargeAt;
    codec.apply(old);
    codec.apply(codec.snapshot());
    const chief = g.enemies.find(a => a.i === boss.i);
    const rider = army.allies.find(a => a.i === officer.i);
    assert.deepEqual([chief.maxHP, chief.health, rider.maxHP, rider.health], [660,330,450,180]);
    assert.equal(army.weapon(chief), 1.4);
    assert.equal(army.weapon(rider), 1.4 * 1.2 * 1.34 * (1 + g.realm.tactics(rider)));
    assert.equal(army.chargeAt, 0);
  });

  check('Cavalry alone gets one triple strike, then normal attacks during cooldown', (g, army) => {
    g.time = 2;
    g.p.set(40,0,5);
    const rider = army.allies.find(a => a.kind === 'horse' && !a.officer && !a.watch);
    const foot = army.allies.find(a => a.kind === 'spear' && !a.watch);
    army.toggle(foot);
    army.orderTroops(1);
    assert.equal(army.chargeAt, 0);
    army.toggle(rider);
    rider.pos.set(40,0,7);
    const target = opponent(g, 'spear', 0);
    target.stun = 30;
    army.orderTroops(1);
    assert(army.charging(rider) && !army.charging(foot));
    for (const factor of [3, 1]) {
      const before = target.health;
      target.yaw = Math.PI/2;
      Object.assign(rider,{lock:target, done:false, since:g.time-.35, yaw:Math.PI, mode:'thrust'});
      army.step(dt);
      assert.equal(before-target.health, Math.round(37*factor*.49*1.03));
      g.time++;
      army.orderTroops(1);
      assert.equal(army.chargeAt, 17);
    }
  });

  check('One normal arrow and three simultaneous volley arrows, saved cooldowns', (g, army, step) => {
    g.p.set(70,0,5);
    const bow = army.allies.find(a => a.kind === 'bow' && !a.watch && !a.officer);
    army.toggle(bow);
    bow.pos.copy(g.p);
    const target = opponent(g, 'spear', 18);
    target.stun = 40;
    step(46);
    const shots = () => army.arrows.filter(q => q.shooter === bow);
    assert.equal(shots().length, 1);
    const start = g.time;
    army.orderTroops(2);
    step(45);
    const burst = shots();
    assert.equal(burst.length, 3);
    assert.equal(new Set(burst.map(q => q.at)).size, 1);
    assert.equal(new Set(burst.map(q => q.end.x)).size, 3);
    army.orderTroops(2);
    const codec = createSaveData(g);
    codec.apply(codec.snapshot());
    assert.equal(army.volleyAt, start + 30);
    assert.equal(army.arrows.filter(q => q.commanded && q.shooter.i === bow.i).length, 3);
  });

  check('E joins and leaves, F gathers in the capital, 1 charges, 2 fires arrows, 3 recalls', (g, army, step) => {
    g.p.set(15, 0, 8);
    const bow = army.allies.find((a) => a.kind === 'bow');
    bow.pos.copy(g.p);
    bow.pos.z -= 2;
    bow.home.copy(bow.pos);
    for (const expected of [true, false]) {
      army.select(bow);
      step();
      assert.ok(g.target?.unit === bow);
      g.interact();
      assert.equal(bow.following, expected);
      assert.equal(army.followers, Number(expected));
    }
    g.realm.coins = 3000;
    army.orderTroops(4);
    assert.equal(army.order, 'follow');
    assert.equal(army.followers, 21);
    assert.ok(army.allies.every((a) => a.following === (!a.watch && !a.officer && a.base !== 20)));
    const target = opponent(g, 'spear', 15);
    target.stun = 3;
    army.orderTroops(1);
    assert.equal(army.order, 'charge');
    army.orderTroops(2);
    assert.equal(bow.mode, 'draw');
    assert.ok(army.volleyAt > g.time);
    step(45);
    assert.ok(army.arrows.some((arrow) => arrow.commanded && arrow.shooter === bow));
    step(45);
    assert.ok(army.hits && target.health < target.maxHP);
    army.orderTroops(3);
    assert.equal(army.order, 'hold');
    assert.equal(army.followers, 0);
    assert.ok(army.allies.every((a) => !a.following));
  });

  check('The outpost forms a three-by-three column and advances on the gate', (g, army) => {
    for (let i = 0; i < 100 * 60 && !army.raid; i++) g.move(dt, {});
    const group = g.enemies.filter((e) => e.raid);
    assert.equal(group.length, 9);
    assert.ok(group.every((e) => e.camp === 0 && e.kind !== 'boss'));
    for (const axis of ['x', 'z']) assert.equal(new Set(group.map((e) => e.raid[axis])).size, 3);
    const before = group.map((e) => e.pos.z);
    for (let i = 0; i < 14 * 60; i++) g.move(dt, {});
    assert.ok(group.filter((e, i) => e.pos.z > before[i]).length > group.length / 2);
  });

  check('Front < flank < rear damage, shield blocks only from the front', (g, army) => {
    const hit = (kind, angle) => {
      const a = g.enemies.find((e) => e.kind === kind && e.health === e.maxHP);
      const before = a.health;
      army.damage(a, 80, a.yaw + angle);
      return { damage: before - a.health, arc: a.lastArc, mode: a.mode };
    };
    const front = hit('bow', Math.PI);
    const flank = hit('bow', Math.PI / 2);
    const rear = hit('bow', 0);
    assert.deepEqual([front.arc, flank.arc, rear.arc], ['front', 'side', 'rear']);
    assert.ok(0 < front.damage && front.damage < flank.damage && flank.damage < rear.damage);
    const block = hit('shield', Math.PI);
    assert.equal(block.mode, 'guard');
    assert.ok(block.damage < front.damage / 4);
    assert.equal(hit('shield', 0).damage, rear.damage);
    assert.equal(army.blocks, 1);
  });

  check('Sequential school, slower classes, and 60-soldier limit', (g,army)=>{
    const t=g.realm.towns.capital;
    g.history.setRate(0);
    const schedule=['spear','bow','shield','horse'];
    for(let i=0;i<4;i++){
      assert.equal(t.training,schedule[i]);
      const span=[60,90,120,240][i];
      g.realm.advanceSchool(t,span-.01);
      assert.equal(army.raised,i);
      g.realm.advanceSchool(t,.02);
      assert.equal(army.raised,i+1);
    }
    for(let j=0;j<60;j++)g.realm.advanceSchool(t,300);
    assert.equal(g.realm.strength(t).count,60);
    assert.equal(army.raised,39);
    assert.deepEqual(g.realm.strength(t).qty,{spear:18,bow:15,shield:15,horse:12});
  });

  check('Only sentries and commander can return, away from the player', (g, army) => {
    const team=g.enemies.filter(u=>u.camp===19);
    const soldier=team.find(u=>!u.watch&&u.kind!=='boss');
    const sentry=team.find(u=>u.watch), boss=team.find(u=>u.kind==='boss');
    for (const a of [soldier,sentry,boss]) army.damage(a,10000,a.yaw);
    assert.equal(g.kills,3);
    assert.equal(soldier.respawn,0);
    for(const [a,seconds] of [[sentry,60],[boss,160]]) {
      assert.equal(a.respawn,seconds);
      g.time=seconds-0.1;
      army.step(dt);
      assert.equal(a.health,0);
      g.p.copy(a.home);
      g.time=seconds;
      army.step(dt);
      assert.equal(a.health,0);
      g.p.set(200,0,0);
      army.step(dt);
      assert.equal(a.health,a.maxHP);
      assert.equal(soldier.health,0);
    }
  });

  check('Arrows match WASD without turning the walking camera', (g, army, step) => {
    function walk(...inputs) {
      g.reset();
      g.p.set(200, 0, 0);
      g.angle = 0.73;
      const pitch = g.pitch;
      for (const keys of inputs) step(15, keys);
      assert.equal(g.angle, 0.73);
      assert.equal(g.pitch, pitch);
      return g.p.toArray();
    }
    for (const [arrow, key] of [
      ['Up', 'W'],
      ['Down', 'S'],
      ['Left', 'A'],
      ['Right', 'D'],
    ]) {
      const move = walk({ ['Arrow' + arrow]: true });
      assert.notDeepEqual(move, [200, 0, 0]);
      assert.deepEqual(move, walk({ ['Key' + key]: true }));
    }
    assert.deepEqual(walk({ ArrowUp: true, KeyD: true }), walk({ KeyW: true, KeyD: true }));
    assert.deepEqual(walk({ ArrowLeft: true, KeyD: true }), [200, 0, 0]);
    const both = { ArrowUp: true, KeyW: true };
    for (const held of [{ KeyW: true }, { ArrowUp: true }])
      assert.deepEqual(walk(both, held), walk({ KeyW: true }, { KeyW: true }));
  });

  check('Holding arrows during mounting and strafing matches WASD', (g, army, step) => {
    function ride(forward, right, back) {
      g.reset();
      g.interact();
      step(165, { [forward]: true });
      assert.ok(g.ride);
      step(22, { [forward]: true, [right]: true });
      step(35, { [back]: true });
      return [g.p.x, g.p.z, g.facing, g.angle, g.pitch, g.speed];
    }
    assert.deepEqual(ride('ArrowUp', 'ArrowRight', 'ArrowDown'), ride('KeyW', 'KeyD', 'KeyS'));
  });

  check('Mounted strafing uses the view even when the horse faces away', (g, army, step) => {
    const horse = g.horse.root;
    horse.position.set(200, 0, 0);
    horse.rotation.y = 1.13;
    g.p.set(201.6, 0, 0);
    g.angle = -0.83;
    g.pitch = 0.29;
    g.interact();
    step(160);
    assert.ok(g.ride);
    assert.equal(g.angle, -0.83);
    assert.equal(g.pitch, 0.29);
    const yaw = g.facing;
    g.angle += 1.17;
    const view = g.angle;
    const right = new T.Vector3(Math.cos(view), 0, Math.sin(view));
    const forward = new T.Vector3(Math.sin(view), 0, -Math.cos(view));
    for (const [keys, sign] of [
      [{ KeyA: true }, -1],
      [{ ArrowRight: true }, 1],
      [{ jx: -1 }, -1],
    ]) {
      const p = g.p.clone();
      step(110, keys);
      const d = g.p.clone().sub(p);
      assert.ok(sign * d.dot(right) > 3 && Math.abs(d.dot(forward)) < 1e-6);
      assert.equal(g.angle, view);
      assert.equal(g.facing, yaw);
      assert.ok(horse.position.equals(g.p));
      step(25, { Space: true });
      assert.equal(g.speed, 0);
    }
    const p = g.p.clone();
    step(60, { KeyA: true, KeyD: true });
    assert.ok(g.p.equals(p));
    step(90, { KeyD: true, KeyW: true });
    assert.ok(g.velocity.dot(forward) > 4 && g.speed <= 6.21);
    assert.ok(Math.abs(g.velocity.dot(forward) - g.velocity.dot(right)) < 1e-6);
    assert.ok(Math.cos(g.facing - Math.atan2(g.velocity.x, g.velocity.z)) > 0.999);
    step(45, { Space: true });
    assert.ok(g.speed < 0.1);
    g.dismount();
    step(135);
    assert.ok(!g.ride && !g.transfer && !g.speed);
    assert.equal(g.angle, view);
    assert.equal(g.pitch, 0.29);
  });

  check('Every direction matches walking from frame one, independent of saddle yaw', (g, army, step) => {
    g.p.set(200, 0, 0);
    const fixture = g.playerSave.snapshot();
    for (const yaw of [0, 1.7, Math.PI + 0.31]) {
      for (const keys of [
        { KeyW: true }, { KeyS: true }, { KeyA: true }, { KeyD: true },
        { ArrowUp: true, KeyD: true }, { ArrowDown: true, KeyA: true },
        { KeyW: true, KeyA: true, ShiftLeft: true }, { KeyS: true, KeyD: true },
        { jx: -0.24, jy: 0.62 }, { jx: 0.8, jy: -0.6 },
      ]) {
        function path(ride) {
          g.playerSave.restore({ ...fixture, ride, yaw, facing: yaw, horse: ride ? fixture.pos : fixture.horse });
          const out = [];
          for (let i = 0; i < 24; i++) {
            const angle = 0.31 + (i >= 6 ? Math.PI / 2 : 0) + (i > 12 ? i * 0.045 : 0);
            g.angle = angle;
            g.move(dt, keys);
            assert.equal(g.angle, angle);
            assert.ok(g.speed > 0);
            out.push(g.velocity.clone().normalize());
          }
          return out;
        }
        const foot = path(false), mounted = path(true);
        for (let i = 0; i < foot.length; i++)
          assert.ok(foot[i].dot(mounted[i]) > 0.999999, JSON.stringify({ yaw, keys, i }));
      }
    }
  });

  check(
    'Mounted side step stops at solid props and can reverse',
    (g, army, step) => {
      const horse = g.horse.root;
      horse.position.set(200, 0, 0);
      horse.rotation.y = Math.PI;
      g.p.set(198.4, 0, 0);
      g.interact();
      step(160);
      assert.ok(g.ride);
      step(100, { KeyD: true });
      assert.ok(g.p.x > 200.7 && g.p.x <= 201.051 && g.speed < 0.01);
      step(45, { KeyA: true });
      assert.ok(g.p.x < 200);
    },
    [{ x: 202, z: 0, w: 0.5, d: 3, h: 2 }],
  );

  check('W moves forward, both planted feet travel backwards relative to the hips', (g, army, step) => {
    const feet = ['foot1', 'foot-1'].map((name) => ({
      bone: g.hero.root.getObjectByName(name),
      stance: 0,
      swing: 0,
    }));
    const start = g.p.z;
    for (let i = 0; i < 100; i++) {
      step(1, { KeyW: true });
      for (const f of feet) {
        const p = f.bone.getWorldPosition(new T.Vector3());
        const offset = p.z - g.p.z;
        if (i > 20) {
          if (p.y < 0.11 && f.last.y < 0.11 && offset > f.offset && Math.abs(p.z - f.last.z) < 0.01)
            f.stance++;
          if (p.y > 0.18 && offset < f.offset) f.swing++;
        }
        f.last = p;
        f.offset = offset;
      }
    }
    assert.ok(g.p.z < start - 3 && Math.cos(g.facing) < -0.95);
    for (const f of feet) assert.ok(f.stance > 20 && f.swing > 12, f.bone.name);
  });

  check('Thrust hits once after windup', (g, army, step) => {
    g.p.set(200, 0, 0);
    const e = opponent(g, 'bow', 2);
    step(12, { KeyJ: true });
    assert.equal(e.health, e.maxHP);
    step(8);
    const remaining = e.health;
    assert.ok(remaining > 0 && remaining < e.maxHP);
    step(25);
    assert.equal(e.health, remaining);
  });

  for (const front of [true, false]) {
    check(
      'Player guard ' + (front ? 'stops a frontal strike' : 'leaves the back exposed'),
      (g, army, step) => {
        g.p.set(200, 0, 0);
        const e = opponent(g, 'spear', 2);
        if (!front) g.angle = Math.PI;
        step(33, { KeyK: true });
        assert.ok(g.guard);
        if (front) assert.ok(g.health === 125 && g.energy < 92 && e.stun > g.time);
        else assert.ok(g.health < 125);
      },
    );
  }

  let trampleDamage;
  for (const charge of [false, true]) {
    check('Mount, ' + (charge ? 'lance charge' : 'trample') + ', brake, dismount', (g, army, step) => {
      const horse = g.horse.root;
      horse.position.set(200, 0, 0);
      horse.rotation.y = Math.PI;
      g.p.set(201.6, 0, 0);
      assert.equal(g.findTarget()?.kind, 'horse');
      g.interact();
      assert.ok(g.transfer?.up);
      step(140);
      assert.ok(g.ride && !g.transfer && g.hero.root.position.y > 1.3);
      const e = opponent(g, 'spear', 12);
      e.stun = g.time + 4;
      const keys = { KeyW: true, KeyK: charge };
      step(7, keys);
      assert.equal(g.charging, false);
      for (let i = 0; i < 150 && e.health === e.maxHP; i++) step(1, keys);
      assert.ok(e.health < e.maxHP && e.vel.z < 0);
      assert.equal(g.charging, charge);
      assert.ok(g.speed > 4 && dist(g.p, horse.position) < 0.001);
      const damage = e.maxHP - e.health;
      if (charge) assert.ok(damage > trampleDamage);
      else trampleDamage = damage;
      step(43, { Space: true });
      assert.ok(!g.charging && g.speed < 0.1);
      g.dismount();
      step(125);
      assert.ok(!g.ride && !g.transfer && dist(g.p, horse.position) > 1.2);
    });
  }

  for (const hz of [60, 90, 120, 144, 240]) {
    const clock = createFrameLimit();
    let count = 0;
    for (let frame = 0; frame < hz * 10; frame++) count += Number(clock.due((1000 * frame) / hz));
    assert.equal(count, 600, hz + ' Hz display');
    assert.ok(clock.due(20000) && !clock.due(20001));
  }
  console.log('OK 60 fps cap');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
