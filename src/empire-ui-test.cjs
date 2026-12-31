const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 try{
  const p=await browser.newPage({viewport:{width:1540,height:1030},offline:true});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
  await p.goto(pathToFileURL(path.resolve('test.html')).href);
  await p.waitForFunction(()=>window.game&&document.querySelector('#sleep').hidden);
  await p.evaluate(()=>{
    const {g}=game;g.history.step(22*g.history.snapshot().secondsPerYear);g.history.setRate(0);
    g.time+=.3;g.realm.step();
    for(let i=0;i<290;i++){g.time+=.05;g.army.step(.05);g.realm.step()}
  });
  await p.keyboard.press('m');
  await p.waitForSelector('#northern button',{timeout:5000});
  assert.equal(await p.locator('#northern button').count(),2);
  await p.screenshot({path:'../outputs/Shuofeng-empire.jpg',quality:95});
  await p.locator('#northern button').first().click();
  assert.equal(await p.evaluate(()=>game.g.waypoint.column),3);
  await p.locator('#hereMap').click();
  await p.screenshot({path:'../outputs/empire-zoom.jpg',quality:94});
  assert.equal(await p.locator('#scaleReadout').textContent(),'3.0×');
  await p.locator('#allChina').click();
  assert.equal(await p.locator('#scaleReadout').textContent(),'1.6×');
  const out=await p.evaluate(()=>{
    const g=game.g,steps=[];
    for(let j=0;j<9;j++){
      for(let i=0;i<200;i++){g.time+=.05;g.army.step(.05);g.realm.step()}
      steps.push(g.realm.campaigns.active().map(c=>[c.id,c.phase,c.friendly.length,c.enemy.length,Math.round(c.lead?.pos.x),Math.round(c.lead?.pos.z)]));
    }
    return {steps,states:g.realm.campaigns.snapshot(),stats:game.stats()};
  });
  console.log(JSON.stringify(out));
  for(const id of [3,4])assert(out.steps.some(a=>a.some(c=>c[0]===id&&c[1]==='交战')));
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
