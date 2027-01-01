const assert = require('node:assert/strict');
const { Scene } = require('three');
(async () => {
  const { createBattle } = await import('./battle.js');
  const { createSaveData } = await import('./save.js');
  function make() {
    const g = createBattle(
      new Scene(),
      { obstacles: [], things: [] },
      { play() {} },
      () => {},
      () => {},
    );
    g.history.setRate(0);
    const r = g.realm,
      a = g.army,
      t = r.towns.capital;
    const talk = (town) => {
      g.p.set(town.site.x, 0, town.site.z);
      r.npc = { kind: 'recruiter', x: g.p.x, z: g.p.z, site: town.site, reach: 2 };
    };
    return { g, r, a, t, talk, codec: createSaveData(g) };
  }
  {
    const {g,r,a,codec}=make(), town=r.towns[19];
    const local=()=>g.enemies.filter(u=>u.camp===19);
    const regular=()=>local().filter(u=>!u.watch && u.kind!=='boss');
    assert.equal(town.site.name,'王险');
    assert.equal(regular().length,14);
    g.p.set(town.site.x+20,0,town.site.z);
    for(const u of local())if(u.kind!=='boss')a.damage(u,10000,u.yaw);
    g.time=100;
    r.advanceSchool(town,100);
    assert.equal(town.drill,0);
    const old=JSON.parse(codec.encode());
    for(const u of old.army.enemies)if(u.camp===19&&!u.watch&&!u.health)u.respawn=60;
    codec.apply(old);
    const fallen=regular();
    g.p.set(0,0,0);
    a.step(.1);
    assert.equal(local().filter(u=>u.watch&&u.health).length,2);
    assert(fallen.every(u=>!u.health && !u.respawn));
    for(let n=1;n<=14;n++){
      g.time+=59;
      r.advanceSchool(town,59);
      assert.equal(regular().filter(u=>u.health).length,n-1);
      g.time++;
      r.advanceSchool(town,1);
      assert.equal(regular().filter(u=>u.health).length,n);
      assert(fallen.every(u=>!u.health));
    }
    assert.equal(town.trained,14);
    assert.equal(g.enemies.length,231);
    assert(regular().every(u=>u.kind==='spear'));
    codec.apply(JSON.parse(codec.encode()));
    assert.equal(regular().filter(u=>u.health).length,14);
    console.log('OK Wangxian legacy timers, battle suspension, two sentries and 14 sequential new recruits');
  }
  {
    const {a,r,codec}=make(), town=r.towns[20];
    r.coins=8000;
    for(let batch=0;batch<11;batch++){
      for(let i=0;i<20;i++)r.advanceSchool(town,300);
      assert.equal(r.issue(town),'');
    }
    assert.equal(a.followers,220);
    a.orderTroops(3);
    codec.apply(codec.snapshot());
    assert.equal(r.strength(town).count,220);
    console.log('OK returning army larger than the original parade ground');
  }
  {
    const {g,r,a,codec}=make(), city=r.towns[20];
    assert.equal(r.recruit('bow',city),'');
    const recruit=()=>a.allies.find(u=>u.contract);
    assert.equal(recruit().kind,'bow');
    assert.equal(recruit().origin,city.id);
    assert(r.garrison(city).includes(recruit()));
    assert(recruit().pos.equals(recruit().home));
    assert.equal(r.coins,70);
    assert.equal(r.wages().men,0);
    codec.apply(codec.snapshot());
    assert.equal(r.followFee(recruit()), 0);
    a.toggle(recruit());
    assert.equal(r.coins,70);
    assert.equal(r.followFee(recruit()), 30);
    assert.equal(r.wages().amount,20);
    g.time=300;r.step();
    assert.equal(r.coins,60);
    recruit().pos.set(0,0,0);
    a.orderTroops(3);
    assert.equal(recruit().base,20);
    assert.equal(r.wages().men,1);
    codec.apply(codec.snapshot());
    g.time=600;r.step();
    assert.equal(r.coins,50);
    assert.equal(r.wages().amount,20);
    recruit().pos.copy(recruit().home);
    g.time=900;r.step();
    assert.equal(r.coins,60);
    assert.equal(r.wages().amount,0);
    r.coins=0;
    a.toggle(recruit());
    assert(!recruit().following);
    assert.match(r.issue(city),/随行费不足/);
    assert.equal(a.followers,0);
    assert.equal(r.coins,0);
    r.coins=1000;
    const fee=r.followCost(city);
    assert.match(r.issue(city,fee-1),/核对/);
    assert.equal(r.coins,1000);
    assert.equal(r.issue(city),'');
    assert.equal(r.coins,1000-fee);
    assert.equal(r.wages().amount,fee/30*20);
    assert(r.issue(city));
    assert.equal(r.coins,1000-fee);
    city.owned=false;
    a.orderTroops(3);
    assert.equal(recruit().base,'capital');
    assert(recruit().returningPay);
    console.log('OK recruitment, call-up, paid return across reload, exact payday, insufficient funds and lost origin');
  }
  {
    const {g,r}=make(), hq=r.towns[6];
    for(const t of r.list)if(!t.owned && t!==hq)t.underAttack=true;
    const defenders=()=>r.garrison(hq).filter(u=>u.kind!=='boss').length;
    const initial=defenders();
    g.time=200;
    r.hostileAI();
    assert(defenders()<initial);
    for(let i=0;i<6;i++){
      g.time+=100;
      for(const e of g.enemies)if(e.march)e.march.to=0;
      r.hostileAI();
    }
    assert.equal(defenders(),15);
    console.log('OK routine sorties keep 15 line soldiers at headquarters');
  }
  {
    const {g,r,a,t,codec}=make();
    r.coins=3000;
    for(let i=0;i<20;i++)a.toggle(a.enlist('horse',g.p.clone(),{base:t.id}));
    assert.equal(r.coins,1800);
    assert.equal(r.wages().amount,800);
    codec.apply(codec.snapshot());
    g.time=r.payAt;
    r.step();
    assert.equal(r.coins,1800+g.court.salary-800);
    a.orderTroops(3);
    assert.equal(r.wages().amount,0);
    for(const kind of ['shield','bow','spear'])a.toggle(a.allies.find(u=>u.kind===kind&&!u.officer&&!u.watch));
    assert.equal(r.wages().amount,60);
    console.log('OK 20 riders cost 1200 once and 800 per payroll, infantry costs 20 each');
  }
  {
    const { g, r, a, t, talk } = make();
    r.coins = 1000;
    talk(t);
    assert.equal(r.hire('李广'), '');
    const officer = a.allies.find(u => u.officer && u.commander === '李广');
    assert.equal(r.wages().amount, 24);
    a.toggle(officer);
    assert(!officer.following);
    const before = r.coins;
    a.toggle(officer);
    assert.equal(r.coins, before - 90);
    assert.equal(r.wages().amount, 24);
    g.time = r.payAt;
    r.step();
    assert.equal(r.coins, before - 90 + g.court.salary - 24);
    console.log('OK officer costs 90 once and 24 per payroll');
  }
  for (const [kills, salary] of [[0,10],[5,20],[12,30],[30,50],[60,80],[100,120],[180,180],[300,250],[500,340],[800,460],[1200,600]]) {
    const {g,r} = make();
    g.kills = kills;
    g.court.refresh();
    assert.equal(g.court.salary, salary);
    const expected = r.coins + salary - r.wages().amount;
    g.time = r.payAt;
    r.step();
    r.step();
    assert.equal(r.coins, expected);
  }
  {
    const { g, r, a, t, codec, talk } = make();
    assert.deepEqual(r.wages(), { men: 0, amount: 0, remaining: 300 });
    talk(t);
    assert.equal(r.recruit('bow'), '');
    assert.equal(r.coins, 70);
    assert.equal(r.wages().amount, 0);
    a.borrow(['horse', 'spear'], '借兵');
    assert.equal(r.wages().men, 0);
    a.returnBorrowed();
    a.toggle(a.allies[0]);
    assert.equal(r.wages().amount,20);
    assert.equal(r.strength(t).count, 21);
    g.time = 120;
    r.step();
    assert.equal(r.coins, 40);
    const old = JSON.parse(codec.encode());
    delete old.realm.payCycle;
    old.realm.payAt = 121;
    codec.apply(old);
    assert.equal(r.wages().remaining, 181);
    codec.apply(JSON.parse(codec.encode()));
    assert.equal(r.wages().remaining, 181);
    g.time = 300.8;
    r.step();
    assert.equal(r.coins, 40);
    const d = JSON.parse(codec.encode());
    codec.apply(d);
    assert.equal(r.payAt, 301);
    g.time = 301;
    r.step();
    r.step();
    assert.equal(r.coins, 30);
    codec.apply(JSON.parse(codec.encode()));
    r.step();
    assert.equal(r.coins, 30);
    g.time = 601;
    r.step();
    assert.equal(r.coins, 20);
    r.coins = 1000;
    assert.equal(r.issue(t),'');
    r.coins=5;
    g.time = 901;
    r.step();
    assert.equal(r.coins, 0);
    assert(r.news.some(e=>/不足/.test(e.message)));
    const legacy = JSON.parse(codec.encode());
    delete legacy.realm.payAt;
    delete legacy.realm.payCycle;
    legacy.army.training.forEach((x, i) => {
      x.period = [45, 70, 95, 270][i];
      x.next = g.time + x.period * 0.5;
    });
    codec.apply(legacy);
    assert.equal(r.payAt, 1201);
    assert.equal(t.drill, 0.5);
    assert.equal(r.drillSeconds(t), 60);
    console.log('OK recruitment, exemptions, payroll boundaries, shortfall and legacy clocks');
  }
  {
    const { g, r, t, a, codec } = make();
    const town = r.towns[0];
    town.owned = true;
    for (let i = 0; i < 17; i++) r.advanceSchool(town, 300);
    assert.equal(r.dispatch('capital', 0, 3), '');
    assert.equal(r.strength(town).waiting, 3);
    assert(r.dispatch('capital', 0, 1));
    r.advanceSchool(town, 300);
    assert.equal(town.trained, 17);
    for (const u of a.allies.filter((u) => u.march)) { r.arrive(u); u.pos.copy(u.home); }
    assert.equal(r.strength(town).count, 20);
    assert.equal(r.strength(t).count, 18);
    r.coins = 3000;
    const before=r.wages().amount;
    assert.equal(r.issue(town),'');
    assert.equal(a.followers,20);
    assert.equal(r.strength(town).room,20);
    assert.equal(r.wages().amount,before+400);
    for(let i=0;i<20;i++)r.advanceSchool(town,300);
    assert.equal(r.strength(town).count,20);
    assert.equal(r.wages().amount,before+400);
    codec.apply(codec.snapshot());
    assert.equal(a.followers,20);
    assert.equal(r.strength(town).count,20);
    const lost = a.allies.find((u) => u.base === 0 && !u.following && u.kind === 'spear');
    a.damage(lost, 10000, 0);
    r.advanceSchool(town, 5);
    const fraction = town.drill;
    codec.apply(JSON.parse(codec.encode()));
    assert.equal(town.drill, fraction);
    r.advanceSchool(town, 300);
    assert.equal(r.strength(town).count, 20);
    for (let i = 0; i < 55; i++) r.advanceSchool(t, 300);
    assert.equal(r.strength(t).count, 60);
    assert.equal(r.strength(town).count, 20);
    assert(codec.valid(JSON.parse(codec.encode())));
    assert.equal(r.issue(town),'');
    assert.equal(a.followers,40);
    assert.equal(r.strength(town).room,20);
    a.orderTroops(3);
    assert.equal(a.followers,0);
    assert.equal(r.strength(town).count,37);
    assert.equal(r.strength(t).count,63);
    assert.equal(r.wages().men,3);
    assert.equal(a.allies.filter(u=>u.reserve).length,0);
    const wages=r.wages().amount;
    codec.apply(codec.snapshot());
    assert.equal(r.wages().amount,wages);
    assert.equal(r.school(town).status,'超编停训');
    r.advanceSchool(town,300);
    assert.equal(r.strength(town).count,37);
    assert.equal(r.recruit('spear',town),'本城已满编');
    const back=a.allies.filter(u=>u.base===0 && u.health && !u.watch);
    for(const u of back.slice(0,17))a.damage(u,10000,0);
    r.advanceSchool(town,300);
    assert.equal(r.strength(town).count,20);
    assert.equal(town.drill,0);
    a.damage(back[17],10000,0);
    assert.equal(r.strength(town).count,19);
    r.advanceSchool(town,60);
    assert.equal(r.strength(town).count,20);
    console.log('OK 40 soldiers return to two recruitment towns, preserve overflow and replenish below 20');
  }
  {
    const { g, r, a, codec } = make();
    for (const t of r.list.filter(t=>!t.owned)) {
      for (let i = 0; i < 40; i++) r.advanceSchool(t, 400);
      assert.equal(r.strength(t).count, t.id===6?50:20);
    }
    assert.equal(g.enemies.length, 358);
    const e = g.enemies.at(-1);
    a.damage(e, 10000, 0);
    const city = r.towns[e.camp];
    g.time = 242;
    a.step(1 / 60);
    assert.equal(r.strength(city).count, r.strength(city).limit-1);
    r.advanceSchool(city, r.drillSeconds(city));
    assert.equal(e.health,0);
    assert.notEqual(g.enemies[e.i],e);
    assert.equal(r.strength(city).count, r.strength(city).limit);
    const fresh = make();
    fresh.codec.apply(JSON.parse(codec.encode()));
    assert.equal(fresh.g.enemies.length, 358);
    assert.equal(fresh.r.strength(fresh.r.towns[0]).count, 20);
    console.log('OK enemy rosters, 50 at headquarters, 20 per region, 48 separate patrols');
  }
  {
    const { g, r, t, a, codec } = make();
    for (const town of r.list) {
      town.owned = true;
      for (let i = 0; i < 45; i++) r.advanceSchool(town, 300);
      const s = r.strength(town);
      assert.equal(s.count, town === t ? 60 : 20);
      if(town===t)assert.deepEqual(s.qty,s.quota);
      else assert.equal(s.qty[town.training],20);
    }
    assert.equal(r.wages().men, 0);
    codec.apply(JSON.parse(codec.encode()));
    assert.equal(a.allies.filter((u) => u.watch).length, 76);
    assert.equal(r.wages().amount, 0);
    assert.equal(a.alive, 440);
    console.log('OK all twenty allied cities, 440 troops plus 76 sentries');
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
