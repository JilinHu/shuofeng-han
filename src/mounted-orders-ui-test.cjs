const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  });
  try {
    const p = await browser.newPage({offline:true, viewport:{width:1440,height:900}});
    const errors = [];
    p.on('pageerror', e => {errors.push(e.message); console.error(e.stack);});
    const key = k => p.keyboard.press(k);
    const prompt = () => p.locator('#prompt').textContent();
    const tick = (n=2) => p.evaluate(n => {
      for (let i=0;i<n;i++) game.g.move(1/60, {});
      game.advance(1/60);
    },n);
    await p.goto(pathToFileURL(resolve('test.html')).href);
    await p.waitForFunction(() => window.game && document.querySelector('#sleep').hidden);
    const sendKey=init=>p.evaluate(init=>{
      const el=document.activeElement;
      const opts={bubbles:true,cancelable:true,...init};
      const consumed=!el.dispatchEvent(new KeyboardEvent('keydown',opts));
      el.dispatchEvent(new KeyboardEvent('keyup',opts));
      return consumed;
    },init);
    const atlas=p.locator('#atlas');
    await key('m');
    assert(await atlas.isVisible());
    await key('m');
    assert(await p.locator('#menu').isHidden());
    for(const init of [{key:'m'},{key:'M',code:'Unidentified'},{keyCode:77},{key:'Process',code:'KeyM',isComposing:true}]){
      assert(await sendKey(init));
      assert(await atlas.isVisible());
      await sendKey({...init,repeat:true});
      assert(await atlas.isVisible());
      assert(await sendKey(init));
      assert(await p.locator('#menu').isHidden());
    }
    assert(!await sendKey({key:'m',ctrlKey:true}));
    assert(await p.locator('#menu').isHidden());
    await key('b');
    await p.locator('#toSite').focus();
    await key('m');
    assert(await atlas.isVisible());
    await key('m');
    assert(await p.locator('#menu').isHidden());
    console.log('OK atlas shortcut on foot, alternate M events, key repeat and focused military controls');
    await key('e');
    await tick(200);
    assert.equal(await prompt(),'');
    assert(await p.locator('#prompt').isHidden());
    assert.doesNotMatch(await p.locator('#guide').textContent(),/下马/);
    assert.equal(await p.locator('#call').textContent(),'下马');
    assert.equal(await p.locator('#use').textContent(),'交互');
    await key('e');
    await tick(150);
    assert(await p.evaluate(() => game.g.ride && !game.g.transfer));
    await key('m');
    assert(await p.locator('#atlas').isVisible());
    await key('m');
    assert(await p.locator('#menu').isHidden());
    assert(await p.evaluate(() => game.g.ride));
    console.log('OK E mounts, no persistent dismount prompt, M toggles mounted atlas, touch controls retained');

    // Hire at the regular desk, then arrange the two volunteers in the yard.
    await key('q');
    await tick(155);
    assert(await p.evaluate(() => !game.g.ride && !game.g.transfer));
    await p.evaluate(() => {
      const {g}=game, r=g.realm;
      const desk=r.npcs.find(n=>n.site.id==='capital' && n.kind==='recruiter');
      const start=g.p.clone();
      r.coins=600;
      g.p.set(desk.x,0,desk.z+1.5);
      r.npc=desk;
      const issue=r.recruit('bow') || r.hire('李广');
      if(issue) throw Error(issue);
      window.recruit=g.army.allies.find(u=>u.contract);
      window.general=r.hired.get('李广');
      g.army.toggle(general);
      g.p.copy(start);
      g.angle=0;
    });
    await key('q');
    await key('e');
    await tick(200);
    assert(await p.evaluate(() => game.g.ride && !game.g.transfer));
    await p.evaluate(() => {
      const {g}=game;
      // The south gate approach keeps the standing garrison outside targeting range.
      g.p.set(0,0,39);
      g.horse.root.position.copy(g.p);
      for(const [u,dx,dz] of [[recruit,0,-4.9],[general,3.3,-.6]]) {
        u.home.copy(g.p);
        u.home.x+=dx; u.home.z+=dz;
        u.pos.copy(u.home);
        u.slot.copy(u.home);
      }
      g.angle=0;
      game.advance(.02);
    });
    assert.match(await prompt(), /^E弓手.*随行/);
    await key('e');
    await tick();
    assert(await p.evaluate(() => recruit.following && !general.following && game.g.ride && !game.g.transfer));
    assert.match(await prompt(), /^E弓手.*回防/);
    await key('e');
    assert(await p.evaluate(() => !recruit.following && game.g.ride));
    await p.evaluate(() => {game.g.angle=Math.PI/2;game.advance(.02);});
    assert.match(await prompt(), /^E李广.*随行/);
    await key('e');
    await tick();
    assert(await p.evaluate(() => general.following && !recruit.following && game.g.ride));
    await p.evaluate(() => game.g.army.select(recruit));
    await tick();
    assert.match(await prompt(), /^E弓手.*随行/);
    await key('e');
    await tick();
    assert(await p.evaluate(() => general.following && recruit.following && game.g.ride && !game.g.transfer));
    await key('q');
    assert(await p.evaluate(() => game.g.transfer?.up === false));
    await tick(160);
    assert(await p.evaluate(() => !game.g.ride && !game.g.transfer && recruit.following && general.following));
    assert.equal(await p.locator('#call').textContent(),'唤马');
    assert.deepEqual(errors,[]);
    console.log('OK mounted E follows and dismisses recruits, officers and selected troops, Q preserves orders');
  } finally {await browser.close();}
})().catch(e=>{console.error(e); process.exitCode=1;});
