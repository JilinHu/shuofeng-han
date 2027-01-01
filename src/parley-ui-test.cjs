const { chromium }=require('playwright');
const { pathToFileURL }=require('node:url');
const { resolve }=require('node:path');
const assert=require('node:assert/strict');

(async()=>{
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',
    args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try {
    const p=await b.newPage({offline:true,viewport:{width:1440,height:900}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(pathToFileURL(resolve('test.html')).href);
    await p.waitForFunction(()=>window.game && document.querySelector('#sleep').hidden);
    await p.evaluate(()=>{
      const {g}=game;
      g.history.setRate(0);
      g.realm.coins = 3000;
      g.army.orderTroops(4);
      g.p.set(0,0,-38);
      g.army.allies.filter(u=>u.following).forEach((u,i)=>u.pos.set(i%7*2-6,0,-36+Math.floor(i/7)*2));
      g.angle=0;
      window.originalRandom=Math.random;
      Math.random=()=>.99;
    });
    await p.locator('#parley').click();
    assert.deepEqual(await p.evaluate(()=>[game.g.siege.gates[0].mode,!!game.g.parley.active]),['sealed',false]);
    await p.evaluate(()=>{
      const {g}=game;
      g.parley.restore();
      Math.random=()=>.01;
    });
    await p.keyboard.press('5');
    await p.waitForFunction(()=>game.g.parley.active && document.querySelector('#parley').disabled);
    await p.evaluate(()=>{
      Math.random=originalRandom;
      const {g,archive}=game;
      const save=archive.codec;
      const data=JSON.parse(save.encode());
      if(data.parley.active!==0)throw Error('missing truce');
      save.apply(data);
      const line=g.parley.active;
      if(!line || line.orders.size!==8 || g.siege.gates[0].mode!=='sortie')throw Error('formation lost');
      const allies=g.army.allies.filter(u=>u.following);
      const before=allies.map(u=>[u.pos.clone(),u.health]);
      g.army.orderTroops(1);
      g.army.orderTroops(2);
      const foe=[...line.orders.keys()][0], hp=foe.health;
      g.army.damage(foe,9999,0);
      for(let i=0;i<1600&&!line.formed;i++)g.move(1/60,{});
      if(!line.formed||line.ready!==line.orders.size||foe.health!==hp)throw Error('line failed');
      for(const [u,{dest}] of line.orders)if(u.pos.z<=g.siege.gates[0].front || u.speed || u.pos.distanceTo(dest)>.01)
        throw Error('defender not ready');
      if(allies.some((u,i)=>u.pos.distanceTo(before[i][0])>.001||u.health!==before[i][1]))throw Error('premature combat');
      game.advance(.033);
    });
    await p.screenshot({path:'../outputs/parley.jpg'});
    await p.evaluate(()=>{
      const {g}=game;
      for(let i=0;i<155;i++)g.move(1/60,{});
      if(g.parley.active||!g.enemies.some(u=>u.camp===0&&u.active))throw Error('battle did not resume');
    });
    assert.deepEqual(errors,[]);
    console.log('OK refusal, sortie, saved truce, full formation and release');
  } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
