const assert = require('node:assert/strict');
const {Scene}=require('three');
(async()=>{
  const {createBattle}=await import('./battle.js');
  const {createSaveData}=await import('./save.js');
  function world(){
    const g=createBattle(new Scene(),{things:[],obstacles:[]},{play(){}},()=>{},()=>{});
    const r=g.realm,a=g.army,h=g.history,codec=createSaveData(g);
    const talk=(id='capital')=>{
      const site=r.towns[id].site;
      g.p.set(site.x,0,site.z);
      r.npc={kind:'recruiter',site,x:g.p.x,z:g.p.z,reach:3};
    };
    r.coins=4000;
    h.setRate(0);
    return {g,a,r,h,codec,talk};
  }
  {
    const {r,a,g,h,codec,talk}=world();
    talk();
    assert(r.hire('卫青'));
    while(h.bc>105)h.advanceToEvent();
    assert.equal(r.hire('卫青'),'');
    const captain=r.hired.get('卫青');
    captain.pos.set(-370,0,-100);r.trackOfficer('卫青');
    a.damage(captain,9999,captain.yaw,0,false,'melee');
    assert(!captain.health&&!captain.following&&!captain.march&&!g.waypoint);
    assert.equal(captain.respawn,g.time+180);
    assert(r.orderOfficer('卫青',{follow:true}).includes('休养'));
    assert(r.hire('卫青'));
    assert(!g.duel.state);
    g.time+=64;r.step();
    const data=JSON.parse(codec.encode());
    const twin=world();
    twin.codec.apply(data);
    const u=twin.r.hired.get('卫青');
    assert.equal(twin.r.careTime(u),'1分56秒');
    for(let i=0;i<42;i++)twin.r.advanceSchool(twin.r.towns.capital,300);
    assert.equal(twin.r.strength(twin.r.towns.capital).count,60);
    twin.g.time=u.respawn-1;twin.r.step();assert(!u.health);
    twin.g.time=u.respawn;twin.r.step();
    assert.equal(u.health,u.maxHP);assert.equal(u.base,'capital');
    assert(u.reserve&&u.pos.length()<30&&!u.march&&!u.following);
    assert.equal(twin.r.strength(twin.r.towns.capital).count,60);
    assert.equal(twin.r.orderOfficer('卫青',{follow:true}),'');
    assert(twin.codec.valid(JSON.parse(twin.codec.encode())));
    console.log('OK Wei Qing stays past the former cutoff, injured save, capital full, recovery and recall');
  }
  {
    const {r,h,talk,codec}=world();
    while(h.bc>129)h.advanceToEvent();
    r.step();
    const lead=r.campaigns.active()[0].lead;
    assert.equal(lead.maxHP,750);
    const previous=JSON.parse(codec.encode());
    const oldLead=previous.army.allies.find(u=>u.commander==='卫青');
    Object.assign(oldLead,{maxHP:248,health:124});
    codec.apply(previous);
    assert.equal(r.campaigns.active()[0].lead.health,375);
    talk();
    assert.equal(r.hire('卫青'),'');
    const proxy=r.campaigns.active()[0].lead;
    assert.deepEqual([proxy.commander,proxy.health,proxy.maxHP],['卫青部',83,165]);
    codec.apply(JSON.parse(codec.encode()));
    assert.equal(r.hired.get('卫青').maxHP,700);
    console.log('OK hiring a campaign commander updates the old column before saving');
  }
  {
    const {g,r,h,a,talk,codec}=world();
    while(h.bc>129)h.advanceToEvent();r.step();
    const wei=r.campaigns.active()[0].lead;
    a.damage(wei,9999,wei.yaw,0,false,'melee');
    assert(wei.courtGeneral&&!wei.campaign&&!wei.health);
    assert(!r.campaigns.active()[0].friendly.includes(wei));
    talk();assert(r.hire('卫青'));
    codec.apply(JSON.parse(codec.encode()));
    g.time+=181;r.step();
    const posted=r.patient('卫青');
    assert(posted.courtGeneral&&posted.health&&posted.pos.length()<30);
    a.toggle(posted);assert(!posted.following);
    talk();assert.equal(r.hire('卫青'),'');
    assert.equal(a.allies.filter(u=>u.commander==='卫青').length,1);
    assert(codec.valid(JSON.parse(codec.encode())));
    console.log('OK independent campaign general recovers in Chang’an and can be hired once');
  }
  {
    const {r,a,g,codec}=world();
    const t=r.towns[9];
    assert(!r.train(t.id,'bow'));assert(r.train(t.id,'shield'));
    for(let i=0;i<20;i++)r.advanceSchool(t,120);
    assert.equal(r.strength(t).qty.shield,20);assert.equal(r.strength(t).count,20);
    const guards=a.allies.filter(u=>u.base===9&&u.watch);
    assert.equal(guards.length,4);assert.equal(r.garrison(t).length,20);
    assert.equal(r.available(t).length,19);
    assert(!r.available(t).includes(r.hired.get('韩安国')));
    assert(!r.train(9,'horse'));
    a.damage(r.available(t)[0],9999,0);r.advanceSchool(t,240);
    assert.equal(r.strength(t).qty.shield,20);assert.equal(t.training,'shield');
    assert.equal(r.issue(t),'');
    guards.forEach(u=>{a.toggle(u);assert(!u.following&&!u.march);});
    a.orderTroops(3);
    assert.equal(r.dispatch(9,'capital',14),'');
    assert(!guards.some(u=>u.march||u.following));
    const enemy=r.towns[7];
    const watch=g.enemies.find(e=>e.watch&&e.camp===7);
    for(let i=0;i<20;i++)r.advanceSchool(enemy,300);
    assert.equal(r.strength(enemy).room,0);
    a.damage(watch,9999,0);
    g.time+=61;a.step(.03);
    assert(watch.health&&watch.watch);
    const e=g.enemies.find(e=>e.camp===7&&!e.watch&&e.kind==='horse');
    a.damage(e,9999,0);g.time+=241;a.step(.03);
    assert.equal(e.kind,enemy.training);
    assert(codec.valid(JSON.parse(codec.encode())));
    console.log('OK regional training, fixed class at capacity, permanent guards and enemy replacements');
  }
})().catch(e=>{console.error(e);process.exitCode=1});
