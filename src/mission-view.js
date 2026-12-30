import * as T from 'three';
import { V, group, box, cyl, egg, bake, shape, circle, canvas } from './land.js';
import { vendor, seal } from './posts.js';

const oak = 0x814523,
  gold = 0xeebe61,
  dark = 0x372924,
  ink = 0x223345;
function figure(m, shade, variant) {
  const o = vendor(m === 'soldier' || m === 'guard', null, shade, false, true);
  const body = o.getObjectByName('torso');
  for (const side of [-1, 1]) {
    const leg = group(o, side * 0.126, 0.88, -0.08);
    const knee = group(leg, 0, -0.42, 0);
    leg.name = 'leg' + side;
    knee.name = 'knee';
    cyl(leg, ink, 0.12, 0.45, 0, -0.21, 0, 0.09, 10);
    cyl(knee, 0x443733, 0.098, 0.375, 0, -0.16, 0, 0.073, 10);
    for (let i = 0; i < 3; i++) cyl(knee, 0xbd9e78, 0.102 - 0.006 * i, 0.038, 0, -0.11 - i * 0.074, 0);
    egg(knee, dark, 0.098, 0.085, 0.178, 0, -0.376, 0.068);
    bake(knee, false);
  }
  if (m === 'soldier') {
    const dressing = group(body, 0, 1.29, 0.18);
    for (let i = 0; i < 3; i++)
      box(dressing, 0xf1ddaf, 0.066, 0.58, 0.04, -0.06 + i * 0.052, 0, 0.032).rotation.z = -0.7;
    box(dressing, 0x852c21, 0.065, 0.1, 0.049, -0.1, -0.09, 0.035).rotation.z = 0.3;
    if (variant === 1) {
      dressing.rotation.z = 1.54;
      dressing.position.set(0.25, 1.25, 0.136);
      const pack = group(body, 0, 1.1, -0.235);
      box(pack, oak, 0.42, 0.46, 0.22, 0, 0, 0);
      for (const x of [-0.12, 0.12]) box(pack, ink, 0.055, 0.5, 0.25, x, 0, 0);
      bake(pack, false);
    }
    if (variant === 2) {
      dressing.position.set(-0.24, 1.22, 0.14);
      dressing.rotation.z = -0.67;
      const band = group(body, 0, 1.755, 0.005);
      cyl(band, 0xe6d1a6, 0.18, 0.066, 0, 0, 0, 0.18, 12);
      box(band, 0xa24835, 0.058, 0.056, 0.017, 0.04, 0, 0.17);
      bake(band, false);
    }
    bake(dressing, false);
  }
  return o;
}
function animate(o, p, t, dt) {
  const down = p.model === 'hurt' || p.model === 'patient';
  const rest = o.userData.rest ?? Number(down);
  const sit = (o.userData.rest = rest + (Number(down) - rest) * (1 - Math.exp(-dt * 6)));
  const step = p.walk ? Math.sin(p.phase) : 0;
  const body = o.getObjectByName('torso');
  const y = 0.49 * sit + (p.walk ? 0.05 * Math.abs(step) : 0);
  body.position.y = 0.09 - y + 0.009 * Math.sin(t * 3);
  body.rotation.z = sit * ([-0.16, 0.07, 0.18][p.variant] || 0);
  body.rotation.x = (p.variant === 1 ? 0.42 : 0.21) * sit + (p.walk ? 0.14 : 0);
  body.getObjectByName('face').rotation.x = 0.32 * sit + 0.054 * Math.sin(t * 1.7);
  body.getObjectByName('gesture').rotation.x = -0.5 + 0.19 * Math.sin(t * 1.9);
  for (const side of [-1, 1]) {
    const leg = o.getObjectByName('leg' + side);
    leg.position.y = 0.88 - y;
    leg.rotation.x = -1.55 * sit + 0.56 * side * step;
    leg.getObjectByName('knee').rotation.x =
      sit * (p.variant === 1 ? 1.36 : side === (p.variant === 2 ? -1 : 1) ? 1.36 : 0.51) +
      (p.walk ? 0.58 * Math.max(0, Math.cos(p.phase) * side) : 0);
  }
}
function prop(m, shade, variant) {
  if (m === 'doctor') return vendor(false, seal('医', '#254665'), shade, true);
  if (['soldier', 'guard', 'clerk'].includes(m)) return figure(m, shade, variant);
  const o = new T.Group(),
    frame = group(o);
  if (m === 'remains') {
    // Broken shafts, a discarded shield and an improvised rally standard.
    const banner = group(frame, 0, 0.02, 0);
    banner.rotation.z = -0.25;
    cyl(banner, oak, 0.045, 2.85, 0, 1.42, 0);
    box(banner, gold, 1.07, 0.064, 0.055, 0, 2.68, 0);
    const cloth = seal('漢', '#842517');
    for (const s of [-1, 1])
      shape(banner, new T.PlaneGeometry(0.87, 1.32), cloth, 0, 2, s * 0.054, s > 0 ? 0 : Math.PI);
    for (let i = 0; i < 6; i++)
      box(banner, 0x842517, 0.13, 0.18 + (i % 3) * 0.11, 0.02, 0.15 * i - 0.38, 1.27 - (i % 3) * 0.05, 0);
    const disk = group(frame, -0.12, 0.46, 0.17);
    disk.rotation.x = 1;
    cyl(disk, ink, 0.55, 0.12, 0, 0, 0, 0.55, 12);
    cyl(disk, gold, 0.48, 0.028, 0, 0.068, 0, 0.48, 12);
    cyl(disk, 0x973b26, 0.445, 0.032, 0, 0.09, 0, 0.445, 12);
    egg(disk, ink, 0.18, 0.14, 0.18, 0, 0.11, 0);
    for (let i = 0; i < 4; i++) {
      const shaft = group(frame, 0.9, 0.08 + i * 0.04, 0.92 + i * 0.19, 0.67 + i * 0.38);
      box(shaft, oak, 0.058, 0.058, 1.83, 0, 0, 0);
      box(shaft, ink, 0.16, 0.048, 0.34, 0, 0, 1.02);
    }
    for (let i = 0; i < 3; i++) egg(frame, 0xa1754a, 0.43, 0.22, 0.31, 0.75 + i * 0.48, 0.21, 0.23 + i * 0.08);
  } else if (m === 'gate' || m === 'flag' || m === 'stake') {
    const cloth = seal(m === 'stake' ? '候' : m === 'flag' ? '漢' : '马', '#921f18');
    for (const x of m === 'gate' ? [-2.65, 2.65] : [0]) {
      const h = m === 'stake' ? 1.9 : 3.55;
      const mast = group(frame, 0, 0, x, m === 'gate' ? Math.PI / 2 : 0);
      cyl(mast, oak, 0.052, h, 0, h / 2, 0);
      cyl(mast, gold, 0.01, 0.29, 0, h + 0.09, 0, 0.095, 7);
      box(mast, oak, 1, 0.054, 0.093, 0, h - 0.21, 0);
      for (const s of [-1, 1])
        shape(mast, new T.PlaneGeometry(0.72, 1.23), cloth, 0, h - 0.87, s * 0.057, s > 0 ? 0 : Math.PI);
      cyl(mast, dark, 0.17, 0.37, 0, 0.17, 0, 0.31, 6);
    }
  } else if (m === 'fire' || m === 'lit') {
    for (let i = 0; i < 4; i++)
      box(frame, 0x65554b, 1.63 - i * 0.19, 0.33, 1.63 - i * 0.19, 0, 0.165 + i * 0.33, 0);
    cyl(frame, ink, 0.82, 0.39, 0, 1.43, 0, 0.46, 10);
    for (let i = 0; i < 7; i++) box(frame, oak, 0.12, 0.14, 1.3, 0, 1.64 + i * 0.047, 0, i * 1.17);
    if (m === 'lit') {
      const flame = group(o, 0, 1.72, 0);
      flame.name = 'flame';
      for (let i = 0; i < 6; i++) {
        const lit = new T.MeshBasicMaterial({ color: i % 2 ? 0xffc235 : 0xf05512 });
        cyl(
          flame,
          lit,
          0.01,
          1.18 - i * 0.072,
          0.29 * Math.sin(i * 2),
          0.52 - i * 0.028,
          0.29 * Math.cos(i * 2),
          0.29,
          6,
        ).rotation.z = 0.19 * Math.sin(i);
      }
    }
  } else if (m === 'crate') {
    for (const i of [-1, 1]) {
      const x = i * 0.58;
      for (let j = 0; j < 4; j++) box(frame, oak, 1.11, 0.189, 0.99, x, 0.1 + j * 0.2, 0);
      for (const k of [-1, 1]) box(frame, ink, 0.071, 0.86, 1.02, x + k * 0.4, 0.42, 0);
      egg(frame, 0xc69a58, 0.5, 0.26, 0.38, x, 1, 0);
      cyl(frame, 0x875027, 0.055, 0.14, x, 1.26, 0, 0.087);
    }
  } else {
    for (const x of [-0.82, 0.82]) box(frame, oak, 0.13, 2.31, 0.15, x, 1.16, 0);
    box(frame, dark, 2.14, 0.19, 0.55, 0, 2.29, 0);
    box(frame, oak, 1.83, 1.43, 0.12, 0, 1.46, 0);
    if (m !== 'blank') {
      const paper = new T.MeshBasicMaterial({
        map: canvas(
          384,
          300,
          (c, w, h) => {
            c.fillStyle = '#e9ca88';
            c.fillRect(0, 0, w, h);
            c.fillStyle = '#541e13';
            c.font = 'bold 54px KaiTi, serif';
            c.textAlign = 'center';
            c.fillText(m === 'calendar' ? '太 初 新 历' : '旧 历', w / 2, 72);
            c.font = '30px serif';
            c.fillText('正月　二月　三月', w / 2, 138);
            for (let j = 0; j < 5; j++) c.fillRect(33, 163 + j * 22, 318, 3);
          },
          false,
        ),
      });
      shape(frame, new T.PlaneGeometry(1.55, 1.22), paper, 0, 1.46, 0.072);
    }
  }
  bake(frame, false);
  return o;
}

