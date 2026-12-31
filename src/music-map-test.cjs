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
      const connect = AudioBufferSourceNode.prototype.connect;
      AudioBufferSourceNode.prototype.connect = function (target,...args) {
        if (this.loop && this.buffer?.duration > 30) musicLoops.push(target.gain);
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
    assert.equal(await p.locator('#scaleReadout').innerText(),'1.0×');
    await p.setViewportSize({width:390,height:844});
    await p.waitForFunction(() => document.querySelector('#atlas').width === 1560);
    assert((await map.boundingBox()).width < 390);
    assert.deepEqual(errors,[]);
    console.log('OK widescreen and portrait map',box);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode=1; });
