import { createCameraControls } from './camera.js';
import { createArchive } from './save.js';
import { createMissionView } from './mission-view.js';
import { createPosts, addPostObstacles, createStandard, imperialPost, atCourt } from './posts.js';
import { createDistrict } from './district.js';
import { createJournal } from './journal.js';
import { createAudience } from './audience.js';
import { speeds, secondsPerYear } from './chronicle.js';
import * as T from 'three';
import { createMissiles } from './missiles.js';
import { createArchers } from './archers.js';
import { createTown } from './town.js';
import { createWildlife } from './wildlife.js';
import { createRanks } from './ranks.js';
import { sky, group, canvas, plane, V, tau, sin, cos, abs, min, max, hypot, rn, clamp } from './land.js';
import { landscape } from './terrain.js';
import { fireFX } from './supplies.js';
import { createBattle, dist, smooth } from './battle.js';
import { createSweepTrail } from './sweep-trail.js';
import { createAudio } from './audio.js';
import { createHud } from './hud.js';
import { createArmory } from './armory-view.js';
import { createDuelView } from './duel-view.js';
import { createFrameLimit } from './clock.js';
const $ = (id) => document.getElementById(id),
  world = $('world');
const renderer = new T.WebGLRenderer({
  canvas: world,
  antialias: true,
  stencil: true,
  powerPreference: 'high-performance',
});
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(62, innerWidth / innerHeight, 0.046, 650);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
// The fortress, props, cliffs and ground are frozen. No animated object
// writes to the depth atlas, so it only needs a new pass after context loss.
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
const skyLight = sky(scene);
let shadowPasses = 0;
const level = landscape(scene);
addPostObstacles(level);
let inBake = false;
level.root.traverse((obj) => {
  if (obj.isMesh && obj.castShadow)
    obj.onBeforeShadow = () => {
      if (!inBake) {
        inBake = true;
        shadowPasses++;
      }
    };
});
const animateFires = fireFX(scene, level.fires);
const audio = createAudio();
let g,
  hud,
  keys = {},
  mute = false,
  started = false,
  paused = false,
  quality = 0,
  zoom = 3.55,
  shoulder = 0.51,
  rad = zoom,
  aim = 1.18,
  scale = 1,
  drag = null,
  overviewYaw = 1.89,
  overviewPitch = 0.52,
  overviewRange = 1,
  overheadDistance = 28,
  enteringOverview = false,
  actualFPS = 0,
  frameNo = 0;
const particles = [],
  pool = 84,
  dummy = new T.Object3D();
