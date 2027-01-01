const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const p=await b.newPage({offline:true,viewport:{width:1366,height:768}});
 const errors=[];
 p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
 const snap=name=>p.screenshot({path:'../outputs/Shuofeng-city-'+name+'.jpg',quality:94});
 try{
  await p.goto(pathToFileURL(resolve('test.html')).href);
  await p.waitForFunction(()=>window.game&&document.getElementById('sleep').hidden);
  await p.mouse.move(683,384);
  await p.keyboard.press('m');await p.waitForTimeout(850);await snap('atlas');
  await p.keyboard.press('m');await p.waitForTimeout(600);
  const result=await p.evaluate(()=>{
   const {g,town,advance}=game;
   window.requestAnimationFrame=()=>0;
   g.p.set(-250,0,-168);g.facing=Math.PI;g.angle=0;g.pitch=.04;
   for(let i=0;i<32;i++)advance(1/30);
   return [town.people.length,g.siege.snapshot(),game.stats()];
  });console.log(result);
  await p.waitForTimeout(460);
  async function render(name,view){
    await p.evaluate(view=>{
      const {camera,scene,renderer,level}=game;
      if(view){camera.position.set(...view.slice(0,3));camera.lookAt(...view.slice(3));camera.updateMatrixWorld();level.update(camera);}
      renderer.render(scene,camera);
    },view);
    await snap(name);
  }
  await render('gate');
  const log=await p.evaluate(()=>{
    const {g,advance}=game;
    const c=g.siege.gates.find(s=>s.id===5);
    const step=(n,k)=>{for(let i=0;i<n;i++)g.move(1/60,k);};
    const forward={KeyW:true};
    g.p.set(-236,0,-182);step(90,forward);const wall=g.p.z;
    g.p.set(-250,0,-182);step(90,forward);const z=g.p.z;
    const before=c.mode;step(80,{KeyJ:true});const hp=c.hp;
    const codec=game.archive.codec;
    const save=codec.decode(codec.pack(codec.encode()));g.siege.restore();codec.apply(save);
    const restored=c.hp;
    step(930,{KeyJ:true});const after=c.mode;
    step(97,forward);const entered=g.p.z;
    const u=g.civilians.find(a=>a.town===5 && a.pos.x>-226);
    g.p.set(u.pos.x,0,u.pos.z+1.65);g.facing=Math.PI;g.angle=0;
    step(132,{KeyJ:true});const life=u.health;
    g.p.set(0,0,-44);step(80,{});const rush=g.siege.gates[0].mode;
    g.p.set(9,0,32);for(let i=0;i<20;i++)advance(1/30);
    return {wall,z,before,hp,restored,after,entered,life,rush};
  });
  console.log(log);
  await p.addStyleTag({content:'body>*:not(canvas){display:none!important}'});
  await render('capital',[57,64,105,0,0,17]);
  await render('market',[22,3.7,39,11,1.25,28]);
  await p.evaluate(()=>{
    const {g}=game;
    const s=game.archive.codec.snapshot();
    delete s.player.gates;
    game.archive.codec.apply(s);
    if(!g.siege.gates.every(c=>c.mode==='quiet'))throw Error('pre-siege save');
  });
  const assault=await p.evaluate(()=>{
    const {g}=game;
    const c=g.siege.gates[0];
    const step=n=>{for(let i=0;i<n;i++)g.move(1/60,{});};
    g.p.set(0,0,-48);step(280);
    const outside=g.enemies.filter(e=>e.camp===0&&e.pos.z>c.front).length;
    const town=g.siege.gates.at(-1);
    g.reset(true);
    g.realm.coins=3000;
    g.p.set(0,0,2);g.army.orderTroops(4);
    const a=g.army.allies.filter(u=>u.following);
    g.p.set(-250,0,-171);
    a.forEach((u,i)=>{u.pos.set(-250+i%5*1.8-3.6,0,-173+Math.floor(i/5)*1.9);});
    step(20);const closed=town.mode;g.army.orderTroops(1);
    step(300);
    const cavalryDamage = town.max - town.hp;
    // Leading the column to the gate brings regular troops into the siege.
    g.p.set(town.x,0,town.front+3);
    step(1140);
    return {outside,closed,cavalryDamage,attacking:a.length,hp:town.hp,inside:a.filter(u=>u.pos.z<town.front).length};
  });
  console.log('Troops',assault);
  assert.ok(assault.outside>0 && assault.closed==='sealed' && assault.cavalryDamage>0 && assault.cavalryDamage<560 && assault.hp===0 && assault.inside>0);
  assert.ok(log.wall>-185 && log.z>-185 && log.z< -183);
  assert.equal(log.before,'sealed');assert.ok(log.hp<560 && log.hp>0);assert.equal(log.restored,log.hp);
  assert.equal(log.after,'breach');assert.ok(log.entered< -185);
  assert.equal(log.life,1);assert.equal(log.rush,'sortie');
  const response=await p.evaluate(()=>{
    const {g}=game, r=g.realm, army=g.army;
    g.reset(true);
    const t=r.towns[3], gate=g.siege.gates.find(c=>c.id===t.id);
    t.owned=true;
    r.establishPosts();
    g.p.set(-400,0,100);
    for(const e of g.enemies){e.health=0;e.respawn=1e6;}
    // Isolate the garrison from supporting tower fire and the player's troops.
    army.towers.step=()=>{};
    const bow=g.enemies.find(e=>e.kind==='bow'&&!e.watch&&e.camp!==t.id);
    bow.health=bow.maxHP;
    bow.pos.set(t.site.x,0,t.site.z+37);
    bow.march={mission:'反攻',from:bow.camp,to:t.id,points:[t.site],index:0,when:g.time};
    const guards=army.allies.filter(u=>u.base===t.id && u.watch);
    let sortie=false, alarm=false;
    for(let i=0;i<1050;i++){
      g.time+=1/30;
      g.siege.step(1/30);
      army.step(1/30);
      if(army.underBowFire(t.id))alarm=true;
      if(guards.some(u=>u.health && u.pos.z>gate.front))sortie=true;
    }
    return [alarm,sortie,bow.health,army.underBowFire(t.id),
      guards.some(u=>u.health && u.pos.z<gate.front && !u.target)];
  });
  console.log('Defence against archers',response);
  assert.deepEqual(response,[true,true,0,false,true]);
  assert.deepEqual(errors,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
