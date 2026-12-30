const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
(async () => {
  const b = await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true,
    args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try {
    const errors=[];
    const p = await b.newPage({offline:true,viewport:{width:1440,height:960}});
    p.on('pageerror', e=>{errors.push(e.stack); console.error(e.stack);});
    await p.goto(pathToFileURL(resolve('test.html')).href);
    await p.waitForFunction(()=>window.game && document.getElementById('sleep').hidden);
    await p.evaluate(()=>game.g.history.setRate(0));
    const site=id=>p.locator('[data-do="site-'+id+'"]').click();
    const send=()=>p.locator('[data-do=dispatch]').click();
    const choose=async(id,n)=>{
      await p.selectOption('#toSite',String(id));
      await p.selectOption('#toCount',String(n));
    };
    const options=()=>p.locator('#toSite optgroup[label="驰援汉城"] option').evaluateAll(nodes=>nodes.map(n=>n.value));
    await p.keyboard.press('b');
    await site(15);
    assert.equal(await p.locator('#toSite,[data-do="source"],[data-do="dispatch"],[data-do="follow"]').count(),0);
    await site(20);
    assert.deepEqual(await options(),['capital','10']);
    assert.equal(await p.locator('#troopKind').count(),0);
    await choose(10,2);
    assert.equal(await p.locator('#toCount option').count(),6);
    await p.locator('.panel').screenshot({path:'../outputs/relay-district.jpg',quality:94});
    await send();
    await choose('capital',2);
    await send();
    await site(9);
    assert.deepEqual(await options(),['capital']);
    await site('capital');
    await choose(9,2);
    assert.equal(await p.locator('#toCount option').count(),await p.evaluate(()=>game.g.realm.available(game.g.realm.towns.capital).filter(u=>u.kind==='shield').length));
    await send();
    assert(await p.evaluate(()=>game.g.army.allies.filter(u=>u.march?.to===9).every(u=>u.kind==='shield')));
    for(const width of [1440,850,375,320]){
      await p.setViewportSize({width,height:900});
      assert(await p.evaluate(()=>{
        const row=document.querySelector('.marchOrder'), panel=document.querySelector('.panel');
        return row.scrollWidth<=row.clientWidth+1 && panel.scrollWidth<=panel.clientWidth+1;
      }),'overflow at '+width);
    }
    await p.setViewportSize({width:1440,height:960});
    const march=()=>p.evaluate(()=>{
      const {g}=game, a=g.army;
      // Exercise terrain collision and both sets of city gates without random raids.
      for(const u of g.enemies){u.health=0;u.respawn=1e6;}
      const parties=a.allies.filter(u=>u.march);
      const original=parties.map(u=>({dest:u.march.to,kind:u.kind}));
      for(let i=0;i<30*180 && parties.some(u=>u.march);i++){g.time+=1/30;a.step(1/30);}
      for(let i=0;i<30*12;i++){g.time+=1/30;a.step(1/30);}
      return parties.map((u,i)=>[original[i].dest,u.base,u.kind,original[i].kind,!!u.march,g.realm.available(g.realm.towns[u.base]).includes(u),Math.round(u.pos.x),Math.round(u.pos.z),u.march?.index]);
    });
    const arrived=await march();
    console.log('Arrival',JSON.stringify(arrived));
    assert.equal(arrived.length,6);
    assert(arrived.every(([to,base,kind,original,moving,ready])=>to===base&&kind===original&&!moving&&ready));
    await site('capital');
    await choose(10,2);
    await send();
    assert(await p.evaluate(()=>game.g.army.allies.filter(u=>u.march?.to===10&&u.kind==='bow').length===2));
    const relay=await march();
    console.log('Arrival via capital',JSON.stringify(relay));
    assert.equal(relay.length,2);
    assert(relay.every(([to,base,kind,original,moving,ready])=>to===base&&kind===original&&!moving&&ready));
    assert.deepEqual(errors,[]);
    console.log('OK enemy read-only, same class, Chang’an relay, matching departure counts and compact layout');
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
