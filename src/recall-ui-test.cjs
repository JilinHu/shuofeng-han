const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');
(async()=>{
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try{
    const p=await b.newPage({offline:true,viewport:{width:1366,height:768}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(pathToFileURL(resolve('test.html')).href);
    await p.waitForFunction(()=>window.game && document.querySelector('#sleep').hidden);
    await p.evaluate(()=>{window.requestAnimationFrame=()=>0;});
    await p.waitForTimeout(400);
    await p.evaluate(()=>{
      const {g}=game;
      g.army.step=()=>{};
      window.setup=([x,z,hx,hz,yaw])=>{
        g.reset();
        g.p.set(x,0,z);
        g.angle=Math.PI-yaw;
        g.facing=g.horse.root.rotation.y=yaw;
        g.horse.root.position.set(hx,0,hz);
        g.army.selected=null;
        game.advance(1/60);
      };
    });
    for(const [name,coords,run] of [
      ['beside',[0,11.65,2.9,11.65,Math.PI],false],
      ['city gates',[0,-33,1.91,9.51,Math.PI],false],
      ['sprinting',[0,-43,-19,-43,Math.PI/2],true],
    ]){
      await p.evaluate(x=>setup(x),coords);
      if(run){await p.keyboard.down('Shift');await p.keyboard.down('w');}
      await p.keyboard.press('q');
      const result=await p.evaluate(()=>{
        const {g,keys,advance,scene,camera,renderer}=game;
        let i=0, hp=g.horse.root.position;
        for(;i<900;i++){
          g.move(1/60,keys());
          if(g.target?.kind==='horse'||!g.calling)break;
        }
        advance(1/60);renderer.render(scene,camera);
        const prompt=document.querySelector('#prompt');
        return {frames:i+2,approaching:g.calling,dist:g.p.distanceTo(hp),pos:hp.toArray(),speed:g.speed,
          hint:prompt.hidden?'':prompt.textContent,status:document.querySelector('#charge').textContent};
      });
      console.log(name,result);
      assert(result.hint.includes('上马') && !result.status.includes('赶来'));
      if(run)assert(result.speed>4 && result.approaching);
      if(name==='beside')assert(result.frames<=3);
      if(name==='city gates')await p.screenshot({path:'../outputs/Shuofeng-call-ready.jpg',quality:94});
      await p.keyboard.press('e');
      assert(await p.evaluate(()=>game.g.transfer?.up && !game.g.calling));
      if(run){await p.keyboard.up('w');await p.keyboard.up('Shift');}
      assert(await p.evaluate(()=>{
        for(let i=0;i<240 && game.g.transfer;i++)game.g.move(1/60,{});
        return game.g.ride;
      }));
    }
    assert.deepEqual(errors,[]);
    console.log('OK live Q/E, near, both gates, sprinting and mounting');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
