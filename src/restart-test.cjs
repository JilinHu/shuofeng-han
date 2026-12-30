async function main() {
  const fs = require('node:fs'),
    os = require('node:os'),
    path = require('node:path'),
    assert = require('node:assert/strict');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'shuofeng-playtest-'));
  const channel = process.env.BROWSER_CHANNEL || 'msedge';
  const url = require('node:url').pathToFileURL(
    path.resolve(process.argv[2] || '../outputs/Shuofeng.html'),
  ).href;
  const launch = () =>
    require('playwright').chromium.launchPersistentContext(root, {
      channel,
      headless: true,
      offline: true,
      args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    });
  async function visit(run) {
    const ctx = await launch();
    try {
      const p = ctx.pages()[0] || (await ctx.newPage());
      await p.goto(url);
      await p.waitForFunction(() => document.querySelector('#sleep')?.hidden);
      await run(p);
    } finally {
      await ctx.close();
    }
  }
  try {
    await visit(async (p) => {
      await p.keyboard.press('h');
      await p.locator('[data-action="advance"]').click();
      await p.locator('[data-action="advance"]').click();
      await p.locator('[data-rate="0"]').click();
      await p.keyboard.press('b');
      await p.locator('#toCount').selectOption('5');
      await p.locator('[data-do="dispatch"]').click();
      const s = await p.evaluate(() => JSON.parse(localStorage.getItem('shuofeng.han.auto')));
      console.log('Before browser shutdown', s.history.bc, s.army.allies.filter((u) => u.march).length);
      assert.equal(s.army.allies.filter((u) => u.march).length, 5);
      assert(s.history.bc < 138);
    });
    await visit(async (p) => {
      await p.keyboard.press('b');
      const s = await p.evaluate(() => JSON.parse(localStorage.getItem('shuofeng.han.auto')));
      console.log(
        'Reopened in a new browser process',
        s.history.bc,
        s.army.allies.filter((u) => u.march).length,
      );
      assert(s.history.bc < 138);
      assert.equal(s.army.allies.filter((u) => u.march).length, 5);
      await p.locator('[data-do="site-0"]').click();
      assert.match(await p.locator('#district').innerText(), /汉军 5/);
      assert.equal(await p.evaluate(() => typeof window.game), 'undefined');
    });
    console.log('OK browser restart', channel);
  } finally {
    if (path.dirname(root) === os.tmpdir() && path.basename(root).startsWith('shuofeng-playtest-'))
      fs.rmSync(root, { recursive: true, force: true, maxRetries: 4 });
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
