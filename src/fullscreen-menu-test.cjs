// Check the offline release with Chrome in fullscreen and after window resizing.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  try {
    const page = await browser.newPage({offline:true, viewport:{width:1920,height:1080}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(resolve('../index.html')).href);
    await page.click('#fullscreen');
    await page.waitForFunction(() => !!document.fullscreenElement);
    for (const [width,height] of [[1920,1080],[1280,720],[2560,1440],[1024,768],[1440,900]]) {
      await page.setViewportSize({width,height});
      for (const [key,id] of Object.entries({m:'grid',b:'district', h:'journal', g:'court', l:'archive', o:'controls'})) {
        await page.keyboard.press(key);
        await page.locator('#'+id).waitFor();
        const result = await page.evaluate(id => {
          const section = document.getElementById(id);
          const rect = el => el.getBoundingClientRect();
          const box = rect(section.parentElement);
          const fits = el => rect(el).top >= 0 && rect(el).bottom <= innerHeight && rect(el).right <= innerWidth;
          return box.width >= innerWidth*.9 && box.height >= innerHeight*.9 &&
            fits(section.parentElement) && fits(document.querySelector('#resume')) &&
            fits(document.querySelector('#close')) && section.scrollWidth <= section.clientWidth + 1;
        }, id);
        assert(result, id+' '+width+'x'+height);
      }
      console.log('OK fullscreen menus', width, height);
    }
    await page.keyboard.press('Escape');
    await page.click('#fullscreen');
    await page.waitForFunction(() => !document.fullscreenElement);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
