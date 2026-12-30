const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { chromium } = require('playwright');
const { buildSync } = require('esbuild');
const path = require('node:path');

async function stress() {
  const T = await import('three');
  const { createRanks } = await import('./ranks.js');
  const scene = new T.Scene(),
    r = createRanks(scene);
  const meshes = scene.children[0].children;
  const find = (name) => meshes.find((m) => m.name === 'Infantry ' + name);
  const unit = (i, kind) => ({
    pos: new T.Vector3((i % 16) - 8, 0, Math.floor(i / 16) - 7),
    kind,
    yaw: 0.02 * i,
    mode: kind === 'bow' ? 'draw' : 'walk',
    health: 1,
    since: 0,
    speed: 4.05,
    phase: 0.137 * i,
  });
  const { allyCapacity } = await import('./army.js');
  const total = allyCapacity + 100;
  let peak = 0;
  for (const kind of ['shield', 'spear', 'horse', 'bow']) {
    const allies = Array.from({ length: allyCapacity }, (_, i) => ({
      ...unit(i, kind),
      elite: i < 12,
      officer: i >= 12 && i < 24,
    }));
    const enemies = Array.from({ length: 100 }, (_, i) => unit(i + allyCapacity, i < 6 ? 'boss' : kind));
    const g = { army: { allies }, enemies, p: new T.Vector3(), time: 0.5 };
    for (const dist of [0, 30, 80]) {
      g.p.z = dist;
      r.draw(1 / 60, g);
      for (const m of meshes) {
        assert.ok(m.count <= m.instanceMatrix.count, m.name + ' overflow');
        if (m.instanceColor) assert.ok(m.count <= m.instanceColor.count);
        assert.ok(m.instanceMatrix.array.every(Number.isFinite), m.name + ' NaN');
      }
      if (!dist) {
        for (const [name, n] of Object.entries({
          contact: total,
          '0body': allyCapacity - 24,
          '1body': 94,
          '2body': 6,
          '3body': 12,
          '4body': 12,
          '3mantle': 12,
          '3arm': 48,
        })) {
          assert.equal(find(name).count, n, name);
        }
        if (kind === 'horse')
          for (const key of ['3horseNeck', '3horseBarrel', '3horseHead'])
            assert.equal(find(key).count, 24, key);
        if (kind === 'bow') {
          assert.equal(find('string').count, 2 * (total - 6));
          assert.equal(find('3bow').count, 24);
        }
        peak = Math.max(peak, find('shadows').count);
      }
    }
    // The standard and the crown follow only the active imperial lead,
    // even when the surviving leader originally occupied an infantry slot.
    g.realm = { imperialLead: allies[0] };
    for (const [dist, part] of [
      [0, 'head'],
      [23, 'helmet'],
      [80, 'distantHorse'],
    ]) {
      g.p.z = dist;
      r.draw(1 / 60, g);
      assert.equal(find('5' + part).count, 1);
      if (!dist) {
        assert.equal(find('5mantle').count, 1);
        assert.equal(find('3head').count, 11);
        assert.equal(find('3arm').count, 48);
      }
      for (const m of meshes) assert.ok(m.count <= m.instanceMatrix.count, m.name + ' overflow');
    }
    g.realm.imperialLead = null;
    for (const a of allies) a.officer = a.elite = false;
    for (const e of enemies) e.kind = kind;
    g.p.z = 0;
    r.draw(1 / 60, g);
    assert.equal(find('0body').count, allyCapacity);
    assert.equal(find('5head').count, 0);
    assert.equal(find('1body').count, 100);
    for (const m of meshes) assert.ok(m.count <= m.instanceMatrix.count, m.name + ' overflow');
    if (kind === 'bow') {
      const list = [...allies, ...enemies];
      list.forEach((u, i) => {
        u.elite = i < 12;
        u.officer = i >= 12 && i < 24;
        u.kind = ['shield', 'bow', 'horse', 'spear'][i % 4];
      });
      const t = performance.now();
      for (let i = 0; i < 140; i++) {
        g.time = i / 60;
        for (const u of list) {
          u.mode = ['train', 'walk', 'thrust', 'draw', 'guard', 'hit', 'dead'][Math.floor(i / 20)];
          u.phase += 0.14;
          u.since = g.time - (i % 20) / 45;
        }
        r.draw(1 / 60, g);
      }
      console.log('Model CPU update,', total, 'in range:', ((performance.now() - t) / 140).toFixed(3), 'ms');
      g.time += 5;
      r.draw(1 / 60, g);
      assert.ok(meshes.every((m) => m.count === 0));
    }
  }
  console.log('Peak shadow count', peak, '/', find('shadows').instanceMatrix.count);
}

