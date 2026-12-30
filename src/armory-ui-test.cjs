const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const p=await b.newPage({offline:true,viewport:{width:1366,height:768}});
 const errors=[];
 p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
 p.setDefaultTimeout(12000);
 const press=k=>p.keyboard.press(k);
 const snap=name=>p.screenshot({path:'../outputs/Shuofeng-'+name+'.jpg',quality:94});
 const wait=fn=>p.waitForFunction(fn);
 const right={button:'right'};
 try{
  await p.goto(pathToFileURL(resolve('test.html')).href);
  await wait(()=>document.getElementById('sleep').hidden);
  await p.mouse.move(666,391);
  await press('i');
  await wait(()=>game.g.waypoint?.name==='武器架');
  console.log('racks',await p.evaluate(()=>game.g.racks.map(({x,z})=>[x,z])));
  async function rack(){
    await p.evaluate(()=>{
      const {g}=game;
      g.p.set(4.21,0,7.07);g.angle=.55;g.facing=Math.PI-.55;g.pitch=.12;
      g.army.selected=null;
    });
    await wait(()=>game.g.target?.kind==='rack');
  }
  await rack();
  await snap('rack');
  await press('e');
  await p.locator('#armory').waitFor();
  await snap('armory');
  await press('2');
  await wait(()=>game.g.gear.kind==='sword');
  await p.mouse.down(right);
  await wait(()=>game.g.guard);
  await p.waitForTimeout(420);
  await snap('shield');
  await p.mouse.up(right);
  await wait(()=>!game.g.guard);
  await press('j');
  await wait(()=>game.g.attack?.kind==='sweep');
  await wait(()=>!game.g.attack);
  await rack();
  await press('e');
  await p.locator('[data-weapon="bow"]').click();
  await wait(()=>game.g.gear.kind==='bow');
  async function field() {
    await p.evaluate(()=>{
      const {g}=game;
      g.p.set(0,0,-32);g.angle=0;g.facing=Math.PI;g.pitch=.038;
      g.army.step=()=>{};
      window.victim=g.enemies.find(u=>u.kind==='bow');
      victim.pos.set(.51,0,-41);
      victim.health=victim.maxHP;victim.yaw=0;
      victim.mode='idle';
    });
    await p.mouse.move(685,379);
    await p.waitForTimeout(550);
  }
  await field();
  await p.mouse.down();
  await wait(()=>game.g.gear.draw?.power===1);
  await snap('bow');
  await p.mouse.up();
  await wait(()=>victim.health<victim.maxHP);
  console.log('OK shield, sword, bow hit',await p.evaluate(()=>victim.health));
  await rack();
  await press('e');
  await p.locator('[data-weapon="crossbow"]').click();
  await wait(()=>game.g.gear.kind==='crossbow');
  await field();
  await p.mouse.down(right);
  await wait(()=>game.g.gear.aim);
  await p.mouse.down();
  await wait(()=>game.g.gear.ammo<=7);
  await snap('repeater');
  await wait(()=>game.g.gear.ammo===0);
  await p.mouse.up();
  await p.mouse.up(right);
  assert(await p.evaluate(()=>game.g.gear.reload>game.g.time && victim.health<victim.maxHP));
  await snap('reload');
  await wait(()=>game.g.gear.ammo===10);
  await p.mouse.click(680,381);
  await wait(()=>game.g.gear.ammo===9);
  await press('m');
  await p.reload();
  await wait(()=>document.getElementById('sleep').hidden);
  assert.deepEqual(await p.evaluate(()=>[game.g.gear.kind,game.g.gear.ammo]),['crossbow',9]);
  await press('u');
  await wait(()=>game.g.gear.reload>0);
  await wait(()=>game.g.gear.ammo===10);
  assert.deepEqual(errors,[]);
  console.log('OK real hold, 10 shots, reload, save, reopen and manual reload');
 } catch(e) {
   console.log(await p.evaluate(()=>{const g=window.game?.g;return [g?.gear?.kind,g?.gear?.ammo,g?.gear?.aim,g?.target?.kind,g?.p,window.victim?.health,window.game?.keys(),g?.gear?.shots?.length]}));
   await snap('rack-error');
   throw e;
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
