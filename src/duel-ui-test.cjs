// Headless integration test. Freeze only simulation input between screenshots.
// Browser click handlers, animation, menus and the save codec are the game code.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
async function main(){
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try{
    const p=await b.newPage({offline:true,viewport:{width:1366,height:768}});
    const errors=[];
    p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
    p.setDefaultTimeout(35000);
    const press=k=>p.keyboard.press(k);
    const snap=id=>p.screenshot({path:'../outputs/Shuofeng-'+id+'.jpg',quality:94});
    const ready=()=>p.waitForFunction(()=>document.getElementById('sleep').hidden);
    await p.goto(pathToFileURL(resolve('test.html')).href);
    await ready();
    const run=async (round,t)=>p.evaluate(({round,t})=>{
      const {g}=game, ds=()=>g.duel.state;
      let count=0;
      while(ds() && (ds().stage!=='pass' || ds().round!==round || ds().t<t)){
        if (++count>1800) throw Error('timeout in '+ds().stage);
        window.stepWorld(1/60,{});
      }
      if(!ds()) throw Error('duel did not start');
      for(let k=0;k<7;k++) game.advance(0.04);
      return [ds().mine,ds().result,ds().score,ds().lane,ds().t];
    },{round,t});
    await p.evaluate(()=>{
      const {g}=game,r=g.realm;
      g.history.setRate(0);
      while(g.history.bc>129)g.history.advanceToEvent();
      const desk=r.npcs.find((n)=>n.site.id==='capital' && n.kind==='recruiter');
      g.p.set(desk.x,0,desk.z+1.6);
      r.npc=desk;
      r.coins=600;
      if(r.hire('卫青')) throw Error('hire');
      g.ride=true;
      g.facing=Math.PI;
      g.p.set(0,0,-45);
      g.horse.root.position.copy(g.p);
      g.horse.root.rotation.y=g.facing;
      r.hired.get('卫青').pos.set(1.5,0,-46);
      window.stepWorld=g.move;
      g.move=()=>{};
      for(let i=0;i<14;i++)stepWorld(1/60,{});
      game.advance(.04);
    });
    await press('x');
    await p.locator('#duelSelect').waitFor();
    assert.equal(await p.locator('#duelRoster button').count(),2);
    await snap('duel-invite');
    await press('2');
    assert.equal(await p.evaluate(()=>game.g.duel.state?.who),'卫青');
    await run(1,1.34);
    await snap('duel-cue');
    await press('j');
    const hit=await run(1,1.93);
    console.log('First pass',hit);
    assert.equal(await p.locator('[data-move=guard]').count(),0);
    assert.equal(hit[1].winner,0);
    await snap('duel');
    await press('m');
    const save=await p.evaluate(()=>JSON.parse(localStorage.getItem('shuofeng.han.auto')));
    assert.equal(save.duel.who,'卫青');
    await press('m');
    await run(2,1.36);
    await p.mouse.click(490,350,{button:'right'});
    await press('k');
    const miss=await run(2,1.93);
    assert.equal(miss[0],null);
    assert.equal(miss[1].winner,1);
    await run(3,1.35);
    await p.locator('[data-move="strike"]').click();
    assert.deepEqual((await run(3,2.02))[2],[2,1]);
    await run(4,2.02);
    await run(5,1.35);
    await p.mouse.click(490,350);
    assert.deepEqual(await p.evaluate(()=>{
      const s=game.g.duel.state;
      for(let j=0;j<50&&!s.result;j++)stepWorld(1/60,{});
      return [s.score,s.pair[1].health];
    }),[[3,2],0]);
    await p.evaluate(()=>{
      for(let j=0;j<250;j++) stepWorld(1/60,{});
      if(game.g.duel.state)throw Error('stuck in duel');
      game.advance(.04);
    });
    await p.locator('#match').waitFor({state:'hidden'});
    console.log('OK real roster, five passes, J, touch, left click, ignored guard and execution');
    const prod=await b.newPage({offline:true,viewport:{width:1280,height:780}});
    prod.setDefaultTimeout(35000);
    prod.on('pageerror',e=>errors.push(e.message));
    await prod.addInitScript((s)=>{if(location.protocol==='file:') localStorage.setItem('shuofeng.han.auto',JSON.stringify(s))},save);
    await prod.goto(pathToFileURL(resolve('../outputs/Shuofeng.html')).href);
    await prod.waitForFunction(()=>document.getElementById('sleep').hidden);
    await prod.locator('#match').waitFor();
    await prod.keyboard.press('m');
    await prod.waitForFunction(()=>document.getElementById('liveClock').textContent.includes('决斗中'));
    await prod.waitForTimeout(1300);
    await prod.keyboard.press('m');
    const later=await prod.evaluate(()=>JSON.parse(localStorage.getItem('shuofeng.han.auto')));
    assert(later.player.time>save.player.time+0.25);
    assert.equal(later.duel.score[0],1);
    assert.deepEqual(errors,[]);
    console.log('OK production reload, visible menu time advances, no repeated settlement');
  }finally{await b.close()}
}
main().catch((e)=>{console.error(e);process.exitCode=1});
