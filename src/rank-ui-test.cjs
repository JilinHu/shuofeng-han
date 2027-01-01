const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'chrome',
    args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  try {
    const page = await browser.newPage({offline:true,viewport:{width:1440,height:900}});
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(resolve('test.html')).href);
    const ready = () => page.waitForFunction(() => window.game && document.querySelector('#sleep').hidden);
    await ready();
    const key = k => page.keyboard.press(k);
    const ranks = page.locator('.merits [data-action="ranks"]');
    const table = page.locator('#rankBook');
    await page.evaluate(() => {
      const {g} = game;
      g.history.setRate(0);
      g.kills = 3;
      g.playerKills = 1;
      g.court.step();
      g.history.advanceToEvent();
      g.kills = 14;
      g.playerKills = 6;
      g.court.step();
    });
    await key('h');
    assert.deepEqual(await page.locator('.merits b').allTextContents(), ['屯长','0','6','8','14','38']);
    await ranks.click();
    assert.equal(await table.locator('tbody tr').count(),11);
    assert.deepEqual(await table.locator('.outfits strong').allTextContents(), ['玄铁战甲','银鳞战甲','鎏金战甲']);
    assert.match(await table.locator('.outfits [aria-current=true]').innerText(), /新卒 · 穿戴中/);
    assert.match(await table.innerText(),/最高 · 大将军/);
    assert.match(await table.locator('tr[aria-current=true]').innerText(),/前138年/);
    await page.screenshot({path:'../outputs/ranks.jpg'});
    await ranks.click();
    assert(await page.locator('#journal .leaves').isVisible());
    await key('g');
    await page.click('#submitEdict');
    await page.reload();
    await ready();
    await key('h');
    await ranks.click();
    assert.deepEqual(await page.locator('.merits b').allTextContents(), ['屯长','0','6','8','14','22']);
    assert.match(await table.locator('tbody tr').nth(1).innerText(),/前141年/);
    for (const width of [1024,800,375]) {
      await page.setViewportSize({width,height:790});
      assert(await table.evaluate(t=>t.scrollWidth<=t.clientWidth+1));
    }
    await page.screenshot({path:'../outputs/rank-mobile.jpg'});
    await table.locator('[data-action="ranks"]').click();
    assert(await ranks.isVisible());
    assert.deepEqual(errors,[]);
    console.log('OK rank dates, kills, cost, reload, desktop and phone');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
