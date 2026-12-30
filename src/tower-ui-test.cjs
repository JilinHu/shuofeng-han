const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
(async () => {
  const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome',
    args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  try {
    const p = await b.newPage({ viewport:{ width:1440,height:960 }, offline:true });
    const errors=[];
    p.on('pageerror', e => {errors.push(e.message);console.error(e.stack);});
    await p.addInitScript(() => {
      window.labels = [];
      const ctx = CanvasRenderingContext2D.prototype, fill=ctx.fillText;
      ctx.fillText=function(text,...args){ labels.push(text);return fill.call(this,text,...args); };
    });
    await p.goto(pathToFileURL(path.resolve('test.html')).href);
    await p.waitForFunction(()=>window.game && document.getElementById('sleep').hidden);
    await p.keyboard.press('m');
    await p.locator('.panel').screenshot({path:'../outputs/han-map.jpg',quality:92});
    assert(await p.evaluate(()=>labels.includes('汉中') && !labels.includes('本部主将')));
    await p.keyboard.press('m');
    const result=await p.evaluate(()=>{
      const {g,scene,renderer,camera,advance,level}=game, r=g.realm;
      const t=r.towns[20], a=g.army;
      g.history.setRate(0);
      g.p.set(t.site.x,0,t.site.z+1);
      advance(.04);
      const post=a.towers.posts.find(e=>e.id===20);
      const enemy=g.enemies.find(u=>u.kind==='bow' && !u.patrol && !u.watch);
      enemy.pos.set(post.x+8,0,post.z+7);
      for(let i=0;i<90 && !a.arrows.some(q=>q.tower===20);i++) {
        g.time+=.025;
        a.towers.step();
      }
      const missile=a.arrows.find(q=>q.tower===20);
      g.time+=.18;
      advance(.02);
      camera.position.set(post.x+18,6.4,post.z+4);
      camera.lookAt(post.x+2,5.7,post.z+3);
      camera.updateMatrixWorld();
      level.update(camera);
      renderer.render(scene,camera);
      const image=renderer.domElement.toDataURL('image/jpeg',.94);
      const before=enemy.health;
      if (missile) {g.time=missile.at+missile.duration+.01;a.step(.01);}
      return {image, active:r.list.every(t=>scene.getObjectByName('Arrow tower '+t.id)),
        shot:missile?.target===enemy, hit:enemy.health<before, troop:r.soldiers(t).length,
        models:scene.children.filter(o=>o.visible && o.name.startsWith('Arrow tower ')).length};
    });
    fs.writeFileSync('../outputs/hanzhong-tower.jpg',Buffer.from(result.image.split(',')[1],'base64'));
    delete result.image;
    console.log(result);
    assert(result.active && result.shot && result.hit && result.troop===6 && result.models>0 && result.models<10);
    await p.keyboard.press('b');
    await p.locator('[data-do="site-20"]').click();
    assert.match(await p.locator('.localDrill').innerText(),/弓手/);
    assert.deepEqual(errors,[]);
    console.log('OK Han map, Hanzhong bowmen, tower geometry, culling, launch and hit');
  } finally {await b.close();}
})().catch(e=>{ console.error(e); process.exitCode=1; });
