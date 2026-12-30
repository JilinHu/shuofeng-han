// Offline, fixed camera views for comparing geometry, material changes and draw counts.
// Run after "node build.cjs test". Optional arguments: path to the test HTML, file prefix.
const { chromium } = require('playwright');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { writeFileSync, mkdirSync } = require('node:fs');
const assert = require('node:assert/strict');

async function main() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    mkdirSync('../outputs', { recursive: true });
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline: true });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 450));
    });
    const url = pathToFileURL(resolve(process.argv[2] || 'test.html')).href;
    const start = Date.now();
    await p.goto(url);
    await p.waitForFunction(() => window.game && document.getElementById('sleep').hidden);
    console.log('First frame ms', Date.now() - start);
    const shots = await p.evaluate(() => {
      const { g, scene, renderer, camera, placeShadows, level, ranks } = game;
      game.pause(true);
      g.history.setRate(0);
      g.facing = Math.PI;
      g.angle = 0;
      g.pitch = 0.12;
      game.advance(1 / 60);
      const views = [];
      function view(id, eye, aim, fov) {
        camera.position.set(...eye);
        camera.fov = fov;
        camera.lookAt(...aim);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        level.update?.(camera);
        ranks.draw(0, g, camera);
        placeShadows();
        renderer.render(scene, camera);
        const { calls, triangles } = renderer.info.render;
        views.push([id, calls, triangles, renderer.domElement.toDataURL('image/jpeg', 0.95).split(',')[1]]);
      }
      const { x, z } = g.p;
      view('face', [x + 0.46, 1.705, z - 1.18], [x, 1.625, z], 32);
      view('armor', [x + 0.92, 1.47, z - 2.25], [x, 1.21, z], 43);
      view('cape', [x - 0.94, 1.54, z + 2.2], [x, 1.24, z], 43);
      view('wall', [12.55, 1.57, -16.56], [8.94, 1.91, -12.04], 53);
      view('earth', [13.02, 1.16, -15.45], [14.64, 1.44, -12.53], 55);
      view('gate', [-7.25, 2.12, -29.4], [-1.3, 4.69, -12], 43);
      view('rampart', [-16, 1.68, -5.66], [-9, 2.32, -12.1], 44);
      view('watch', [3.45, 1.72, 11.41], [3.74, 1.21, 9.12], 46);
      g.p.set(0, 0, -22.15);
      view('legion', [0.49, 1.63, -22.15], [0, 1.37, -19.5], 42);
      return views;
    });
    assert.deepEqual(errors, []);
    for (const [id, calls, tris, jpeg] of shots) {
      const out = resolve('../outputs/' + (process.argv[3] || 'Shuofeng') + '-' + id + '.jpg');
      const buffer = Buffer.from(jpeg, 'base64');
      assert(buffer.length > 20000);
      writeFileSync(out, buffer);
      console.log(id, calls, tris);
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
