const assert=require('node:assert/strict');
const {Scene}=require('three');
(async()=>{
 const {secondsPerYear}=await import('./chronicle.js');
 const {createBattle}=await import('./battle.js');
 const {createSaveData}=await import('./save.js');
 const {roads,bounds}=await import('./terrain.js');
 const {seats,cities}=await import('./geography.js');
 const {seaAt}=await import('./provinces.js');
 function make(){
   const g=createBattle(new Scene(),{obstacles:[],things:[]},{play(){}},()=>{},()=>{});
   return {g,codec:createSaveData(g)};
 }
 const {g,codec}=make();
 assert.equal(bounds.x,920);
 for(const s of [...seats,...cities]){
   assert(!seaAt(s.x,s.z),s.name+' 位于海上');
   assert(roads.some(r=>r.some(([x,z])=>Math.hypot(x-s.x,z-s.z)<2)),s.name+' 无路');
 }
 const r=g.realm;
 for(const kind of ['horse','bow','shield','spear'])assert.equal(r.drillSeconds({training:kind,owned:true}),r.drillSeconds({training:kind,owned:false}));
 assert.equal(g.enemies.length,231);assert.equal(r.list.length,20);
 const old=JSON.parse(codec.encode());
 old.realm.towns.length=7;delete old.realm.campaigns;old.army.enemies.length=82;
 old.army.allies.length=21;old.realm.hired=[];
 old.history.secondsPerYear=72;old.history.elapsed=36;
 assert(codec.valid(old));codec.apply(old);assert.equal(r.hired.size,0);
 assert.equal(g.history.progress,.5);assert.equal(g.enemies.length,231);assert.equal(r.list.length,20);
 assert(codec.valid(JSON.parse(codec.encode())));
 console.log('OK geography, equal drills, migration');
 {
   const {g,codec}=make();
   g.history.step((141-129)*secondsPerYear);
   g.realm.step();
   const campaign=g.realm.campaigns;
   const original=JSON.parse(codec.encode());
   assert.match(g.history.event.fact,/龙城斩获七百人/);
   assert.match(g.history.field.targets()[0].name,/上谷/);
   for(const u of campaign.active()[0].friendly)u.health=0;
   campaign.step();
   assert.equal(campaign.snapshot()[0].phase,'告捷');
   assert.match(g.realm.news[0].message,/龙城告捷.*小队余 0 人/);
   original.realm.campaigns[0].phase='失利';
   original.realm.news[0].message='卫青部 · 龙城 · 失利，汉军余 0 人';
   assert(codec.valid(original));
   codec.apply(original);
   assert.equal(campaign.snapshot()[0].phase,'告捷');
   assert.match(g.realm.news[0].message,/龙城告捷.*小队余 0 人/);
   assert(codec.valid(JSON.parse(codec.encode())));
   console.log('OK Longcheng history survives loss of detachment and legacy reload');
 }
 {
   const {g,codec}=make(),r=g.realm;
   g.history.step(20*secondsPerYear);
   g.history.setRate(0);
   r.step();
   const col=r.campaigns.active()[0], town=r.towns[col.foe];
   assert.equal(col.lead.commander,'霍去病');
   assert.equal(col.lead.maxHP,750);
   col.lead.pos.set(-118,0,-159);
   for(const e of col.enemy)g.army.damage(e,99999,e.yaw);
   r.campaigns.step();
   assert(!town.owned);
   codec.apply(codec.snapshot());
   assert.equal(r.campaigns.active()[0].phase,'攻城');
   for(const e of g.enemies)if(e.camp===town.id)g.army.damage(e,99999,e.yaw);
   for(let i=0;i<600&&!town.owned;i++){
     g.time+=1/20;g.army.step(1/20);r.step();
   }
   assert(town.owned);
   assert(!r.campaigns.active().length);
   codec.apply(codec.snapshot());
   assert(r.towns[1].owned);
   console.log('OK Huo survives reload, marches into Qilian and holds the objective');
 }
 for(const year of [129,121,119]){
   const {g,codec}=make();
   g.history.step((141-year)*secondsPerYear);
   g.history.setRate(0);
   g.realm.step();
   const stats=g.realm.campaigns;
   const cols=stats.active();
   assert.equal(cols.length,year===119?2:1);
   const start=cols.map(t=>t.lead.pos.clone());
   const initial=cols.map(t=>t.enemy[0].pos.clone());
   const contact=new Set(),loss=new Set();
   for(let i=0;i<120*15;i++){
     g.time+=1/15;g.army.step(1/15);g.realm.step();
     if(i===80){
       stats.active().forEach((t,j)=>{
         assert(t.lead.pos.distanceTo(start[j])>4);
         assert(t.enemy[0].pos.distanceTo(initial[j])>3);
       });
       stats.track(cols[0].id);
       const snap=JSON.parse(codec.encode());assert(codec.valid(snap));codec.apply(snap);
       assert.equal(stats.active().length,cols.length);assert.equal(g.waypoint.column,cols[0].id);
     }
     if(i%15===0)for(const t of stats.active()){
       if(t.phase==='交战')contact.add(t.id);
       if(t.enemy.some(e=>e.health<e.maxHP)||t.friendly.some(e=>e.health<e.maxHP))loss.add(t.id);
     }
   }
   g.time+=211;
   stats.step();
   assert(stats.snapshot().every(s=>s.phase==='告捷'));
   console.log(year,stats.snapshot(),contact,loss);
   assert.equal(contact.size,cols.length);assert.equal(loss.size,cols.length);
   assert(codec.valid(JSON.parse(codec.encode())));
 }
})().catch(e=>{console.error(e);process.exitCode=1});