export function createMissionView(scene, g, shade) {
  const pool = new Map(),
    h = g.history;
  const pins = [],
    hud = document.getElementById('hud');
  const here = document.createElement('section');
  here.id = 'taskLine';
  here.hidden = true;
  here.innerHTML = '<b></b><span></span><i></i>';
  hud.append(here);
  const [title, body, bar] = here.children;
  const vec = V();
  const ringMat = new T.MeshBasicMaterial({
    color: 0xffcc5b,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
  });
  function pin() {
    const label = document.createElement('span');
    label.className = 'taskPin';
    label.hidden = true;
    hud.append(label);
    const ring = circle(scene, ringMat, 1.08, 0.046, 0, 0.036, 0);
    ring.visible = false;
    return { label, ring };
  }
  let seen = -1,
    actors = [],
    points = [];
  return (camera, dt) => {
    const travelling = h.event.bc === 99 && h.objective && h.entry.steps === 1;
    if (seen !== h.revision || travelling) {
      seen = h.revision;
      actors = h.field.display();
      points = h.field.targets();
      if (!points.length && h.objective?.point) points = [h.objective.point];
    }
    for (const bank of pool.values()) {
      bank.used = 0;
      for (const o of bank) o.visible = false;
    }
    for (const p of actors) {
      if (Math.abs(p.x - g.p.x) > 81 || Math.abs(p.z - g.p.z) > 81) continue;
      const m = p.model === 'hurt' ? 'soldier' : p.model === 'patient' ? 'clerk' : p.model;
      if (!pool.has(m)) pool.set(m, Object.assign([], { used: 0 }));
      const bank = pool.get(m),
        i = bank.used++;
      if (!bank[i]) {
        const item = prop(m, shade, p.variant);
        item.name = 'mission-' + m;
        scene.add(item);
        bank.push(item);
      }
      const o = bank[i];
      o.visible = true;
      o.position.set(p.x, 0, p.z);
      o.rotation.y = p.yaw ?? 0;
      if (['soldier', 'guard', 'clerk'].includes(m)) {
        if (!p.walk) o.rotation.y = Math.atan2(g.p.x - p.x, g.p.z - p.z);
        animate(o, p, g.time + p.z, dt);
      }
      if (m === 'lit')
        o.getObjectByName('flame').scale.y =
          1.2 + 0.18 * Math.sin(g.time * 11 + p.x) + 0.12 * Math.sin(g.time * 23);
    }
    camera.updateMatrixWorld();
    for (let i = 0; i < Math.max(points.length, pins.length); i++) {
      const { label, ring } = (pins[i] ??= pin());
      const p = points[i];
      label.hidden = true;
      ring.visible = false;
      if (!p || g.dead || g.duel.state || g.tactical) continue;
      const d = Math.hypot(g.p.x - p.x, g.p.z - p.z);
      if (d > 65) continue;
      ring.position.set(p.x, 0.04, p.z);
      ring.visible = !!p.kind && p.model !== 'gate';
      vec
        .set(p.x, p.model === 'hurt' || p.model === 'patient' ? 1.94 : p.model === 'doctor' ? 3.6 : 2.66, p.z)
        .project(camera);
      if (vec.z >= 1 || vec.z < 0 || Math.abs(vec.x) > 0.92 || Math.abs(vec.y) > 0.85) continue;
      label.hidden = false;
      const text = '◆ ' + p.name + (d > 6 ? ' · ' + Math.round(d) + '米' : '');
      if (label.textContent !== text) label.textContent = text;
      const x = 50 + 50 * vec.x,
        y = 50 - 50 * vec.y;
      const avoidToast =
        x > 25 && x < 75 && y > 13 && y < 24 && document.getElementById('toast').style.opacity === '1';
      label.style.left = x + '%';
      label.style.top = (avoidToast ? 25 : y) + '%';
    }
    const work = h.work;
    const target = work?.p || (g.target?.kind === 'duty' ? g.target : null);
    here.hidden = !target || !!g.duel.state || g.tactical || !!g.dead;
    if (!here.hidden) {
      const txt = work ? target.prompt + ' ' + Math.floor(100 * work.progress) + '%' : target.name;
      if (title.textContent !== txt) title.textContent = txt;
      if (body.textContent !== target.line) body.textContent = target.line;
      bar.style.transform = 'scaleX(' + (work?.progress || 0) + ')';
    }
  };
}
