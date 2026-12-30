const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const p = await browser.newPage({ offline: true, viewport: { width: 1366, height: 768 } });
    const errors = [];
    p.on('pageerror', (e) => {
      console.error(e);
      errors.push(e.message);
    });
    await p.goto(pathToFileURL(resolve('test.html')).href);
    await p.waitForFunction(() => window.game && document.querySelector('#sleep').hidden, null, {
      timeout: 15000,
    });
    await p.evaluate(() => {
      window.requestAnimationFrame = () => 0;
    });
    await p.waitForTimeout(400);
    const obstacles = await p.evaluate(() => {
      const { g, scene, renderer, camera, level, advance } = game,
        h = g.history;
      g.army.step = () => {};
      h.setRate(0);
      window.draw = (n = 9) => {
        for (let i = 1; i < n; i++) g.move(1 / 60, {});
        advance(1 / 60);
        renderer.render(scene, camera);
      };
      window.place = (x, z, angle = 0) => {
        g.p.set(x, 0, z);
        g.angle = angle;
        g.pitch = 0.29;
        g.facing = Math.PI - angle;
        draw(12);
      };
      window.toTarget = (i = 0) => {
        const p = h.field.targets()[i];
        place(p.x - 0.9, p.z + 2.15, 0.1);
        return g.target?.prompt;
      };
      const hits = [];
      window.inspect = (p) => {
        const hit = level.obstacles.filter(
          (o) =>
            !o.disabled && o.h > 0.3 && Math.abs(o.x - p.x) < o.w + 0.45 && Math.abs(o.z - p.z) < o.d + 0.45,
        );
        if (hit.length) hits.push([h.event.bc, p.name || p.model, p.x, p.z, hit[0].x, hit[0].z]);
      };
      while (h.bc > 99) {
        h.advanceToEvent();
        for (const p of h.field.targets()) inspect(p);
      }
      place(-250, -218);
      draw(40);
      if (h.record.at(-1).steps !== 0) throw Error('proximity');
      place(-244.7, -171, 0.26);
      return hits;
    });
    console.log('obstacles', obstacles);
    assert.deepEqual(obstacles, []);
    await p.keyboard.press('n');
    await p.evaluate(() => draw(104));
    await p.screenshot({ path: '../outputs/Shuofeng-duty-gate.jpg', quality: 93 });
    assert.equal(await p.locator('.taskPin:visible').count(), 3);
    for (const label of ['包扎韩安', '扶起赵平', '喂石生饮水']) {
      assert.equal(await p.evaluate(() => toTarget()), label);
      await p.keyboard.press('e');
      assert.equal(
        await p.evaluate(() => {
          draw(30);
          return game.g.history.work?.p.prompt;
        }),
        label,
      );
      if (label === '包扎韩安') await p.screenshot({ path: '../outputs/Shuofeng-duty-aid.jpg', quality: 94 });
      await p.evaluate(() => draw(72));
    }
    const state = await p.evaluate(() => {
      const { g, archive } = game,
        h = g.history;
      const f = h.record.at(-1).field;
      const before = f.road;
      place(-202, -163);
      draw(120);
      const after = f.road;
      const codec = archive.codec;
      const d = JSON.parse(codec.encode());
      codec.apply(d);
      return [before, after, h.record.at(-1).steps, h.merit, g.waypoint?.name];
    });
    console.log('escort waiting', state);
    assert.equal(state[0], state[1]);
    assert.deepEqual(state.slice(2), [1, 0, '归卒队伍']);
    const escort = async () =>
      await p.evaluate(() => {
        const h = game.g.history,
          f = h.record.at(-1).field,
          hits = [];
        for (let j = 0; j < 46 && f.road < 1 && !(f.road === 0.5 && !f.dressed); j++) {
          const p = h.objective.point;
          place(p.x, p.z + 3);
          draw(4);
          for (const a of h.field.display().filter((a) => a.model === 'soldier')) {
            const hit = game.level.obstacles.find(
              (o) =>
                !o.disabled && o.h > 0.3 && Math.abs(o.x - a.x) < o.w + 0.3 && Math.abs(o.z - a.z) < o.d + 0.3,
            );
            if (hit) hits.push([hit.x, hit.z]);
          }
        }
        return [f.road, hits.slice(0, 2)];
      });
    const half = await escort();
    console.log('half', half);
    assert.deepEqual(half, [0.5, []]);
    assert.equal(await p.evaluate(() => toTarget()), '替韩安换药');
    await p.keyboard.press('e');
    await p.evaluate(() => draw(133));
    const end = await escort();
    console.log('end', end);
    assert.deepEqual(end, [1, []]);
    await p.evaluate(() => place(-202, -151));
    await p.screenshot({ path: '../outputs/Shuofeng-duty-camp.jpg', quality: 94 });
    assert.equal(await p.evaluate(() => toTarget(1)), '编入随军');
    await p.keyboard.press('e');
    const result = await p.evaluate(() => {
      const { archive, g } = game,
        codec = archive.codec;
      const n = g.army.allies.length;
      draw(80);
      const d = JSON.parse(codec.encode());
      codec.apply(d);
      draw(12);
      return [
        g.history.merit,
        g.army.allies.length - n,
        g.history.record.at(-1).field.choice,
        g.waypoint,
        codec.valid(d),
      ];
    });
    console.log('complete', result);
    assert.deepEqual(result, [1, 3, 2, null, true]);
    await p.keyboard.press('h');
    await p.evaluate(()=>{
      document.querySelector('#journal [data-record="12"]').click();
      document.querySelector('#journal [data-action="take"]').click();
    });
    const run=await p.evaluate(()=>{
      const {g}=game,h=g.history;
      const target=h.objective.point;
      place(target.x-6,target.z,Math.PI/2);
      g.horse.root.position.set(g.p.x+1.5,0,g.p.z);
      g.interact();draw(160);
      const sequence=[];
      for(let i=0;i<420&&h.active===12;i++){
        if(!sequence.includes(h.entry.field.phase))sequence.push(h.entry.field.phase);
        g.move(1/60,{KeyW:true});
        if(i%60===0)draw(1);
      }
      return [h.bc,h.active,h.merit,g.ride,sequence];
    });
    console.log('journal and remount course',run);
    assert.deepEqual(run,[99,14,2,true,[0,1,2]]);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
