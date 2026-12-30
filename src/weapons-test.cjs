const {Scene}=require('three');
const assert=require('node:assert/strict');
(async()=>{
 const {createBattle}=await import('./battle.js');
 const {createSaveData}=await import('./save.js');
 const noop=()=>{};
 function arena(hz=60,wall=false) {
   const obstacles=wall?[{x:200,z:-4,w:3,d:.3,h:3.5}]:[];
   const things=[{kind:'rack',x:198,z:0,h:2,reach:2.5}];
   let fired=0;
   const g=createBattle(new Scene(),{obstacles,things},{play(k){if(k==='swing')fired++}},noop,noop);
   g.p.set(200,0,0);g.pitch=0;
   g.army.step=noop;
   const e=g.enemies.find(x=>x.kind==='bow');
   e.pos.set(200,0,-9);e.yaw=0;
   const step=(s,k={})=>{for(let i=0;i<Math.round(s*hz);i++)g.move(1/hz,k);};
   return {g,w:g.gear,e,step,count:()=>fired,save:createSaveData(g)};
 }
 for(const hz of [30,60,120]) {
   const {g,w,e,step,count,save}=arena(hz);
   const kinds=g.army.allies.map(x=>x.kind);
   assert(w.equip('crossbow'));
   assert.deepEqual(kinds,g.army.allies.map(x=>x.kind));
   step(2,{primary:true});
   assert.equal(count(),10);
   assert.equal(w.ammo,0);
   assert(w.reload>g.time);
   assert(e.health<e.maxHP);
   const d=save.decode(save.pack(save.encode()));
   const left=w.reload-g.time;
   step(.5);
   save.apply(d);
   assert.equal(w.reload-g.time,left);
   step(left-.1,{primary:true});
   assert.equal(count(),10);
   step(.18,{primary:true});
   assert.equal(count(),11);
   assert.equal(w.ammo,9);
   w.requestReload();
   step(2.45);
   assert.equal(w.ammo,10);
   assert(!w.reload);
   d.player.gear.ammo=11;
   assert(!save.decode(JSON.stringify(d)));
   delete d.player.gear;
   save.apply(d);
   assert.equal(w.kind,'spear');
   assert.equal(w.ammo,10);
   console.log('OK',hz,'Hz exactly 10 shots, automatic and manual reload, old saves and corrupt ammo');
 }
 const shoot=(hold,wall=false)=>{
   const {g,w,e,step,count}=arena(60,wall);
   w.equip('bow');
   step(hold,{primary:true});
   assert(!count());
   step(.8);
   assert.equal(count(),1);
   return e.maxHP-e.health;
 };
 assert(shoot(1)>shoot(.12));
 assert.equal(shoot(1,true),0);
 {
   const {w,g,e,step}=arena();
   assert(w.equip('sword'));
   step(.1,{alt:true});
   assert(g.guard && !g.windup);
   step(.05);
   e.pos.z=-1.55;
   step(.1,{primary:true});step(.55);
   assert.equal(e.guards,1);
   assert(e.health<e.maxHP);
   step(1.3,{primary:true});
   assert(g.windup?.power===1 && !g.attack && !g.guard);
   step(.05);
   assert(g.attack?.kind==='sweep' && g.attack.power===1);
   step(.55);
   g.p.z=-50;
   assert(!w.equip('crossbow'));
   g.racks.push({site:{id:0},kind:'rack',x:201,z:-50,reach:2.5});
   assert(!w.equip('crossbow'));
   g.realm.towns[0].owned=true;
   assert(w.equip('crossbow'));
   g.realm.towns[0].owned=false;
   assert(!w.equip('spear'));
 }
 console.log('OK bow charge and cover, sword slash, raised shield, distance and ownership');
})().catch(e=>{console.error(e);process.exitCode=1;});