async function preview() {
  const js = buildSync({
    stdin: {
      contents: `
    import * as T from 'three'
    import {createRanks} from './ranks.js'
    import {sky} from './land.js'
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,16/9,.03,420)
    const renderer=new T.WebGLRenderer({antialias:true,stencil:true,preserveDrawingBuffer:true})
    renderer.setSize(1600,900)
    document.body.style.margin='0'
    document.body.appendChild(renderer.domElement)
    const {dome}=sky(scene)
    const floor=new T.Mesh(new T.PlaneGeometry(300,300),new T.MeshStandardMaterial({color:0xd7ad7d}))
    floor.rotation.x=-Math.PI/2;scene.add(floor)
    const r=createRanks(scene)
    window.draw=(name,eye,target)=>{
      const allies=[]
      const unit=(kind,x,z,yaw,rank=3,mode='idle')=>allies.push({kind,pos:new T.Vector3(x,0,z),yaw,elite:rank===3,officer:rank===4,mode,speed:0,phase:0,since:mode==='draw'?.34:.62,health:10})
      if(name==='crown'){
        unit('horse',0,0,.43)
        unit('spear',1.5,-.87,-.13)
        unit('shield',-1.45,-.84,.23)
      }else if(name==='line'){
        unit('shield',-2.67,.14,.05)
        unit('spear',-1.54,.09,.05)
        unit('horse',-.08,.2,.55,4)
        unit('bow',1.4,0,-.18,3,'draw')
        unit('horse',2.61,0,-.62)
      }else if(name==='close'){
        unit('shield',-.49,0,.17)
        unit('spear',.48,.07,-.26,4)
      }else if(name==='mount'){
        unit('horse',0,0,1.25)
      }else if(name==='guard'){
        unit('shield',-.87,.09,.09,3,'guard')
        unit('spear',.66,0,-.27,4,'guard')
      }else{
        unit('shield',-1.81,0,0,0)
        unit('shield',-.57,0,0)
        unit('bow',.36,.05,0,4,'draw')
        unit('horse',1.76,.07,.7,4)
      }
      const g={p:new T.Vector3(),time:0,army:{allies},enemies:[],realm:{imperialLead:name==='crown'?allies[0]:null}}
      camera.position.set(...eye);dome.position.copy(camera.position);camera.lookAt(...target)
      for(let n=0;n<55;n++){g.time=n/60;r.draw(1/60,g)}
      renderer.render(scene,camera)
      return renderer.info.render
    }
  `,
      resolveDir: __dirname,
    },
    bundle: true,
    write: false,
    platform: 'browser',
  }).outputFiles[0].text;
  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, offline: true });
    let error;
    page.on('pageerror', (e) => {
      error = e;
    });
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text());
    });
    await page.addScriptTag({ content: js });
    for (const setup of [
      ['line', [-0.45, 2.37, 7.54], [0, 1.987, 0]],
      ['close', [0.03, 1.56, 2.13], [0, 1.553, 0.085]],
      ['mount', [0.84, 1.98, 4.76], [0.08, 1.43, 0.1]],
      ['crown', [0.66, 2.41, 4.91], [0.09, 1.79, 0]],
      ['guard', [0, 1.49, 3.79], [0, 1.07, 0]],
      ['back', [-0.77, 2.61, -5.73], [0.03, 1.42, 0]],
    ]) {
      if (error) throw error;
      console.log(setup[0], await page.evaluate((args) => window.draw(...args), setup));
      await page.screenshot({ path: path.join(__dirname, 'elite-' + setup[0] + '.jpg'), quality: 93 });
    }
  } finally {
    await browser.close();
  }
}
stress()
  .then(() => (process.argv.includes('--cpu') ? undefined : preview()))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
