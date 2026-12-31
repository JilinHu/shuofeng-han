// Run with node build.cjs test, then node music-map-test.cjs.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try {
    const p = await browser.newPage({offline:true, viewport:{width:1440,height:900}});
    p.setDefaultTimeout(25000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(() => {
      window.musicLoops = [];
      const wire = GainNode.prototype.connect;
      GainNode.prototype.connect = function (target, ...args) {
        this.outputNode = target;
        return wire.call(this, target, ...args);
      };
      const connect = AudioBufferSourceNode.prototype.connect;
      AudioBufferSourceNode.prototype.connect = function (target,...args) {
        if (this.loop && this.buffer?.duration > 30) { musicLoops.push(target.gain); window.musicBus = target.outputNode.gain; }
        return connect.call(this,target,...args);
      };
    });
    await p.goto(pathToFileURL(path.resolve(__dirname,'test.html')).href);
    await p.waitForFunction(() => window.game && document.getElementById('sleep').hidden);
    await p.click('#fullscreen');
    await p.waitForFunction(() => document.fullscreenElement && document.querySelector('#fullscreen').title === '退出全屏');
    await p.click('#fullscreen');
    await p.waitForFunction(() => !document.fullscreenElement);
    console.log('OK fullscreen');
    await p.waitForFunction(() => musicLoops.length === 2 && musicLoops.some(g => g.value > .7));
    await p.evaluate(() => {
      window.marchGain = musicLoops.find(g => g.value > .7);
      window.battleGain = musicLoops.find(g => g !== marchGain);
      game.g.hurt = game.g.time;
      game.advance(.04);
    });
    await p.waitForFunction(() => battleGain.value > .35 && marchGain.value < .25);
    await p.evaluate(() => { game.g.hurt = -100; });
    await p.waitForFunction(() => marchGain.value > .7 && battleGain.value < .15);
    console.log('OK music transition and release');
    await p.keyboard.press('m');
    const map = p.locator('#atlas');
    const box = await map.boundingBox();
    assert(box.width > 1300 && box.height < 820);
    await p.click('#mapMore');
    await p.click('#allChina');
    assert.equal(await p.locator('#scaleReadout').innerText(),'1.6×');
    assert(await p.evaluate(() => musicBus.value > .35));
    await p.keyboard.press('b');
    const action = id => p.locator('[data-do="' + id + '"]').click();
    const town = await p.evaluate(() => {
      const {g} = game, r = g.realm;
      const t = r.list.find(t => t.owned && t.id !== 'capital' && r.strength(t).room && r.soldiers(t).length);
      r.coins = 1000;
      r.food = 1;
      g.waypoint = {name:'旧路标',x:100,z:10};
      r.soldiers(t)[0].health = 10;
      return {id:t.id, kind:t.training, count:r.soldiers(t).length};
    });
    await action('site-' + town.id);
    await action('merchant');
    await action('buy-1');
    assert.deepEqual(await p.evaluate(() => [game.g.realm.food, game.g.realm.coins,game.g.waypoint.name]), [2,952,'旧路标']);
    await action('other');
    await action('recruit-' + town.kind);
    assert.equal(await p.evaluate(id => game.g.realm.soldiers(game.g.realm.towns[id]).length, town.id), town.count+1);
    await action('leave');
    await action('doctor');
    const med = p.locator('[data-do="medicine"]');
    assert.match(await med.innerText(),/加快医疗.*40 钱/);
    assert((await p.locator('#district').innerText()).includes('随军伤兵'));
    const cash = await p.evaluate(()=>game.g.realm.coins);
    await action('medicine');
    assert.equal(await p.evaluate(()=>game.g.realm.coins),cash-40);
    assert(await p.evaluate(id => game.g.realm.clinic(game.g.realm.towns[id]).seconds > 0 && musicBus.value > .35, town.id));
    await action('leave');
    assert(await p.locator('[data-do="site-' + town.id + '"].chosen').isVisible());
    for (const [key, id] of [['h','journal'], ['l','archive'], ['o','controls'], ['g','court']]) {
      await p.keyboard.press(key);
      await p.locator('#'+id).waitFor();
      await p.waitForTimeout(300);
      assert(await p.evaluate(() => musicBus.value > .35 && musicLoops.length === 2), id);
    }
    await p.evaluate(() => {
      const {g} = game;
      g.p.set(400,0,5);
      g.kills = g.playerKills = 10;
    });
    await p.locator('[data-petition="drill"]').click();
    await p.locator('#submitEdict').click();
    assert.match(await p.locator('#courtCost').innerText(), /已扣 16/);
    assert.match(await p.locator('#courtLog').innerText(), /驿使在途/);
    await p.keyboard.press('m');
    await p.waitForFunction(() => musicBus.value > .35);
    console.log('OK district services, music continuity and remote court');
    await p.setViewportSize({width:390,height:844});
    await p.waitForFunction(() => document.querySelector('#atlas').width === 1560);
    assert((await map.boundingBox()).width < 390);
    assert.deepEqual(errors,[]);
    console.log('OK widescreen and portrait map',box);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode=1; });
