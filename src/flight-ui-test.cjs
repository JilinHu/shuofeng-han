// Frame-accurate shots from real pointer input, without touching an existing campaign.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 try{
   const p=await browser.newPage({offline:true,viewport:{width:1366,height:768}});
   const errors=[];
   p.on('pageerror',e=>{errors.push(e.message); console.error(e.stack)});
   await p.goto(pathToFileURL(resolve('test.html')).href);
   await p.waitForFunction(()=>window.game&&document.querySelector('#sleep').hidden);
   await p.mouse.move(683,384);
   await p.evaluate(()=>{
     window.requestAnimationFrame=()=>0;
     const {g}=game;
     g.army.step=()=>{};
     g.p.set(4.21,0,7.07);
     if(!g.gear.equip('bow'))throw Error('rack');
     g.angle=0;g.facing=Math.PI;g.pitch=.012;
     g.p.set(-8,0,-32);
     window.victim=g.enemies.find(u=>u.kind==='bow');
     victim.pos.set(-7.22,0,-49);victim.yaw=0;
     window.frames=n=>{for(let i=0;i<n;i++)game.advance(1/60)};
   });
   await p.waitForTimeout(400);
   const frame=async(n,name)=>{
     const status=await p.evaluate(n=>{
       frames(n);
       const {camera,g,renderer,scene}=game;
       renderer.render(scene,camera);
       const note=document.querySelector('#shotNote');
       return {text:note.hidden?'':note.innerText,flight:scene.getObjectByName('arrowFlight').visible,
        heads:scene.getObjectByName('arrowHead').count,arrows:scene.getObjectByName('playerShaft').count,
        bow:scene.getObjectByName('playerArrow').visible,ring:!document.querySelector('#looseRing').hasAttribute('hidden'),
        hp:victim.health,zoom:(camera.position.z-g.p.z)/Math.cos(g.pitch)};
     },n);
     if(name)await p.screenshot({path:'../outputs/Shuofeng-flight-'+name+'.jpg',quality:95});
     return status;
   };
   const base=await frame(160);
   assert(Math.abs(base.zoom-3.55)<.01);
   await p.mouse.down();
   const drawn=await frame(58,'draw');
   assert(drawn.bow&&!drawn.flight);
   await p.mouse.up();
   const shot=await frame(6,'shot');
   console.log('Flight',shot);
   assert(!shot.bow&&shot.ring&&shot.flight&&shot.heads===1&&shot.text==='已发射');
   const hit=await frame(14,'hit');
   console.log('Impact',hit);
   assert(hit.hp<base.hp && hit.text==='命中' && hit.flight && !hit.heads);
   const cleared=await frame(36);
   assert(!cleared.flight&&!cleared.ring&&!cleared.text&&!cleared.arrows);
   await p.evaluate(()=>{
     const {g}=game;
     g.ride=true;g.pitch=.26;g.horse.root.position.copy(g.p);g.horse.root.rotation.y=Math.PI;
   });
   await p.mouse.down({button:'right'});
   await p.mouse.down();
   await frame(66,'mounted');
   await p.mouse.up();
   const flight=await frame(5,'horse');
   assert(flight.flight&&flight.ring);
   await p.mouse.up({button:'right'});
   const dirt=await frame(38);
   assert(!dirt.flight&&dirt.arrows===1);
   assert.equal((await frame(245)).arrows,0);
   assert.deepEqual(errors,[]);
   console.log('OK zoom, loose, enemy hit, mounted shot, embedded arrow and cleanup');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
