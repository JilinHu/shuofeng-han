// Full battle simulation, without WebGL. Only the two town NPCs use fixture data.
const assert = require('node:assert/strict');
const { Scene } = require('three');

async function main() {
  const { createBattle } = await import('./battle.js');
  const { camps, capital } = await import('./world.js');
  const { roadPath } = await import('./realm.js');
  const { createSaveData } = await import('./save.js');
  const places = [capital, ...camps];
  for (const from of places)
    for (const to of places)
      if (from !== to) {
        const route = roadPath(from, to);
        assert.deepEqual(route.at(-1), { x: to.x, z: to.z });
        assert(
          route.every(
            (v, i) => Math.hypot(v.x - (route[i - 1] ?? from).x, v.z - (route[i - 1] ?? from).z) < 15,
          ),
        );
      }
  console.log('OK roads between all settlements');
  function check(name, run) {
    const g = createBattle(
      new Scene(),
      { obstacles: [], things: [] },
      { play() {} },
      () => {},
      () => {},
    );
    const a = g.army,
      r = g.realm,
      h = g.history,
      t = r.towns[0];
    h.setRate(0);
    r.npcs.push(
      { kind: 'merchant', x: -10, z: 0, site: capital, reach: 2 },
      { kind: 'recruiter', x: 10, z: 0, site: capital, reach: 2 },
    );
    const step = (seconds) => {
      for (let i = 0; i < Math.round(60 * seconds); i++) g.move(1 / 60, {});
    };
    const kill = (unit, source = 'player') => a.damage(unit, 10000, unit.yaw, 0, false, source);
    const guards = g.enemies.filter((e) => e.camp === 0);
    const clear = () => guards.forEach((e) => kill(e));
    function capture() {
      clear();
      g.p.set(t.site.x, 0, t.site.z);
      step(5.5);
      assert(t.owned);
      g.p.set(0, 0, 11.65);
    }
    function talk(kind) {
      const n = r.npcs.find((n) => n.kind === kind);
      g.p.set(n.x, 0, n.z + 1);
      let spoken = null;
      g.onTalk = (n) => {
        spoken = n;
      };
      g.interact();
      assert.equal(spoken, n);
      assert(r.ready(kind));
    }
    run({ g, a, r, h, t, guards, kill, clear, capture, step, talk });
    console.log('OK', name);
  }

  check('The enemy can attack the capital during a distant expedition', ({ g, a, r, step }) => {
    g.p.set(-59, 0, 67);
    const visitors = g.enemies.filter((u) => u.camp !== 0);
    for (let i = 0; i < 320 && !a.raid; i++) step(1);
    assert(a.raid);
    assert.equal(g.enemies.filter((u) => u.raid).length, 9);
    assert(r.news.some((x) => x.message.includes('长安告急')));
    // The nearest compatible spear outpost may still be en route when the raid begins.
    const relief = visitors.filter(u => u.camp === 0 || u.march?.to === 0);
    assert(relief.length && relief.every(u=>u.kind===r.towns[0].training));
    for(let i=0;i<200 && !relief.some(u=>u.camp===0);i++)step(1);
    assert(relief.some(u=>u.camp===0));
  });

  check(
    'Commanders block capture; occupied post suppresses respawns and trains soldiers',
    ({ g, r, t, guards, kill, step, a }) => {
      const boss = guards.find((e) => e.kind === 'boss');
      boss.stun = 30;
      for (const e of guards) if (e !== boss) kill(e);
      assert(!r.train(0, 'horse'));
      g.p.set(t.site.x, 0, t.site.z);
      step(5.6);
      assert(!t.owned && t.blocked === 1);
      const before = r.coins;
      kill(boss);
      assert.equal(r.coins, before + 95);
      step(2.7);
      assert(t.progress > 0.4 && t.progress < 0.6 && !t.owned);
      step(2.8);
      assert(t.owned && r.home() === t);
      assert.equal(r.coins, before + 95 + 120);
      assert(r.train('capital', 'bow') && !r.train(0, 'boss'));
      assert(!r.train(0,'bow'));assert(r.train(0,'spear'));
      g.p.set(0, 0, 10);
      step(57);
      assert.equal(t.trained, 0);
      step(4);
      assert.equal(t.trained, 1);
      assert(guards.every((e) => !e.health));
      const recruit = r.garrison(t).find((u) => u.origin === 0);
      assert(recruit && recruit.kind === 'spear' && recruit.base === 0);
      assert.equal(r.issue(t), '');
      assert(recruit.following);
      a.orderTroops(3);
      assert(!recruit.following);
      assert(!r.train(0, 'horse'));
      assert.equal(r.drillSeconds(t), 60);
      assert(g.court.request('drill').ok);
      assert.equal(r.drillSeconds(t), 60 * 0.65);
    },
  );

  check('Ordered relief, arrival, attack, cancellation and recall', ({ r, t, a, capture, step }) => {
    capture();
    for (const args of [
      ['capital', 0, 0],
      ['capital', 0, 25],
      [0, 0, 1],
      [1, 0, 1],
      [0, 1, 1],
    ])
      assert(r.dispatch(...args));
    const n = r.available(r.towns.capital).length;
    assert.equal(r.dispatch('capital', 0, 3), '');
    const party = a.allies.filter((u) => u.march);
    assert.equal(party.length, 3);
    assert.equal(r.available(r.towns.capital).length, n - 3);
    assert(party.every((u) => u.march.mission === '援守' && u.march.to === 0));
    r.coins = 3000;
    a.orderTroops(4);
    assert(party.every((u) => !u.following));
    a.orderTroops(3);
    step(18);
    assert(party.every((u) => !u.march && u.base === 0 && r.garrison(t).includes(u)));
    assert.equal(r.dispatch(0, 'capital', 2), '');
    assert.equal(r.recall(r.towns.capital), 2);
    assert.equal(r.recall(r.towns.capital), 0);
    assert.equal(r.dispatch(0, 1, 1), '');
    const attacker = party.find((u) => u.march?.mission === '攻城');
    assert(attacker);
    a.toggle(attacker);
    assert(attacker.following && !attacker.march);
  });

  check(
    'Enemy reinforcement, counterattack, recapture and delayed return of defenders',
    ({ g, r, t, capture, guards, step }) => {
      capture();
      assert(!r.train(0, 'horse'));
      step(23);
      assert(g.enemies.some((e) => e.march?.mission === '集结'));
      step(76);
      assert(t.owned && guards.every((e) => !e.health));
      const invaders = g.enemies.filter((e) => e.march?.to === 0 && e.march.mission === '反攻');
      assert(invaders.length >= 2);
      // The attackers travel from Mayi, fight four sentries, then hold for ten seconds.
      const watch = g.army.allies.filter((u) => u.base === t.id && u.watch);
      assert.equal(watch.length, 4);
      for (let i = 0; i < 105 && t.owned; i++) {
        step(1);
        if (watch.some((u) => u.health)) assert.equal(t.progress, 0);
      }
      assert(watch.every((u) => !u.health));
      assert(!t.owned && invaders.some((e) => e.camp === 0 && !e.march));
      assert(!r.train(0, 'bow'));
      const rank = guards.filter(e=>!e.watch && !e.patrol && e.kind!=='boss');
      assert(rank.every(e=>!e.health && !e.respawn));
      step(37);
      assert(guards.every(e=>!e.health));
      step(25);
      assert(guards.some(e=>e.watch && e.health));
      assert(rank.every(e=>!e.health));
    },
  );

  check(
    'Direct and allied rewards, local merchant, rations, paid recruits and caps',
    ({ g, a, r, kill, talk }) => {
      assert(r.buy() && r.recruit('spear'));
      const money = r.coins;
      kill(g.enemies.find((e) => e.kind === 'spear'));
      kill(
        g.enemies.find((e) => e.kind === 'horse'),
        'melee',
      );
      assert.equal(r.coins, money + 20 + 15);
      talk('merchant');
      assert(r.buy(-1));
      assert.equal(r.buy(3), '');
      assert.equal(r.coins, money + 35 - 144);
      assert.equal(r.food, 4);

      const near = a.allies[9],
        far = a.allies[0];
      const maxHP = near.maxHP, power = a.weapon(near), base = far.maxHP;
      near.health -= 60;
      far.health -= 60;
      far.pos.set(250, 0, 30);
      g.health = 35;
      g.energy = 12;
      assert.equal(r.eat(), '');
      assert.deepEqual(
        [r.food, g.health, g.energy, near.health, far.health],
        [3, 35, 12, Math.round((maxHP-60)*near.maxHP/maxHP), base-60],
      );
      assert.equal(near.maxHP, Math.round(maxHP*1.1));
      assert.equal(a.weapon(near),power*1.1);
      assert.equal(far.maxHP,base);
      assert(r.eat());
      assert.equal(r.food,3);
      g.p.set(0, 0, 4);
      assert(r.buy());
      talk('recruiter');
      assert(r.buy() && r.recruit('boss'));
      assert.equal(r.recruit('horse'),'钱不足');
      r.coins=220;
      const balance = r.coins;
      assert.equal(r.recruit('horse'), '');
      assert.equal(r.coins, balance - 220);
      const rider = a.allies.find((s) => s.contract);
      assert(!rider.following && rider.kind === 'horse' && rider.base === 'capital');
      assert(r.garrison(r.towns.capital).includes(rider));
      assert(r.recruit('horse'));
      assert.equal(r.coins, balance - 220);
      // Provide a large treasury solely to test quantity limits independently of price.
      r.coins = 5000;
      for (let i = 0; i < 38; i++) assert.equal(r.recruit('spear'), '');
      assert(r.recruit('spear'));
      assert.equal(a.allies.filter((s) => s.contract).length, 39);
      talk('merchant');
      for (let i = 0; i < 3; i++) assert.equal(r.buy(3), '');
      assert(r.buy() && r.food === 12);
    },
  );

  check(
    'Officer availability, cost, local tactics, persistent service and recovery',
    ({ a, r, h, talk, clear, step, kill }) => {
      talk('recruiter');
      assert(r.hire('霍去病'));
      assert.equal(r.hire('李广'), '');
      assert.equal(r.coins, 20);
      assert(r.hire('李广'));
      const captain = r.hired.get('李广');
      assert(captain.officer && captain.following && captain.maxHP === 316);
      const bow = a.allies.find((s) => !s.officer && s.kind === 'bow');
      bow.pos.copy(captain.pos);
      assert.equal(r.tactics(bow), 0.22);
      assert.equal(r.tactics(a.allies[0]), 0);
      bow.pos.x += 40;
      assert.equal(r.tactics(bow), 0);
      while (h.bc > 119) h.advanceToEvent();
      step(0.35);
      assert(r.hired.get('李广')===captain && a.allies.includes(captain));
      assert(r.hire('霍去病'));
      clear();
      assert.equal(r.hire('霍去病'), '');
      const cavalry = r.hired.get('霍去病');
      kill(cavalry, 'melee');
      step(5);
      assert(r.hired.get('霍去病')===cavalry && a.allies.includes(cavalry) && !cavalry.health);
    },
  );

  check(
    'Imperial escort rides home after victory; orders, recall and reload preserve the journey',
    ({ g, r, t, a, h, kill, clear, step }) => {
      g.p.set(100, 0, 30);
      assert(!r.launch(0));
      g.p.set(0, 0, 5);
      assert(!r.launch('capital'));
      clear();
      assert(r.launch(0));
      assert(!r.launch(1));
      const troops = r.expedition.group;
      assert.equal(troops.length, 12);
      assert.equal(r.imperialLead, troops[0]);
      assert.equal(r.imperialLead.kind, 'horse');
      assert.equal(troops.filter((u) => u.kind === 'horse').length, 4);
      assert(troops.every((s) => s.elite && s.march.mission === '护驾' && s.march.to === 0));
      assert.equal(g.waypoint.site, t.site);
      assert.equal(r.recall(t), 0);
      a.toggle(troops[1]);
      assert(!troops[1].following);
      kill(troops[1], 'melee');
      step(0.4);
      assert.equal(r.imperialLead, troops[0]);
      step(24);
      assert(r.expedition.secured && r.expedition.returning && t.owned);
      assert(!r.garrison(t).some((s) => s.elite));
      const returning = troops.filter((s) => s.health);
      assert.equal(returning.length, 11);
      assert(returning.every((s) => s.march?.mission === '回銮' && s.march.to === 'capital'));
      assert.equal(r.recall(r.towns.capital), 0);
      const before = returning.map((u) => u.pos.clone());
      assert.equal(r.returnToCapital(), false);
      a.toggle(r.imperialLead);
      r.coins = 3000;
      a.orderTroops(4);
      assert(troops.every((u) => !u.following));
      g.reset();
      assert(returning.every((u, i) => u.pos.equals(before[i])));
      assert(r.imperialLead.pos.z < -20);
      const codec = createSaveData(g);
      const saved = JSON.parse(codec.encode());
      const mismatch = structuredClone(saved);
      mismatch.realm.expedition.returning = false;
      assert(!codec.valid(mismatch));
      codec.apply(saved);
      const escort = r.expedition.group;
      assert.equal(escort.length, 11);
      assert(r.expedition.returning && escort.every((u, i) => u.pos.equals(before[i])));
      step(1);
      assert(r.imperialLead.pos.z > before[0].z + 2);
      for (let i = 0; i < 30 && r.expedition; i++) step(1);
      assert(!r.expedition && !r.imperialLead && !a.allies.some((s) => s.elite));
      assert(escort.every((u) => Math.hypot(u.pos.x, u.pos.z - capital.z) <= 8));
      assert(r.news.some((e) => e.message.includes('已抵长安')));
      while (!h.ended) h.advanceToEvent();
      assert(!r.launch(1));
    },
  );
  check(
    'Legacy garrisoned escort returns without jumping from its old post',
    ({ g, r, a, capture, step }) => {
      assert(r.launch(0));
      capture();
      const codec = createSaveData(g);
      const prior = JSON.parse(codec.encode());
      delete prior.realm.expedition.returning;
      for (const id of prior.realm.expedition.group) {
        const unit = prior.army.allies[id];
        unit.march = null;
        unit.base = 0;
        unit.pos = [id % 5, 0, -80 + (id % 3)];
      }
      codec.apply(prior);
      assert(r.expedition.returning && r.imperialLead.pos.z <= -78);
      assert(!r.garrison(r.towns[0]).some((u) => u.elite));
      step(28);
      assert(!r.expedition && !a.allies.some((u) => u.elite));
    },
  );
  for (const cause of ['timeout', 'retirement', 'wounded']) {
    check('Return mid-journey on ' + cause, ({ g, r, h, clear, step }) => {
      clear();
      g.kills += 80;
      assert(g.court.request('imperial', 1).ok);
      step(11);
      const lead = r.imperialLead;
      const before = lead.pos.clone();
      const prestige = g.court.prestige;
      assert(before.x < -10 && !r.expedition.returning);
      if (cause === 'timeout') {
        const court = g.court.snapshot();
        court.ends.imperial = g.time;
        g.court.restore(court);
      } else if (cause === 'retirement') {
        while (!h.ended) h.advanceToEvent();
      } else lead.health = Math.floor(lead.maxHP * 0.2);
      step(0.3);
      assert(r.expedition.returning && !r.expedition.secured && r.imperialLead === lead);
      assert(lead.pos.distanceTo(before) < 3);
      assert(!g.court.request('imperial', 2).ok);
      assert.equal(g.court.prestige, prestige);
      step(2);
      assert(lead.pos.x > before.x + 3, 'the escort continued toward the enemy town');
      step(28);
      assert(!r.expedition && !r.imperialLead && !g.court.remaining('imperial'));
    });
  }
  check('The standard stays with a surviving rider until no escort is left', ({ r, kill, step }) => {
    assert(r.launch(1));
    const first = r.imperialLead;
    kill(first, 'melee');
    step(0.4);
    assert(r.imperialLead !== first && r.imperialLead.kind === 'horse');
    for (const u of r.expedition.group) kill(u, 'melee');
    step(0.4);
    assert(!r.expedition && !r.imperialLead);
    assert.equal(r.returnToCapital(), false);
  });
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
