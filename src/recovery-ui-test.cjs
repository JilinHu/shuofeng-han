const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:930},offline:true});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
  await p.goto(pathToFileURL(path.resolve('test.html')).href);
  const ready=()=>p.waitForFunction(()=>window.game&&document.querySelector('#sleep').hidden);
  await ready();
  await p.evaluate(()=>{
    const {g}=game, r=g.realm;
    g.history.setRate(0);
    while(g.history.bc>105)g.history.advanceToEvent();
    r.coins=1000;
    const desk=r.npcs.find(n=>n.kind==='recruiter'&&n.site.id==='capital');
    g.p.set(desk.x,0,desk.z+1.7);r.npc=desk;
    const err=r.hire('卫青');
    if(err)throw Error(err);
    const u=r.hired.get('卫青');
    u.pos.set(200,0,42);
    g.army.damage(u,9999,u.yaw,0,false,'melee');
    g.p.set(0,0,12);game.advance(.03);
  });
  await p.keyboard.press('b');
  await p.locator('[data-do="site-9"]').click();
  assert.equal(await p.locator('#localKind').count(),0);
  assert.match(await p.locator('.localDrill').innerText(),/盾兵/);
  assert.equal(await p.locator('#district .localDrill').count(),1);
  assert.match(await p.locator('#district .infirmary').innerText(),/卫青/);
  await p.screenshot({path:'../outputs/Shuofeng-recovery.jpg',quality:94});
  await p.keyboard.press('m');
  await p.click('#mapCommand');
  assert.match(await p.locator('#returningGenerals').innerText(),/卫青/);
  await p.keyboard.press('l');
  await p.locator('[data-save="write1"]').click();
  await p.reload();await ready();
  assert.equal(await p.evaluate(()=>game.g.realm.towns[9].training),'shield');
  const before=await p.evaluate(()=>game.g.realm.hired.get('卫青').health);assert.equal(before,0);
  await p.evaluate(()=>{
    const {g}=game;
    g.time=g.realm.hired.get('卫青').respawn+1;
    g.realm.step();game.advance(.03);
  });
  await p.keyboard.press('m');
  await p.locator('[data-officer="卫青"]').waitFor({timeout:5000});
  assert.equal(await p.locator('#returningGenerals').innerText(),'');
  assert.deepEqual(errors,[]);
  console.log('OK fixed regional school, injury timer in district and map, reload, Wei Qing returned to command');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
