// Build test.html with node build.cjs test before running this offline check.
const path = require('node:path'),
  { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict'),
  { chromium } = require('playwright');
const TAU = 2 * Math.PI;
async function main() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const p = await browser.newPage({ offline: true, viewport: { width: 1440, height: 900 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.stack));
    const ready = () => p.waitForFunction(() => !!window.game && document.getElementById('sleep').hidden);
    await p.goto(pathToFileURL(path.resolve(__dirname, 'test.html')).href);
    await ready();
    const key = (k) => p.keyboard.press(k);
    const move = (x, y = 450) => p.mouse.move(x, y);
    const angle = () => p.evaluate(() => game.g.angle);
    const pitch = () => p.evaluate(() => game.g.pitch);
    const near = (a, b, eps = 1e-5) => assert.ok(Math.abs(a - b) < eps, a + ' expected ' + b);
    const simulate = (frames) =>
      p.evaluate((n) => {
        for (let i = 0; i < n; i++) game.advance(1 / 60);
      }, frames);
    await key('p');
    const initial = await p.evaluate(() => [game.g.p.z, game.g.angle, game.g.pitch]);
    await p.keyboard.down('ArrowUp');
    await simulate(18);
    await p.keyboard.up('ArrowUp');
    assert.ok(await p.evaluate((z) => !game.g.portrait && game.g.p.z < z - 0.25, initial[0]));
    near(await angle(), initial[1]);
    near(await pitch(), initial[2]);
    await key('r');
    console.log('OK arrow input exits portrait and moves the player without changing the view');
    const widthTo = async (width) => {
      await p.setViewportSize({ width, height: 900 });
      await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => done())));
    };
    for (const width of [1440, 800, 480, 1920]) {
      await widthTo(width);
      for (const x of [30, width / 2 - 50, width - 130]) {
        await move(x);
        const a = await angle();
        await p.mouse.move(x + 100, 450, { steps: 7 });
        near((await angle()) - a, 0.46);
        await simulate(36);
        near((await angle()) - a, 0.46);
        await move(x);
        near(await angle(), a);
      }
      await move(width / 2);
      const k = await pitch();
      await move(width / 2, 510);
      near((await pitch()) - k, 0.0046 * 0.72 * 60);
      await move(width / 2);
      near(await pitch(), k);
      console.log('OK no-button classic linear sensitivity & no off-edge drift at', width);
    }
    assert.equal(await p.evaluate(() => document.pointerLockElement), null);
    for (const [x, sign] of [
      [1915, 1],
      [5, -1],
    ]) {
      await move(x);
      let a = await angle();
      await simulate(165);
      assert.ok(((await angle()) - a) * sign > TAU);
      await p.evaluate(() =>
        window.addEventListener(
          'pointermove',
          () => {
            window.edgeHeading = game.g.angle;
          },
          { once: true, capture: true },
        ),
      );
      await p.mouse.move(960, 450, { steps: 6 });
      a = await p.evaluate(() => window.edgeHeading);
      near(await angle(), a);
      await simulate(30);
      near(await angle(), a);
      await move(1050);
      near(await angle(), a + 0.0046 * 90);
      await move(960);
    }
    console.log(
      'OK continuous rotations left and right; moving back from the edge preserves the new heading',
    );
    await move(6);
    await p.evaluate(() => document.dispatchEvent(new MouseEvent('mouseleave')));
    let a = await angle();
    await simulate(25);
    await move(951);
    near(await angle(), a);
    await key('m');
    await move(50);
    await key('m');
    await move(950);
    near(await angle(), a);
    console.log('OK no jumps after leaving, re-entering and pausing');
    await key('o');
    await p.locator('#sensitivity').fill('70');
    await p.locator('#edgeTurn').uncheck();
    assert.equal(await p.locator('#rideFollow').count(), 0);
    await key('o');
    await move(900);
    a = await angle();
    await move(1000);
    near((await angle()) - a, 0.46 * 0.7);
    await move(1);
    a = await angle();
    await simulate(120);
    near(await angle(), a);
    // Previous versions stored a separate riding preference. It must not
    // disable the new movement scheme or discard unrelated mouse settings.
    await p.evaluate(() => {
      const k = 'shuofeng.camera.v1';
      localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), follow: false }));
    });
    await p.reload();
    await ready();
    await key('o');
    assert.equal(await p.locator('#sensitivity').inputValue(), '70');
    assert.equal(await p.locator('#edgeTurn').isChecked(), false);
    await p.locator('#defaultLook').click();
    assert.equal(await p.locator('#sensitivity').inputValue(), '100');
    assert.equal(await p.locator('#edgeTurn').isChecked(), true);
    await p.locator('#fullSweep').check();
    await key('o');
    console.log('OK persisted sensitivity, optional edge rotation and one-click reset');
    for (const width of [1440, 800, 480, 1920]) {
      await widthTo(width);
      await move(0.1 * width);
      a = await angle();
      await p.mouse.move(0.9 * width, 450, { steps: 7 });
      near((await angle()) - a, TAU);
      await move(0.1 * width);
      near(await angle(), a);
      console.log('OK optional full sweep in both directions at', width);
    }
    for (const mode of ['p', 't']) {
      await key(mode);
      const heading = () =>
        p.evaluate(() => {
          game.advance(1 / 60);
          const m = game.camera.matrixWorld.elements;
          return Math.atan2(m[8], m[10]);
        });
      await move(192);
      const from = await heading();
      await move(960);
      const half = await heading();
      await move(1728);
      const to = await heading();
      near(Math.cos(half - from), -1);
      near(Math.cos(to - from), 1);
      await key(mode);
      console.log('OK complete orbit', mode);
    }
    await key('o');
    await p.locator('#defaultLook').click();
    await key('o');
    await key('r');
    await move(960);
    await move(960, 490);
    // Project the camera boom onto its horizontal axis, ignoring saddle
    // height and the sideways shoulder offset. Use a non-default zoom.
    const cameraDistance = () =>
      p.evaluate(() => {
        const { g, camera } = game;
        const dx = camera.position.x - g.p.x,
          dz = camera.position.z - g.p.z;
        return (dz * Math.cos(g.angle) - dx * Math.sin(g.angle)) / Math.cos(g.pitch);
      });
    await simulate(70);
    const baseDistance = await cameraDistance();
    await p.mouse.wheel(0, -160);
    await simulate(70);
    const footDistance = await cameraDistance();
    assert.ok(footDistance < baseDistance - 0.3);
    const footView = [await angle(), await pitch()];
    await key('e');
    await simulate(165);
    assert.ok(await p.evaluate(() => game.g.ride));
    near(await angle(), footView[0]);
    near(await pitch(), footView[1]);
    near(await cameraDistance(), footDistance, 0.02);
    console.log('OK mounting preserves the walking camera angles and zoom');
    const offset = () =>
      p.evaluate(() =>
        Math.atan2(
          Math.sin(game.g.angle + game.g.facing - Math.PI),
          Math.cos(game.g.angle + game.g.facing - Math.PI),
        ),
      );
    const resting = await offset();
    await move(1240, 490);
    const before = await offset();
    near(before - resting, 0.0046 * 280);
    await simulate(115);
    near(await offset(), before);
    // Dispatch each chord and all its simulation frames in one browser task.
    // This avoids extra movement from browser frames between key events.
    const ride = async (codes, frames) => {
      const step = await p.evaluate(({ codes, frames }) => {
        const { g, advance } = game;
        const send = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));
        const run = (n) => {
          for (let i = 0; i < n; i++) advance(1 / 60);
        };
        // Keep different trials clear of props, units and the city wall.
        g.p.set(-90, 0, 50);
        g.horse.root.position.copy(g.p);
        const { angle, pitch, facing } = g;
        const { x, z } = g.p;
        codes.forEach((code) => send('keydown', code));
        run(frames);
        codes.forEach((code) => send('keyup', code));
        const dx = g.p.x - x,
          dz = g.p.z - z;
        const result = {
          right: dx * Math.cos(angle) + dz * Math.sin(angle),
          forward: dx * Math.sin(angle) - dz * Math.cos(angle),
          turn: g.facing - facing,
          pan: g.angle - angle,
          tilt: g.pitch - pitch,
        };
        send('keydown', 'Space');
        run(60);
        send('keyup', 'Space');
        return result;
      }, { codes, frames });
      near(step.pan, 0);
      near(step.tilt, 0);
      return step;
    };
    for (const [k, sign] of [
      ['KeyA', -1],
      ['KeyD', 1],
      ['ArrowLeft', -1],
      ['ArrowRight', 1],
    ]) {
      const step = await ride([k], 94);
      near(step.turn, 0);
      assert.ok(sign * step.right > 2.4, k + ' did not strafe relative to the view');
      near(step.forward, 0, 0.03);
    }
    console.log('OK mounted A/D and arrows follow the screen even when the horse faces away');
    for (const [k, sign, mouseX] of [
      ['KeyS', -1, 1240],
      ['KeyW', 1, 680],
      ['ArrowDown', -1, 1100],
      ['ArrowUp', 1, 850],
    ]) {
      await move(mouseX, 490);
      const step = await ride([k], 18);
      assert.ok(sign * step.forward > 0.2, k + ' did not move along the view');
      near(step.right, 0, 0.03);
    }
    await move(1210, 490);
    const diagonal = await ride(['KeyW', 'ArrowLeft'], 32);
    assert.ok(diagonal.right < -0.25 && diagonal.forward > 0.25);
    near(diagonal.right, -diagonal.forward, 0.03);
    near(await offset(), Math.PI / 4, 0.02);
    await ride(['ArrowUp'], 105);
    near(await offset(), 0, 0.01);
    console.log('OK mounted forward, reverse and diagonal movement use the walking camera axes');
    await move(960);
    assert.ok(Math.abs(await offset()) > 0.5);
    const freeView = await angle();
    await key('e');
    await simulate(70);
    assert(await p.evaluate(() => game.g.ride && !game.g.transfer));
    near(await angle(), freeView);
    await move(1200);
    await key('Home');
    near(await offset(), 0);
    console.log('OK mounted free orbit, mounted E and Home');
    const mountedView = [await angle(), await pitch()];
    await key('q');
    await simulate(165);
    assert.ok(await p.evaluate(() => !game.g.ride && !game.g.transfer));
    near(await angle(), mountedView[0]);
    near(await pitch(), mountedView[1]);
    console.log('OK dismounting preserves the view');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