const flecks = new T.InstancedMesh(
  new T.OctahedronGeometry(1),
  new T.MeshBasicMaterial({ vertexColors: false }),
  pool,
);
flecks.frustumCulled = false;
scene.add(flecks);
flecks.count = 0;
flecks.instanceMatrix.setUsage(T.DynamicDrawUsage);
const colors = [0xc39564, 0xcea679, 0xe1b77c, 0xfebc45, 0xffefae, 0xff872c].map((n) => new T.Color(n));
function burst(point, num, kind) {
  const dust = kind === 'dust';
  for (let i = 0; i < num && particles.length < pool; i++) {
    let a = rn() * tau,
      v = (dust ? 1 : 3) * rn();
    particles.push({
      x: point.x + (rn() - 0.5) * 0.4,
      y: dust ? 0.055 : kind === 'arrow' ? point.y + (rn()-.5)*.12 : (kind === 'clash' ? 1.94 : 1) + rn() * 0.45,
      z: point.z + (rn() - 0.5) * 0.35,
      vx: cos(a) * v,
      vy: dust ? 0.5 + rn() * 0.67 : (rn() - 0.26) * 4,
      vz: sin(a) * v,
      life: dust ? 0.42 : 0.26,
      dust,
      size: dust ? 0.031 + rn() * 0.051 : 0.023 + rn() * 0.024,
      col: colors[(dust ? 0 : 3) + Math.floor(rn() * 3)],
    });
  }
}
function fx(dt) {
  if (!particles.length) {
    flecks.visible = false;
    return;
  }
  flecks.visible = true;
  for (let i = particles.length - 1; i >= 0; i--) {
    let s = particles[i];
    s.life -= dt;
    if (s.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    s.x += dt * s.vx;
    s.y += dt * s.vy;
    s.z += dt * s.vz;
    s.vy -= dt * (s.dust ? 2.6 : 9);
  }
  flecks.count = particles.length;
  for (let i = 0; i < particles.length; i++) {
    let s = particles[i],
      r = s.size * min(1, 5 * s.life);
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set(s.vz, s.vx, s.life * 8);
    dummy.scale.set(r, s.dust ? r : r * 2, r);
    dummy.updateMatrix();
    flecks.setMatrixAt(i, dummy.matrix);
    flecks.setColorAt(i, s.col);
  }
  flecks.instanceMatrix.needsUpdate = true;
  if (flecks.instanceColor) flecks.instanceColor.needsUpdate = true;
}
g = createBattle(scene, level, audio, (...args) => hud?.say(...args), burst, createArchers(scene));
const updateSweepTrail = createSweepTrail(scene, g);
const posts = createPosts(scene, level, g),
  updateStandard = createStandard(scene, g);
g.realm.npcs = posts.npcs;
const drawMission = createMissionView(scene,g,posts.shade);
g.emperorAtCourt = () => (atCourt(g) ? imperialPost : null);
const town = createTown(scene, level),
  ranks = createRanks(scene);
g.civilians=town.people.filter(p=>p.outside && p.town!==null);
const wildlife=createWildlife(scene);
g.tactical = false;
g.waypoint = null;
g.portrait = false;
let portraitYaw = 0,
  portraitPitch = 0;
// Nearby actors cast inexpensive planar silhouettes sharing their source
// geometry and bone matrices. The stencil prevents stacked darkening.
const projected = new T.ShaderMaterial({
  vertexShader: `void main(){
 vec4 p=vec4(position,1.);
#ifdef USE_INSTANCING
 p=instanceMatrix*p;
#endif
 p=modelMatrix*p;p.xz+=p.y*vec2(.857,1.16);p.y=.004;
 gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader: `void main(){gl_FragColor=vec4(.105,.066,.052,.42);}`,
  side: T.DoubleSide,
  forceSinglePass: true,
  transparent: true,
  depthWrite: false,
  stencilWrite: true,
  stencilRef: 1,
  stencilFunc: T.NotEqualStencilFunc,
  stencilZPass: T.ReplaceStencilOp,
});
const contactTex = canvas(
  128,
  128,
  (c) => {
    let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#2514049f');
    g.addColorStop(0.45, '#22120557');
    g.addColorStop(1, '#27190600');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  },
  false,
);
const contactMat = new T.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false });
const actors = [g.hero, g.horse];
const drawArrows = createMissiles(scene);
const shadows = actors.map((a, i) => {
  const solid = group(scene),
    visibility = [];
  a.root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false;
    let m = new T.Mesh(o.geometry, projected);
    if (!o.visible || o.parent === g.hero.staff) visibility.push({ source: o, shadow: m });
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
    m.matrixWorld = o.matrixWorld;
    m.frustumCulled = false;
    m.renderOrder = 1;
    solid.add(m);
  });
  solid.updateMatrixWorld = () => {};
  const blob = plane(scene, contactMat, i === 1 ? 1.43 : 1.14, i === 1 ? 3.19 : 0.91, 0, 0.006, 0);
  blob.renderOrder = 2;
  return { a, solid, blob, visibility };
});
const frustum = new T.Frustum(),
  vp = new T.Matrix4(),
  shadowArea = new T.Sphere(V(), 4.5);
function placeShadows() {
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));

  for (let i = 0; i < shadows.length; i++) {
    const { a, solid, blob, visibility } = shadows[i],
      root = a.root,
      d = dist(g.p, root.position);
    for (const { source, shadow } of visibility) shadow.visible = source.visible && source.parent.visible;
    shadowArea.center.copy(root.position);
    solid.visible = root.visible && d < (quality === 1 ? 12 : 23) && frustum.intersectsSphere(shadowArea);
    blob.visible = root.visible && d < 47 && (i !== 0 || !g.ride);
    if (blob.visible) {
      blob.position.x = root.position.x;
      blob.position.z = root.position.z;
      blob.rotation.z = root.rotation.y;
    }
  }
}
function resize() {
  let area = innerWidth * innerHeight,
    target = quality === 2 ? 2950000 : quality === 1 ? 970000 : 2010000;
  renderer.setPixelRatio(min(devicePixelRatio, Math.sqrt(target / area)) * (quality === 0 ? scale : 1));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
function qualityChange() {
  quality = (quality + 1) % 3;
  scale = 1;
  resize();
  $('quality').textContent = '画质 · ' + ['自适应', '流畅', '高清'][quality];
}
function sizeBook() {
  const scale = Math.max(1, Math.min(innerWidth / 1260, innerHeight / 850, 2.5));
  $('menu').style.setProperty('--book-scale', scale);
}
sizeBook();
addEventListener('resize', sizeBook);
addEventListener('resize', resize);
resize();
const limiter = createFrameLimit();
let last = 0,
  start = 0,
  rendered = 0,
  under = 0,
  stable = 0;
function pause(on) {
  g.gear.cancel();
  paused = on;
  g.cancelSweep();
  if (on) duelView.hide();
  keys = {};
  drag = null;
  resetLook();
  last = 0;
  limiter.reset();
  rendered = 0;
  start = 0;
  if (on && document.pointerLockElement) document.exitPointerLock();
  $('menu').hidden = !on;
  $('hud').hidden = on;
  audio.update(0, 0, false, on);
  archive.save();
  if (on) showPage();
  else world.focus();
  schedule();
}
hud = createHud(g, level, town);
const duelView = createDuelView(g,level,hud.say,()=>{
  g.gear.cancel();
  g.cancelSweep();
  keys = {};
  drag = null;
  resetLook();
  world.focus();
});
let page = 'atlas';
const resumePlay = () => pause(false);
const armory = createArmory(g, openPage, resumePlay, hud.say);
const journal = createJournal(g, openPage, resumePlay);
const audience = createAudience(g);
const district = createDistrict(g, openPage, resumePlay);
g.onTalk = (npc) => openPage(npc.kind === 'emperor' ? 'court' : 'dialogue');
const archive = createArchive(g, {
  resume: resumePlay,
  notice: hud.say,
  loaded() {
    duelView.hide();
    keys = {};
    resetLook();
    drag = null;
    aim = 1.15 + (g.transfer?.lift ?? Number(g.ride)) * 0.72;
    rad = zoom;
    particles.length = 0;
    hud.resetClock();
    posts.update(0);
    updateStandard(0);
    page = 'atlas';
    last = 0;
    limiter.reset();
  },
});
$('menu').addEventListener('click', (e) => {
  const path = e.composedPath();
  if (paused && ['journal', 'court', 'district', 'grid'].some((id) => path.includes($(id)))) archive.save();
});
function showPage() {
  sizeBook();
  refreshAt = sceneryAt = 0;
  $('archive').hidden = page !== 'archive';
  $('armory').hidden = page !== 'armory';
  $('grid').hidden = page !== 'atlas';
  $('controls').hidden = page !== 'controls';
  $('journal').hidden = page !== 'journal';
  $('court').hidden = page !== 'court';
  $('district').hidden = page !== 'district' && page !== 'dialogue';
  $('menu').querySelector('.panel').scrollTop = 0;
  $('menu').querySelector('.panel > section:not([hidden])').scrollTop = 0;
  for (const tab of document.querySelectorAll('#booktabs button'))
    tab.classList.toggle('active', tab.dataset.page === (page === 'dialogue' ? 'district' : page));
  if (page === 'archive') archive.render();
  else if (page === 'atlas') hud.atlas();
  else if (page === 'journal') journal.render();
  else if (page === 'court') audience.render();
  else if (page === 'district' || page === 'dialogue') district.render(page === 'dialogue');
  updateMenuClock();
}
function openPage(id) {
  if (id === 'imperial') {
    audience.target();
    id = 'court';
  }
  page = id;
  if (!paused) pause(true);
  else showPage();
}
function cycleYear() {
  const h = g.history;
  if (h.ended) {
    openPage('journal');
    return;
  }
  h.setRate(speeds[(speeds.indexOf(h.rate) + 1) % speeds.length]);
  hud.say(
    h.rate ? '年速 ' + h.rate + '×　' + secondsPerYear / h.rate + ' 秒一岁' : '年份暂停 · 战斗照常',
    1.75,
  );
}
function markTask() {
  if (!g.history.objective) {
    openPage('journal');
    return;
  }
  g.history.pin();
  hud.say(g.waypoint ? '差事目的地 · ' + g.waypoint.name : '已取消导航', 1.2);
}
for (const tab of document.querySelectorAll('#booktabs button'))
  tab.onclick = () => openPage(tab.dataset.page);
$('fieldStory').onclick = () => openPage('journal');
$('stores').onclick = () => openPage('district');
$('fieldRank').onclick = () => openPage('court');
$('duty').onclick = markTask;
$('calendar').onclick = cycleYear;

$('pause').onclick = $('minibtn').onclick = () => openPage('atlas');
$('fps').onclick = () => openPage('controls');
$('close').onclick = $('resume').onclick = () => pause(false);
$('quality').onclick = qualityChange;
$('reset').onclick = () => {
  g.tactical = false;
  g.portrait = false;
  g.reset();
  pause(false);
};
$('menu').onclick = (e) => {
  if (e.target === $('menu')) pause(false);
};
function enable() {
  if (!started) {
    audio.enable(!mute);
    started = true;
  }
}
function sound() {
  mute = !mute;
  audio.enable(!mute);
  $('waves').setAttribute('d', mute ? 'M16 10l5 5m0-5l-5 5' : 'M16 9q3 3 0 6M19 6q6 6 0 12');
}
$('sound').onclick = sound;
function key(code, ally = null) {
  if (!paused && duelView.choosing && code === 'Escape') return duelView.key(code);
  if (code === 'Escape') {
    if (paused) pause(false);
    else openPage('atlas');
    return;
  }
  const tab = { KeyL: 'archive', KeyH: 'journal', KeyG: 'court', KeyB: 'district', KeyM: 'atlas', KeyO: 'controls' }[code];
  if (tab) {
    if (paused && page === tab) pause(false);
    else openPage(tab);
    return;
  }
  if (!paused && duelView.key(code)) return;
  if (!paused && (code==='Digit5'||code==='Numpad5')) {
    g.parley.request();
    return;
  }
  if (!paused && g.parley.active && code!=='KeyV') return;
  if (!paused && code === 'KeyY') {
    cycleYear();
    return;
  }
  if (!paused && code === 'KeyN') {
    markTask();
    return;
  }
  if (code === 'KeyV') {
    sound();
    return;
  }
  if (paused) {
    if (page === 'armory') armory.choose(code);
    return;
  }
  if (code === 'KeyI') { armory.locate(); return; }
  if (code === 'KeyU') { g.gear.requestReload(); return; }
  if (code === 'KeyZ') {
    const err = g.realm.eat();
    if (err) hud.say(err);
    return;
  }
  if (code === 'KeyF') {
    g.army.orderTroops(4);
    return;
  }
  if (code === 'KeyP') {
    resetLook();
    g.tactical = false;
    g.portrait = !g.portrait;
    portraitYaw = g.facing + 0.18;
    portraitPitch = 0.08;
    return;
  }
  if (
    g.portrait &&
    (code.startsWith('Arrow') ||
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'primary', 'alt', 'KeyE', 'KeyQ', 'KeyR'].includes(code))
  ) {
    g.portrait = false;
    resetLook();
  }
  if (/^(Digit|Numpad)[1234]$/.test(code)) {
    g.army.orderTroops(Number(code.slice(-1)));
    return;
  }
  if (code === 'KeyT') {
    g.tactical = !g.tactical;
    g.portrait = false;
    overviewYaw = 1.89;
    overviewPitch = 0.52;
    overviewRange = 1;
    resetLook();
    enteringOverview = true;
    return;
  }
  if (!g.gear.ranged) {
    if (code === 'primary' && (keys.alt || keys.KeyK)) return;
    if (code === 'alt' || code === 'KeyK') {
      // Guard or lance charge takes priority over a pending melee swing.
      keys.primary = false;
      g.cancelSweep();
    }
  }
  keys[code] = true;
  if (code === 'Space') keys.jump = true;
  if (code === 'KeyE') g.interact();
  if (code === 'KeyQ') g.ride ? g.dismount() : g.call();
  if (code === 'KeyR') {
    keys.primary = keys.alt = false;
    resetLook();
    g.tactical = false;
    g.reset();
  }
  if (code === 'Home') {
    resetLook();
    g.tactical = g.portrait = false;
    g.angle = Math.PI - g.facing;
    g.pitch = 0.135;
  }
  if (code === 'KeyJ' && (g.gear.ranged || (!keys.alt && !keys.KeyK))) g.strike();
  if (code === 'primary') {
    if (g.gear.ranged) g.strike();
    else g.pressPrimary(g.time, ally);
  }
  if (code === 'KeyC') {
    if (document.pointerLockElement) document.exitPointerLock();
    else
      try {
        if (!world.requestPointerLock) hud.say('当前窗口支持直接移动鼠标转向');
        else world.requestPointerLock()?.catch(() => hud.say('当前窗口支持直接移动鼠标转向'));
      } catch {}
  }
}
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  // Some embedded browsers forward only the letter or the Windows virtual key.
  const mapKey = e.code === 'KeyM' || e.key === 'm' || e.key === 'M' || e.keyCode === 77;
  const code = mapKey ? 'KeyM' : e.code;
  if (!code) return;
  if (
    paused &&
    ['SELECT', 'INPUT'].includes(e.target.tagName) &&
    !['Escape', 'KeyL', 'KeyB', 'KeyM', 'KeyH', 'KeyG', 'KeyO'].includes(code)
  )
    return;
  if (mapKey || code === 'Space' || code.startsWith('Arrow')) e.preventDefault();
  if (!e.repeat) {
    enable();
    key(code);
  }
}, { capture: true });
addEventListener('keyup', (e) => {
  keys[e.code] = false;
});
addEventListener('blur', () => {
  g.gear.cancel();
  g.cancelSweep();
  keys = {};
  drag = null;
  resetLook();
});
document.addEventListener('pointerlockchange', () => {
  g.gear.cancel();
  g.cancelSweep();
  resetLook();
  drag = null;
  keys.primary = keys.alt = false;
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !paused) pause(true);
  last = 0;
  limiter.reset();
  if (!document.hidden) schedule();
});
addEventListener('pointerdown', enable);
world.oncontextmenu = (e) => e.preventDefault();
const look = createCameraControls(g, world, rotate, () => paused || !!g.duel.state || duelView.choosing);
const resetLook = look.reset;
const screenButton = $('fullscreen');
const fullScreenActive = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function syncScreen() {
  const full = fullScreenActive();
  screenButton.title = full ? '退出全屏' : '进入全屏';
  screenButton.setAttribute('aria-label', screenButton.title);
  screenButton.setAttribute('aria-pressed', String(full));
  $('screenCorners').setAttribute('d', full
    ? 'M4 9H9V4 M20 9H15V4 M9 20V15H4 M15 20V15H20'
    : 'M9 4H4V9 M15 4H20V9 M4 15V20H9 M20 15V20H15');
  drag = null;
  resetLook();
  sizeBook();
  resize();
}
document.addEventListener('fullscreenchange', syncScreen);
document.addEventListener('webkitfullscreenchange', syncScreen);
screenButton.onclick = async () => {
  const root = document.documentElement;
  screenButton.blur();
  resetLook();
  try {
    if (fullScreenActive()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
  } catch {
    hud.say('当前窗口无法切换全屏，请使用浏览器的全屏功能。');
  }
};
const pickPos = V();
function pickTrooper(e) {
  if (g.tactical || g.portrait || g.army.combat) return false;
  const px = document.pointerLockElement ? innerWidth * 0.5 : e.clientX,
    py = document.pointerLockElement ? innerHeight * 0.5 : e.clientY;
  let target = null,
    best = Infinity;
  for (const a of g.army.allies) {
    const d = dist(g.p, a.pos);
    if (!a.health || d > 6) continue;
    pickPos.set(a.pos.x, a.officer || a.kind === 'horse' || a === g.realm?.imperialLead ? 1.69 : 1.17, a.pos.z).project(camera);
    const w = innerHeight / (d + rad);
    const score = hypot(
      (px - ((pickPos.x + 1) * innerWidth) / 2) / w,
      ((py - ((1 - pickPos.y) * innerHeight) / 2) / w) * 0.53,
    );
    if (pickPos.z < 1 && pickPos.z > 0 && score < 0.42 && score < best) {
      best = score;
      target = a;
    }
  }
  return target;
}
world.onpointerdown = (e) => {
  if (paused) return;
  if (g.duel.state || duelView.choosing) {
    if (e.pointerType !== 'touch' && e.button !== 1) duelView.key(e.button === 2 ? 'alt' : 'primary');
    return;
  }
  world.focus();
  if (!document.pointerLockElement) world.setPointerCapture(e.pointerId);
  if (e.pointerType !== 'touch') {
    if (e.button === 0) {
      const ally = g.gear.aim || keys.alt ? null : pickTrooper(e);
      if (ally && g.gear.ranged) g.army.select(ally);
      else key('primary', ally);
    }
    if (e.button === 2) key('alt');
  }
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
};
function rotate(yaw, pitch) {
  if (!yaw && !pitch) return;
  if (g.portrait) {
    portraitYaw -= yaw;
    portraitPitch = clamp(portraitPitch + pitch, -0.4, 0.6);
  } else if (g.tactical) {
    overviewYaw += yaw;
    overviewPitch = clamp(overviewPitch + pitch * 0.45, 0.28, 1.34);
  } else {
    g.angle += yaw;
    g.pitch = clamp(g.pitch + pitch * 0.72, -0.67, 0.93);
  }
}
world.onpointermove = (e) => {
  if (paused || e.pointerType === 'mouse' || drag?.id !== e.pointerId) return;
  rotate((e.clientX - drag.x) * 0.006, (e.clientY - drag.y) * 0.006);
  drag.x = e.clientX;
  drag.y = e.clientY;
};
function finishPrimary(cancelled) {
  if (!keys.primary) return;
  keys.primary = false;
  if (cancelled) g.cancelSweep();
  else g.releasePrimary();
}
world.onpointercancel = world.onpointerup = (e) => {
  if (e.type === 'pointercancel') g.gear.cancel();
  drag = null;
  if (e.pointerType === 'touch') return;
  keys.alt = false;
  finishPrimary(e.type === 'pointercancel');
};
// With both buttons down, pointerup only fires when the last one is released.
world.addEventListener('mousedown', (e) => {
  // A second mouse button does not produce another pointerdown.
  if (paused || g.duel.state || duelView.choosing || (e.buttons & 3) !== 3) return;
  if (e.button === 0) key('primary');
  if (e.button === 2) key('alt');
});
addEventListener('mouseup', (e) => {
  if (e.button === 2) keys.alt = false;
  if (e.button === 0) finishPrimary(false);
});
world.onwheel = (e) => {
  e.preventDefault();
  if (g.duel.state) return;
  if (g.tactical) {
    overviewRange = clamp(overviewRange + e.deltaY * 0.00082, 0.52, 1.75);
    return;
  }
  zoom = clamp(zoom + e.deltaY * 0.0036, 2.56, 7.75);
};
for (const b of document.querySelectorAll('#orders button')) {
  b.onclick = () => {
    key(b.dataset.code);
    world.focus();
  };
}
for (let [id, code] of [
  ['use', 'KeyE'],
  ['attack', 'primary'],
  ['alt', 'KeyK'],
  ['sweep', 'alt'],
  ['run', 'ShiftLeft'],
  ['call', 'KeyQ'],
]) {
  const b = $(id);
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    key(code);
  };
  if (code === 'primary') {
    b.onpointerup = () => finishPrimary(false);
    b.onpointercancel = b.onlostpointercapture = () => {
      if (keys.primary) g.gear.cancel();
      finishPrimary(true);
    };
  } else b.onlostpointercapture = () => (keys[code] = false);
}
const joy = $('joy');
function stick(e) {
  let a = joy.getBoundingClientRect(),
    x = e.clientX - a.left - a.width / 2,
    z = e.clientY - a.top - a.height / 2,
    m = max(39, hypot(x, z));
  keys.jx = x / m;
  keys.jy = z / m;
  $('nub').style.transform = 'translate(' + keys.jx * 39 + 'px,' + keys.jy * 39 + 'px)';
}
joy.onpointerdown = (e) => {
  joy.setPointerCapture(e.pointerId);
  stick(e);
};
joy.onpointermove = (e) => {
  if (joy.hasPointerCapture(e.pointerId)) stick(e);
};
joy.onlostpointercapture = () => {
  keys.jx = keys.jy = 0;
  $('nub').style.transform = 'none';
};
const overviewCenter = V(0, 0, -25);
const focus = V(),
  direction = V();
function follow(dt) {
  const a = g.angle,
    k = g.pitch,
    mounted = g.transfer?.lift ?? Number(g.ride);
  aim = smooth(aim, g.dead ? 0.69 : 1.15 + g.p.y * 0.52 + 0.72 * mounted, dt * 8);
  // Give the drawn bow and the first metres of flight room beside the helmet.
  shoulder = smooth(shoulder, g.gear.ranged && !g.charging ? 0.78 : 0.51, dt * 9);
  focus.set(g.p.x + shoulder * cos(a), aim, g.p.z + shoulder * sin(a));
  direction.set(-sin(a) * cos(k), sin(k), cos(a) * cos(k));
  let r = zoom;
  // Clip the boom analytically against nearby walls and roofs, without mesh raycasts.
  for (let o of level.obstacles) {
    if (o.h < 1.28 || abs(o.x - focus.x) > o.w + r || abs(o.z - focus.z) > o.d + r) continue;
    let ix = 1 / (direction.x || 0.00001),
      iz = 1 / (direction.z || 0.00001);
    let x1 = (o.x - o.w - 0.19 - focus.x) * ix,
      x2 = (o.x + o.w + 0.19 - focus.x) * ix,
      z1 = (o.z - o.d - 0.19 - focus.z) * iz,
      z2 = (o.z + o.d + 0.19 - focus.z) * iz;
    let lo = max(min(x1, x2), min(z1, z2)),
      hi = min(max(x1, x2), max(z1, z2));
    if (lo < hi && lo > 0 && lo < r && focus.y + lo * direction.y < o.h + 0.16) r = max(1.1, lo - 0.15);
  }
  if (!mounted && !g.transfer) {
    const h = g.horse.root.position,
      dx = h.x - focus.x,
      dz = h.z - focus.z,
      d = dx * direction.x + dz * direction.z;
    if (d > 0.72 && d < r + 1 && abs(dx * cos(a) + dz * sin(a)) < 0.73 && aim + d * direction.y < 2.14)
      r = max(1.25, d - 0.91);
  }
  rad = r < rad ? r : smooth(rad, r, dt * 9);
  camera.position.copy(focus).addScaledVector(direction, rad);
  if (g.shake && g.time - g.hit < 0.25)
    camera.position.y += sin(g.time * 84) * g.shake * Math.exp(-(g.time - g.hit) * 12);
  camera.position.y = max(0.2, camera.position.y);
  if (g.tactical) {
    const target = g.army.localTarget,
      atHome = abs(g.p.x) < 22 && g.p.z > -13 && g.p.z < 24;
    const x = target ? (target.pos.x + g.p.x) * 0.5 : g.p.x;
    const z = target ? (target.pos.z + g.p.z) * 0.5 : atHome ? -3 : g.p.z;
    const span =
      (target ? clamp(16 + dist(g.p, target.pos) * 0.61, 19, 47) : atHome ? 41 : 25) *
      overviewRange *
      clamp(1.52 / camera.aspect, 1, 1.6);
    overviewCenter.x = enteringOverview ? x : smooth(overviewCenter.x, x, dt * 4);
    overviewCenter.z = enteringOverview ? z : smooth(overviewCenter.z, z, dt * 4);
    overheadDistance = enteringOverview ? span : smooth(overheadDistance, span, dt * 2.5);
    enteringOverview = false;
    focus.copy(overviewCenter);
    const h = overheadDistance * cos(overviewPitch);
    camera.position.set(
      focus.x - h * sin(overviewYaw),
      max(atHome ? 23 : 9, overheadDistance * sin(overviewPitch)),
      focus.z + h * cos(overviewYaw),
    );
    if (abs(camera.position.x) < 23 && abs(camera.position.z + 12) < 6)
      camera.position.y = max(camera.position.y, 20);
  } else if (g.portrait) {
    const head = g.hero.root.getObjectByName('head');
    head.getWorldPosition(focus);
    focus.y += 0.049;
    const radius = 1.04;
    camera.position.set(
      focus.x + sin(portraitYaw) * radius,
      focus.y + portraitPitch * radius,
      focus.z + cos(portraitYaw) * radius,
    );
  }
  if (g.duel.state) duelView.camera(camera,focus);
  camera.lookAt(focus);
  camera.updateMatrixWorld();
  if (g.gear.ranged && !g.duel.state && !g.portrait && !g.tactical) {
    g.sight ??= { origin:V(), dir:V() };
    g.sight.origin.copy(camera.position);
    camera.getWorldDirection(g.sight.dir);
  } else g.sight = null;
  const fov = smooth(camera.fov, g.duel.state ? 52 : g.portrait ? 37 : g.tactical ? 54 : g.charging ? 70 : g.gear.aim ? 39 : 62, dt * 7);
  if (abs(camera.fov - fov) > 0.001) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  skyLight.dome.position.copy(camera.position);
  skyLight.dome.material.uniforms.time.value = g.time * 0.28;
}
function simulate(dt) {
  const n = max(1, Math.ceil(dt / 0.017));
  for (let i = 0; i < n; i++) g.move(dt / n, paused ? menuKeys : keys);
}
function advance(dt) {
  look.step(dt);
  simulate(dt);
  drawWorld(dt);
}
function drawWorld(dt) {
  town.update(dt, g);
  wildlife(g,dt);
  g.draw(dt);
  updateSweepTrail();
  posts.update(dt);
  updateStandard(dt);
  fx(dt);
  animateFires(g.time, g.p);
  follow(dt);
  drawMission(camera,dt);
  drawArrows(g,camera);
  level.update?.(camera);
  ranks.draw(dt, g, camera);
  placeShadows();
  if (!paused) {
    audio.update(dt, g.speed, g.ride, false, !g.dead && inCombat());
    hud.update(camera);
    duelView.update();
  }
}
// Menus capture controls, never the simulation clock. Only redraw the blurred
// background occasionally. Strategic AI, movement and combat use the normal ticks.
const menuKeys = {}, clockLine = document.createElement('span');
clockLine.id = 'liveClock';
$('saveStatus').after(clockLine);
let refreshAt = 0, sceneryAt = 0, lastScenery = 0;
function inCombat() {
  return !!(g.duel.state || g.army.combat || (g.hurt >= 0 && g.time - g.hurt < 2));
}
function updateMenuClock() {
  const danger = g.dead || inCombat();
  clockLine.classList.toggle('danger', !!danger);
  clockLine.textContent = '● ' + (g.dead ? '力竭回城' : g.duel.state ? '决斗中' : danger ? '交战中' : '实时') +
    '　前' + g.history.bc + '年　生命 ' + Math.round(g.health);
}
function menuStep(dt) {
  simulate(dt);
  audio.update(dt, 0, false, true, !g.dead && inCombat());
  if (page === 'atlas') hud.atlas(true);
  if (g.time >= refreshAt) {
    refreshAt = g.time + 0.48;
    updateMenuClock();
    if (!$('menu').querySelector('button:active,select:active')) {
      if (page === 'district' || page === 'dialogue') district.live();
      if (page === 'journal') journal.live();
      if (page === 'court') audience.live();
      if (page === 'archive') archive.live();
    }
  }
  if (g.time >= sceneryAt) {
    sceneryAt = g.time + 0.12;
    drawWorld(min(0.16, max(dt, g.time - lastScenery)));
    lastScenery = g.time;
    renderer.render(scene, camera);
  }
}
let waiting = false;
function schedule() {
  if (!waiting && !document.hidden) {
    waiting = true;
    requestAnimationFrame(frame);
  }
}
function frame(ms) {
  waiting = false;
  if (document.hidden) return;
  schedule();
  if (!limiter.due(ms)) return;
  let dt = last ? min(paused ? 0.25 : 0.072, (ms - last) * 0.001) : 1 / 60;
  if (dt <= 0) return;
  last = ms;
  if (paused) return menuStep(dt);
  advance(dt);
  inBake = false;
  renderer.render(scene, camera);
  frameNo++;
  rendered++;
  // Exclude the initial shader compilation from the live FPS window.
  if (frameNo === 1) {
    $('sleep').hidden = true;
    if (!paused && document.activeElement === document.body) world.focus({preventScroll:true});
    rendered = 0;
    return;
  }
  if (!start) start = ms;
  if (ms - start >= 1000) {
    actualFPS = Math.round(((rendered - 1) * 1000) / (ms - start));
    $('fps').textContent = min(60, actualFPS) + ' FPS';
    if (!quality) {
      under = actualFPS < 52 ? under + 1 : 0;
      stable = actualFPS >= 59 ? stable + 1 : 0;
      if (under >= 2 && scale > 0.64) {
        scale = max(0.64, scale - 0.12);
        under = 0;
        resize();
      }
      if (stable >= 9 && scale < 1) {
        scale = min(1, scale + 0.06);
        stable = 0;
        resize();
      }
    }
    start = ms;
    rendered = 1;
  }
}
world.addEventListener('webglcontextrestored', () => {
  renderer.shadowMap.needsUpdate = true;
});
if (__TEST__)
  window.game = {
    archive,
    g,
    scene,
    renderer,
    camera,
    level,
    town,
    advance,
    ranks,
    placeShadows,
    pause,
    keys: () => keys,
    stats: () => ({ actualFPS, scale, shadowPasses, frameNo, ...renderer.info.render }),
  };
archive.start();
schedule();
