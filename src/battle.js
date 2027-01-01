import { createTowerView } from './tower-view.js';
import {shoreLimit} from './provinces.js';
import { createRealm } from './realm.js';
import { createHistory } from './chronicle.js';
import { createRegalia } from './regalia.js';
import { createCourt } from './court.js';
import { createArmy, arcOfHit, scaledDamage } from './army.js';
import { createHorse } from './horse.js';
import { createRecall } from './recall.js';
import { createParley } from './parley.js';
import { createDuel } from './duel.js';
import { createSiege } from './siege.js';
import { fullDraw, sweepYaw, sweepStart, sweepEnd, sweepDuration } from './sweep.js';
import { createWarrior } from './warrior.js';
import { createWeapons } from './weapons.js';
import { bounds } from './terrain.js';
import { V, pi, tau, sin, cos, abs, min, max, hypot, atan2, clamp } from './land.js';
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const smooth = (a, b, t) => a + (b - a) * (1 - Math.exp(-t)),
  turn = (a, b, t) => a + atan2(sin(b - a), cos(b - a)) * (1 - Math.exp(-t));
const ease = (k) => {
  k = clamp(k, 0, 1);
  return k * k * (3 - 2 * k);
};
const dir = (a) => V(sin(a), 0, cos(a));
const angle = (a, b) => atan2(b.x - a.x, b.z - a.z);
export const actions = {
  emperor: '觐见天子',
  drum: '击鼓振军',
  well: '饮水疗伤',
  rack: '武器架 · 换装',
  hone: '磨砺兵刃',
  supply: '取用补给',
  wagon: '取用补给',
  dummy: '察看草人',
  post: '察看军旗',
  tent: '搜寻补给',
};
const playerMaxHP = 125;
export function createBattle(scene, level, audio, say, burst, bows = null) {
  const hero = createWarrior(false),
    horse = createHorse(),
    hp = horse.root.position,
    p = V(0, 0, 11.65);
  scene.add(hero.root, horse.root);
  hp.set(1.91, 0, 9.51);
  horse.root.rotation.y = pi + 0.077;
  const horseTarget = { kind: 'horse', h: 1.93, x: hp.x, z: hp.z };
  const g = {
    hero,
    horse,
    p,
    enemies: [],
    civilians: [],
    woundCivilian,
    facing: pi,
    angle: 0,
    pitch: 0.135,
    speed: 0,
    ride: false,
    get calling() {
      return !!walkHome;
    },
    time: 0,
    maxHP: playerMaxHP,
    health: playerMaxHP,
    energy: 100,
    kills: 0,
    buff: 0,
    sharp: 0,
    charging: false,
    guard: false,
    attack: null,
    windup: null,
    transfer: null,
    dead: 0,
    reviveUntil: 0,
    hurt: -1,
    stun: 0,
    hit: -1,
    flash: '',
    shake: 0,
    target: null,
    move,
    draw,
    interact,
    dismount,
    call,
    reset,
    findTarget,
    strike,
    pressPrimary,
    releasePrimary,
    cancelSweep,
  };
  g.siege=createSiege(scene,level,g,burst,say,audio);
  const obstacles = level.obstacles;
  // Broad phase: fixed walls and props only enter their neighboring cells once.
  const cells = new Map(),
    cell = (x, z) => Math.floor(x / 8) * 256 + Math.floor(z / 8);
  for (let b of obstacles) {
    for (let x = Math.floor((b.x - b.w - 1.5) / 8); x <= Math.floor((b.x + b.w + 1.5) / 8); x++)
      for (let z = Math.floor((b.z - b.d - 1.5) / 8); z <= Math.floor((b.z + b.d + 1.5) / 8); z++) {
        let id = cell(x*8,z*8);
        if (!cells.has(id)) cells.set(id, []);
        cells.get(id).push(b);
      }
  }
  const empty = [];
  function collide(pos, r, check = false) {
    let x = pos.x,
      z = pos.z;
    pos.x = clamp(x, -bounds.x + r, bounds.x - r);
    pos.z = clamp(z, bounds.north + r, bounds.south - r);
    shoreLimit(pos);
    for (let o of cells.get(cell(pos.x, pos.z)) || empty) {
      let dx = pos.x - o.x,
        dz = pos.z - o.z;
      if (o.disabled || abs(dx) > o.w + r || abs(dz) > o.d + r || pos.y > o.h) continue;
      let sx = dx - clamp(dx, -o.w, o.w),
        sz = dz - clamp(dz, -o.d, o.d),
        l = hypot(sx, sz);
      if (l > r) continue;
      if (l > 0.0001) {
        pos.x += sx * (r / l - 1);
        pos.z += sz * (r / l - 1);
      } else if (o.w - abs(dx) < o.d - abs(dz)) pos.x = o.x + (Math.sign(dx) || 1) * (o.w + r);
      else pos.z = o.z + (Math.sign(dz) || 1) * (o.d + r);
    }
    const hit = abs(pos.x - x) + abs(pos.z - z) > 0.00005;
    if (check) {
      pos.x = x;
      pos.z = z;
    }
    return hit;
  }
  // Check weapon reach and arrows against solid walls and tall props.
  function blockedPath(a, b, lift = null) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const length = hypot(dx, dz);
    if (length < 0.01) return false;
    const n = Math.ceil(length / 5);
    for (let i = 0; i <= n; i++) {
      const x = a.x + (dx * i) / n,
        z = a.z + (dz * i) / n;
      for (const o of cells.get(cell(x, z)) || empty) {
        if (o.h < 1.37 || abs(o.x - x) > o.w + 2.6 || abs(o.z - z) > o.d + 2.6) continue;
        // The practice target has a solid collider of its own.
        if ((b.kind === 'dummy' || b.kind === 'rack') && o.x === b.x && o.z === b.z) continue;
        const x1 = (o.x - o.w - a.x) / (dx || 1e-8),
          x2 = (o.x + o.w - a.x) / (dx || 1e-8);
        const z1 = (o.z - o.d - a.z) / (dz || 1e-8),
          z2 = (o.z + o.d - a.z) / (dz || 1e-8);
        const enter = max(0, min(x1, x2), min(z1, z2));
        const leave = min(1, max(x1, x2), max(z1, z2));
        if (enter >= leave) continue;
        if (lift === null) return true;
        // A tower arrow follows a concave parabola. Its lowest point over
        // the obstacle is at one of the two ends of the crossing.
        const height = u => a.y + (b.y-a.y)*u + 4*lift*u*(1-u);
        if (min(height(enter),height(leave)) <= o.h) return true;
      }
    }
    return false;
  }
  function rideCollide() {
    let a = horse.root.rotation.y,
      hit = false;
    for (let k of [-0.75, 0, 0.86]) {
      let x = hp.x + k * sin(a),
        z = hp.z + k * cos(a);
      contact.set(x, 0, z);
      if (collide(contact, 0.45)) {
        hp.x += contact.x - x;
        hp.z += contact.z - z;
        hit = true;
      }
    }
    return hit;
  }
  const contact = V();
  const recall = createRecall(g, collide);
  g.army = createArmy(g, bows, { audio, say, burst, collide, wound, blockedPath });
  g.playerKills = 0;
  g.history = createHistory(g, say, level.things);
  g.regalia = createRegalia(hero, horse);
  g.court = createCourt(g, say);
  g.realm = createRealm(g, say);
  const drawTowers = level.fortified ? createTowerView(scene, g) : null;
  g.duel = createDuel(g, { collide, wound, audio, burst, say });
  const hit = g.army.damage;
  g.racks = level.things.filter(o => o.kind === 'rack');
  const gear = g.gear = createWeapons(g, level, audio, say, burst, blockedPath);
  g.parley = createParley(g,collide,say);
  g.velocity = V();
  g.selectSoldier = () => {
    if (g.transfer || g.dead) return null;
    const selected = g.army.selected;
    if (selected?.health && dist(p, selected.pos) < 6 && !blockedPath(p, selected.pos)) return selected;
    if (selected) g.army.selected = null;
    const reach = g.ride ? 5.5 : 4.55;
    let best = 0.5,
      unit = null;
    for (const a of g.army.allies) {
      if (!a.health) continue;
      // Riders look past the horse's head. Do not let a passing sentry
      // take the prompt away from a recruit in the same file.
      if (g.ride && (a.watch || a.elite || a.courtGeneral || a.campaign)) continue;
      if (abs(p.x-a.pos.x) > reach || abs(p.z-a.pos.z) > reach) continue;
      const d = dist(p, a.pos);
      if (d > reach) continue;
      const forward = cos(angle(p, a.pos) - (pi - g.angle));
      const score = forward - d * (g.ride ? 0.072 : 0.095);
      if ((score > best || (!unit && d < 2.15)) && forward > 0.28 && !blockedPath(p, a.pos)) {
        best = score;
        unit = a;
      }
    }
    return unit;
  };
  const soldierPrompt = { kind: 'trooper' };
  let footPhase = 0,
    hoof = 0,
    vy = 0,
    vx = 0,
    vz = 0,
    horseSpeed = 0,
    sideSpeed = 0,
    strideForward = 0,
    strideSide = 0,
    saddle = 1.53,
    whistle = 0,
    waitFor = 0,
    chargeTimer = 0,
    tired = false,
    mode = 'idle',
    since = 0,
    lastAttack = -2,
    using = null,
    walkHome = 0,
    stepDust = 0,
    horseLast = -1,
    horsePoseAt = 0;
  function reset(full = false) {
    g.parley.restore();
    if(full)g.siege.restore();
    gear.restore(full ? undefined : gear.snapshot());
    cancelSweep();
    lastAttack = -2;
    g.duel.end(true);
    p.set(0, 0, 11.65);
    hp.set(1.91, 0, 9.51);
    horse.root.rotation.y = pi + 0.077;
    Object.assign(g, {
      health: playerMaxHP,
      energy: 100,
      angle: 0,
      pitch: 0.135,
      speed: 0,
      ride: false,
      transfer: null,
      attack: null,
      charging: false,
      guard: false,
      dead: 0,
      reviveUntil: 0,
      stun: 0,
      hurt: -1,
      hit: -1,
      facing: pi,
      buff: 0,
      sharp: 0,
    });
    vy = vx = vz = horseSpeed = sideSpeed = strideForward = strideSide = chargeTimer = whistle = walkHome = 0;
    using = null;
    g.portrait = false;
    tired = false;
    if (full) g.army.reset();
    else g.army.regroup();
    say('已返回长安');
  }
  // A recall controls movement, not the rider's ability to take the reins.
  // Use the same reach for Q and E, including during the final approach.
  function horseInReach() {
    return dist(p,hp) < 3.05 && !blockedPath(p,hp);
  }
  function findTarget() {
    if (g.transfer || g.dead) return null;
    const mission=g.history.field.contact();
    if(mission)return mission;
    const task=g.history.objective;
    if(!g.ride&&task?.point&&['well','drum'].includes(task.type)&&!g.history.entry.field.phase){
      const prop=level.things.find(it=>it.kind===task.type&&dist(p,it)<=it.reach);
      if(prop)return prop;
    }
    const reachable = !g.ride && horseInReach();
    if (reachable) {
      horseTarget.x = hp.x;
      horseTarget.z = hp.z;
      if (walkHome || (whistle > 0 && g.time < whistle + 4 && !g.army.selected)) return horseTarget;
    }
    const local = g.realm.closestNpc();
    if (local && !g.army.selected) return local;
    const rack = gear.nearest();
    if (rack && !g.army.selected) return rack;
    const soldier = g.selectSoldier();
    if (soldier) {
      Object.assign(soldierPrompt, {
        x: soldier.pos.x,
        z: soldier.pos.z,
        h: soldier.officer || soldier.kind === 'horse' || soldier === g.realm?.imperialLead ? 2.89 : 1.91,
        unit: soldier,
      });
      return soldierPrompt;
    }
    if (g.ride) return null;
    let obj = reachable ? horseTarget : null,
      best = obj ? dist(p,hp) : Infinity;
    const emperor = g.emperorAtCourt?.();
    if (emperor) {
      const d = dist(p, emperor);
      // The brazier sits beside the approach. A direct look at the dais wins
      // there, while turning away still lets the player use the nearby props.
      if (
        d <= emperor.reach &&
        (emperor.x - p.x) * sin(g.angle) - (emperor.z - p.z) * cos(g.angle) > 0.84 * d
      )
        return emperor;
      if (d < best && d <= emperor.reach) {
        best = d;
        obj = emperor;
      }
    }
    for (let it of level.things) {
      let d = dist(it, p);
      if (d > it.reach) continue;
      if (d < best) {
        best = d;
        obj = it;
      }
    }
    return obj;
  }
  function call() {
    if (g.ride || g.transfer || g.dead || walkHome || g.time < whistle) return;
    whistle = g.time + 1.1;
    g.army.selected = null;
    if (horseInReach()) {
      say('战马就在身边 · 按 E 上马');
      return;
    }
    recall.start();
    walkHome = 1;
    say('已唤马 · 靠近后按 E 上马', 1.5);
  }
  // Test a short walking route to the flank. Going round the head or croup
  // avoids walking through the barrel when approaching along the horse's axis.
  function changeSeat(up) {
    const yaw = horse.root.rotation.y;
    const c = cos(yaw),
      s = sin(yaw);
    const local = (x, z) => V(hp.x + x * c + z * s, 0, hp.z + z * c - x * s);
    const lateral = (p.x - hp.x) * c - (p.z - hp.z) * s;
    const fore = (p.x - hp.x) * s + (p.z - hp.z) * c;
    const near = up && lateral < 0 ? -1 : 1;
    const probe = V();
    function clear(start, end) {
      const count = max(1, Math.ceil(dist(start, end) / 0.09));
      let prior = 0;
      for (let i = 0; i <= count; i++) {
        probe.lerpVectors(start, end, i / count);
        if (collide(probe, 0.31, true)) return false;
        const x = probe.x - hp.x,
          z = probe.z - hp.z;
        const radius = ((x * c - z * s) / 0.71) ** 2 + ((x * s + z * c - 0.21) / 1.36) ** 2;
        if (radius < 1 && radius < prior) return false;
        prior = radius;
      }
      return true;
    }
    for (const side of [near, -near]) {
      const flank = local(0.82 * side, -0.14);
      if (collide(flank, 0.32, true) || collide(local(0.55 * side, -0.1), 0.31, true)) continue;
      const routes = up ? [[p.clone(), flank]] : [[flank, local(1.37 * side, -0.29)]];
      if (up)
        for (const end of fore > 0 ? [1.77, -1.39] : [-1.39, 1.77]) {
          const corner = local(0.86 * side, end);
          routes.push([p.clone(), corner, flank], [p.clone(), local(-0.86 * side, end), corner, flank]);
        }
      const path = routes.find((route) => route.every((pos, i) => !i || clear(route[i - 1], pos)));
      if (!path) continue;
      const lengths = path.slice(1).map((pos, i) => dist(path[i], pos));
      const length = lengths.reduce((a, b) => a + b, 0);
      const walk = Math.max(0.23, length / (up ? 2.85 : 1.58) + 0.15);
      const duration = up ? 1.48 : 1.31;
      g.transfer = {
        up,
        side,
        yaw,
        at: g.time,
        walk,
        path,
        lengths,
        length,
        duration,
        u: up ? 0 : 1,
        lift: up ? 0 : 1,
      };
      walkHome =
        horseSpeed =
        sideSpeed =
        strideForward =
        strideSide =
        whistle =
        chargeTimer =
        vy =
        vx =
        vz =
          0;
      g.guard = g.charging = false;
      return;
    }
    say(up ? '马侧受阻，请绕到鞍旁' : '马侧空间不足，请移到空地');
  }
  function transferStep(m, dt) {
    const t = g.time - m.at;
    const { up, side, yaw, walk, duration } = m;
    const walking = up ? t < walk : t >= duration;
    m.gesture = !walking;
    if (walking) {
      const time = clamp(up ? t : t - duration, 0, walk);
      // Integrate a trapezoidal speed curve with a short start and stop.
      const ramp = min(0.15, walk * 0.45);
      const progress =
        (time < ramp
          ? (time * time) / (2 * ramp)
          : time > walk - ramp
            ? walk - ramp - (walk - time) ** 2 / (2 * ramp)
            : time - ramp * 0.5) /
        (walk - ramp);
      let travel = progress * m.length,
        i = 0;
      while (i < m.lengths.length - 1 && travel > m.lengths[i]) travel -= m.lengths[i++];
      const a = m.path[i],
        b = m.path[i + 1];
      const oldX = p.x,
        oldZ = p.z;
      p.lerpVectors(a, b, clamp(travel / max(0.00001, m.lengths[i]), 0, 1));
      const distance = hypot(p.x - oldX, p.z - oldZ);
      g.speed = distance / dt;
      // Step backwards after landing rather than snapping to face away.
      footPhase += ((up ? 1 : -1) * tau * distance) / 1.4;
      const heading = angle(a, b);
      const target = up
        ? heading +
          atan2(sin(yaw - side * 0.69 - heading), cos(yaw - side * 0.69 - heading)) *
            ease((time - walk + 0.33) / 0.29)
        : heading + pi;
      g.facing = turn(g.facing, target, dt * 16);
      m.lift = 0;
    } else {
      const u = (m.u = clamp(up ? (t - walk) / duration : 1 - t / duration, 0, 1));
      m.lift = ease((u - 0.3) / 0.35);
      m.load = ease((u - 0.09) / 0.16) * (1 - ease((u - 0.3) / 0.16));
      m.vault = ease((u - 0.35) / 0.23) * (1 - ease((u - 0.74) / 0.2));
      m.x = side * (0.82 - 0.16 * ease(u / 0.27) - 0.66 * ease((u - 0.4) / 0.34));
      m.z = -0.14 * (1 - ease((u - 0.21) / 0.55));
      m.turn = -side * (0.69 + 0.3 * ease(u / 0.25)) * (1 - ease((u - 0.33) / 0.3));
      p.set(hp.x + cos(yaw) * m.x + sin(yaw) * m.z, 0, hp.z - sin(yaw) * m.x + cos(yaw) * m.z);
      g.facing = turn(g.facing, yaw + m.turn, dt * 21);
      g.speed = 0;
      if (!m.sound && (up ? u > 0.39 : u < 0.32)) {
        audio.play('mount');
        m.sound = true;
      }
    }
    if (t >= walk + duration) {
      g.ride = up;
      if (up) {
        g.facing = yaw;
        p.copy(hp);
      }
      g.transfer = null;
    }
  }
  function dismount() {
    if (!g.ride || g.transfer || g.dead || g.duel.state || g.attack || g.windup || using) return;
    changeSeat(false);
  }
  function interact() {
    if (g.transfer || g.dead || g.attack || g.windup || using || p.y > 0.1) return;
    const chosen = findTarget();
    if(chosen?.kind==='duty')return g.history.field.begin(chosen);
    if (chosen?.kind === 'rack') {
      if (g.onRack) g.onRack();
      else use(chosen);
      return;
    }
    if (chosen?.kind === 'emperor') {
      g.onTalk?.(chosen);
      return;
    }
    if (['merchant', 'recruiter', 'doctor'].includes(chosen?.kind)) {
      g.realm.npc = chosen;
      g.onTalk?.(chosen);
      return;
    }
    if (chosen?.kind === 'trooper') {
      g.army.toggle(chosen.unit);
      return;
    }
    if (g.ride) return;
    const it = chosen;
    if (it === horseTarget) return changeSeat(true);
    if (!it) {
      call();
      return;
    }
    using = { it, at: g.time, done: false };
  }
  function use(it) {
    const t = g.time;
    if (it.until > t) {
      say('补给准备中 · ' + Math.ceil(it.until - t) + ' 秒');
      return;
    }
    g.history.signal(it.kind);
    switch (it.kind) {
      case 'drum':
        g.buff = t + 40;
        g.energy = 100;
        it.until = t + 5;
        audio.play('drum');
        say('战鼓齐鸣 · 40 秒内长矛伤害提高');
        break;
      case 'well':
        g.health = playerMaxHP;
        g.energy = 100;
        audio.play('drink');
        say('饮水休整 · 气血与体力已恢复');
        break;
      case 'supply':
      case 'wagon':
      case 'tent':
        g.health = min(playerMaxHP, g.health + 45);
        g.energy = 100;
        it.until = t + 20;
        audio.play('pickup');
        say('取用补给 · 气血恢复 45');
        break;
      case 'fire':
        it.active = !it.active;
        audio.play('fire');
        say(it.active ? '火盆已点燃' : '火盆已熄灭');
        break;
      case 'hone':
      case 'rack':
        g.sharp = 5;
        audio.play('block');
        say('兵刃已利 · 接下来 5 次近战命中伤害提高');
        break;
      case 'dummy':
        say('轻点左键普攻，长按蓄力后松开横扫。持矛按住右键，步战格挡，骑马冲锋');
        break;
      case 'post':
        say('赤旗指向关门，青旗标记敌营');
        break;
    }
  }
  // Defer the light hit until release. The same press can become a charged
  // sweep without first attacking or selecting a friendly soldier.
  const holdDelay = 0.2;
  let press = null;
  function pressPrimary(at = g.time, ally = null) {
    if (press || gear.ranged || g.dead || g.duel.state || g.transfer || using ||
        g.attack || g.time < g.stun || g.charging) return;
    press = { at, ally };
  }
  function cancelSweep() {
    press = null;
    g.windup = null;
  }
  function releasePrimary() {
    if (!press) return;
    const draw = g.windup, ally = press.ally;
    cancelSweep();
    if (g.dead || g.duel.state || g.transfer || using || g.attack || gear.ranged) return;
    if (!draw) {
      if (ally) g.army.select(ally);
      else strike();
      return;
    }
    g.attack = {
      kind: 'sweep', at: g.time, a: g.ride ? g.facing : pi - g.angle, done: false,
      power: draw.power, victims: [], sharpened: g.sharp > 0, dummy: false,
    };
    lastAttack = g.time;
    audio.play('swing');
  }
  function sweepContact(attack, elapsed, dt) {
    if (elapsed < sweepStart || attack.done) return;
    // Sweep the entire arc travelled since the last step, including the width
    // of a soldier. Keep the reach aligned to the moving player, even on horseback.
    const from = sweepYaw(elapsed - dt) - 0.16;
    const to = sweepYaw(elapsed) + 0.16;
    const sword = gear.kind === 'sword';
    const reach = sword ? (g.ride ? 2.42 : 2.14) : g.ride ? 3.24 : 3.08;
    const inArc = (q) => {
      const x = q.x - p.x, z = q.z - p.z;
      if (x * x + z * z > reach * reach) return false;
      const a = atan2(x, z) - g.facing;
      const yaw = atan2(sin(a), cos(a));
      return yaw >= from && yaw <= to && !blockedPath(p, q);
    };
    const { victims, power, sharpened } = attack;
    if(!attack.gate && elapsed>=.29) {
      attack.gate=true;
      g.siege.hit(g.facing,reach,Math.round((sword?19:27)*(1+power)),true);
    }
    const base = (sword ? 48 : g.ride ? 63 : 52) + (g.buff > g.time ? 24 : 0) + (sharpened ? 25 : 0);
    for (const e of g.enemies) {
      if (!e.health || e.dueling || victims.includes(e.i) || !inArc(e.pos)) continue;
      if (!victims.length && sharpened && g.sharp) g.sharp--;
      victims.push(e.i);
      hit(e, base * (1 + power), angle(p, e.pos), (g.ride ? 5 : 3.2) + 5 * power);
      g.shake = 0.032 + power * 0.042;
      g.flash = (sword ? '挥剑' : '横扫') + (victims.length > 1 ? ' ' + victims.length + ' 人' : '') + ' · ' + g.flash;
    }
    for(const u of g.civilians)if(u.struck<attack.at && inArc(u.pos))woundCivilian(u,24+power*24);
    if (!victims.length && !attack.dummy) {
      for (const it of level.things) {
        if (it.kind !== 'dummy' || !inArc(it)) continue;
        attack.dummy = true;
        burst(it, Math.round(6 + 12 * power), 'spark');
        g.hit = g.time;
        g.shake = 0.032 + power * 0.042;
        g.flash = '横扫命中 · ' + Math.round(power * 100) + '% 蓄力';
        audio.play('stab');
        break;
      }
    }
    if (elapsed >= sweepEnd) attack.done = true;
  }
  function strike() {
    if (gear.ranged) {
      if (!using) gear.trigger();
      return;
    }
    if (
      g.dead ||
      g.transfer ||
      g.attack ||
      press ||
      g.windup ||
      g.charging ||
      g.guard ||
      using ||
      g.time < g.stun ||
      g.time - lastAttack < (gear.kind === 'sword' ? 0.45 : 0.56)
    )
      return;
    let a = g.ride ? horse.root.rotation.y : pi - g.angle;
    let best = Infinity;
    for (let e of g.enemies) {
      if (e.health <= 0) continue;
      let d = dist(p, e.pos);
      if (d > 3.7) continue;
      let angleTo = angle(p, e.pos),
        diff = angleTo - (g.ride ? horse.root.rotation.y : pi - g.angle);
      if (cos(diff) > (g.ride ? 0.61 : 0.32) && d < best) {
        a = angleTo;
        best = d;
      }
    }
    g.attack = gear.kind === 'sword'
      ? { kind:'sweep', at:g.time, a:g.ride ? g.facing : pi-g.angle, done:false,
          power:0, victims:[], sharpened:g.sharp>0, dummy:false }
      : { at: g.time, a, done: false };
    lastAttack = g.time;
    audio.play('swing');
  }
  function melee() {
    if(g.siege.hit(g.attack.a,g.ride?3.54:3.27,24))return;
    const a = g.attack.a,
      fw = dir(a);
    let target = null,
      closest = Infinity;
    for (let e of g.enemies) {
      if (e.health <= 0) continue;
      let x = e.pos.x - p.x,
        z = e.pos.z - p.z,
        d = hypot(x, z),
        along = x * fw.x + z * fw.z;
      if (
        d < closest &&
        d < (g.ride ? 3.54 : 3.27) &&
        along > 0 &&
        abs(x * fw.z - z * fw.x) < 0.89 &&
        !blockedPath(p, e.pos)
      ) {
        closest = d;
        target = e;
      }
    }
    let civilian=null;
    for(const u of g.civilians){
      const x=u.pos.x-p.x,z=u.pos.z-p.z,d=hypot(x,z);
      if(!g.realm.towns[u.town].owned && d<closest && d<(g.ride?3.54:3.27) &&
         x*fw.x+z*fw.z>0 && abs(x*fw.z-z*fw.x)<.77 && !blockedPath(p,u.pos)) {
        civilian=u;closest=d;
      }
    }
    if(civilian){woundCivilian(civilian,24);return;}
    if (target) {
      const damage = (g.ride ? 63 : 52) + (g.buff > g.time ? 24 : 0) + (g.sharp > 0 ? 25 : 0);
      hit(target, damage, angle(p, target.pos), g.ride ? 5 : 3.2);
      if (g.sharp) g.sharp--;
    } else
      for (let it of level.things) {
        if (it.kind !== 'dummy' || dist(it, p) > 3.29 || cos(angle(p, it) - a) < 0.74 || blockedPath(p, it)) continue;
        burst(it, 10, 'spark');
        g.hit = g.time;
        g.shake = 0.032;
        g.flash = '命中';
        audio.play('stab');
        break;
      }
  }
  function woundCivilian(u,amount){
    if(g.realm.towns[u.town].owned || g.time-u.struck<.14)return;
    u.health=Math.max(1,u.health-Math.round(amount));
    u.struck=g.time;u.wait=0;
    const [a,b]=u.route;
    u.next=(a[0]-p.x)**2+(a[1]-p.z)**2>(b[0]-p.x)**2+(b[1]-p.z)**2?0:1;
    g.hit=g.time;g.flash='百姓受伤 · 正在避险';
  }
  function wound(e, raw = 17, ranged = false, incoming = 0, duel = false) {
    if ((!duel && (g.time < g.reviveUntil || g.parley.active || g.duel.state || g.time - g.hurt < 0.52)) || g.dead || g.transfer) return;
    const bearing = ranged ? incoming + pi : angle(p, e.pos);
    const shield = gear.kind === 'sword';
    if (!duel && g.guard && cos(bearing - g.facing) > (shield ? -0.15 : 0.04) && g.energy >= (shield ? 3 : 8)) {
      g.energy -= shield ? 3 : 8;
      audio.play('block');
      burst(p, 9, 'spark');
      g.flash = '格挡';
      g.hit = g.time;
      g.shake = 0.044;
      if (!ranged) {
        e.vel.copy(dir(e.yaw)).multiplyScalar(-3.6);
        e.stun = g.time + 0.41;
      }
      return;
    }
    g.health = max(0, g.health - (duel ? raw : scaledDamage(raw * (g.ride ? 0.78 : 1), arcOfHit(g.facing, bearing + pi))));
    g.hurt = g.time;
    audio.play('hit');
    g.stun = g.time + 0.22;
    if (g.health <= 0) {
      cancelSweep();
      gear.cancel();
      g.dead = g.time + 3;
      p.y = vy = 0;
      g.ride = false;
      g.charging = g.guard = false;
      g.attack = null;
      using = null;
      // Leave the fallen rider in place and move the mount clear of the body.
      if (dist(hp, p) < 0.92) {
        for (const side of [1, -1]) {
          hp.copy(p).addScaledVector(dir(horse.root.rotation.y + side * pi / 2), 1.07);
          rideCollide();
          if (dist(hp,p) >= 0.92) break;
        }
      }
      chargeTimer = vx = vz = horseSpeed = sideSpeed = strideForward = strideSide = 0;
      whistle = walkHome = 0;
      g.speed = 0;
      audio.play('fall');
      say('力竭倒地 · 三秒后原地复活', 3);
    }
  }
  function revive() {
    // Keep the live army and its orders intact when the hero gets back up.
    g.dead = g.stun = 0;
    g.health = playerMaxHP;
    g.energy = 100;
    g.reviveUntil = g.time + 2;
    p.y = vy = 0;
    tired = false;
    say('原地复活 · 两秒内免受战场伤害', 2);
  }
  function slowHorse(factor) {
    vx *= factor;
    vz *= factor;
    g.speed *= factor;
    horseSpeed *= factor;
    sideSpeed *= factor;
  }
  function trample(e) {
    const q = e.pos,
      dx = q.x - p.x,
      dz = q.z - p.z,
      d = hypot(dx, dz);
    if (g.ride && !g.transfer && d < 4.4 && g.time > e.struck && !blockedPath(p, q)) {
      const a = horse.root.rotation.y,
        along = dx * sin(a) + dz * cos(a),
        side = dx * cos(a) - dz * sin(a);
      if (g.charging && along > -0.18 && along < 3.24 && abs(side + 0.34) < 0.98) {
        hit(e, 132, a + clamp(side * 0.75, -0.8, 0.8), 11.5, true);
        slowHorse(0.89);
        return;
      }
      if (
        abs(horseSpeed) > 4 &&
        abs(side) < 0.88 &&
        along * Math.sign(horseSpeed) > -0.07 &&
        abs(along) < 1.74
      ) {
        hit(
          e,
          Math.round(17 + abs(horseSpeed) * 2.3),
          a + (horseSpeed < 0 ? pi : 0) + Math.sign(side || 1) * 0.75,
          8.8,
        );
        slowHorse(0.78);
        return;
      }
    }
  }
  // The same screen-space input always gives the same travel direction.
  // Keep velocity in world space so turning the mount cannot steer the camera or path.
  function moveInView(x, z, pace, dt) {
    const m = pace / max(1, hypot(x, z)),
      c = cos(g.angle),
      s = sin(g.angle);
    vx = smooth(vx, (x * c + z * s) * m, dt * 14);
    vz = smooth(vz, (x * s - z * c) * m, dt * 14);
  }
  function move(dt, k) {
    const lastX = p.x,
      lastZ = p.z;
    g.time += dt;
    const t = g.time;
    if (whistle && t >= whistle - 0.8 && t - dt < whistle - 0.8) audio.play('whistle');
    g.siege.step(dt);
    g.parley.step(dt);
    const x = clamp((k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + (k.jx || 0), -1, 1),
      z = clamp((k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - (k.jy || 0), -1, 1);
    const run = k.ShiftLeft || k.ShiftRight;
    gear.step(k, g.parley.active || using || (g.ride && k.KeyK));
    gear.updateShots(dt);
    if (g.duel.state || g.parley.active) {
      if (press) cancelSweep();
      vx = vz = horseSpeed = sideSpeed = chargeTimer = 0;
      g.charging = g.guard = false;
      g.attack = using = null;
      g.speed = 0;
      g.duel.step(dt);
      if (g.dueling && g.ride) {
        hp.copy(p);
        horse.root.rotation.y = g.facing;
        horseSpeed = g.speed;
      }
    } else if (g.dead) {
      if (t >= g.dead) revive();
    } else if (g.transfer) {
      transferStep(g.transfer, dt);
    } else {
      if (g.energy < 1) tired = true;
      if (g.energy > 24) tired = false;
      // A mounted spear uses the existing lance run, including its wind-up,
      // stamina, braking and contact checks. Never brace while accelerating.
      const lance = g.ride && gear.kind === 'spear' && !!k.alt;
      const defending = !gear.ranged && !!k.alt && !lance;
      const brace = k.KeyK || lance || defending;
      if (brace || gear.ranged) {
        if (press) cancelSweep();
      } else if (k.primary) {
        if (!press) pressPrimary(t - dt);
        if (press && t - press.at + 1e-8 >= holdDelay) {
          g.windup ??= { at: press.at + holdDelay, power: 0 };
          g.windup.power = clamp((t - press.at + 1e-8) / fullDraw, 0, 1);
        }
      } else if (press) releasePrimary();
      if (!gear.ranged && k.KeyJ && !brace) strike();
      if (g.ride) {
        const start = (k.KeyK || lance) && !defending && !tired && !g.attack && z >= 0 && !k.Space;
        if (start && !chargeTimer) {
          chargeTimer = t;
          audio.play('charge');
        }
        if (!start) chargeTimer = 0;
        if (start) {
          // A lance charge supplies its own forward input and builds speed over time.
          const chargePace = max(g.speed, 15.6 * (1 - Math.exp(-3.6 * (t - chargeTimer + dt))));
          moveInView(x * (1.8 / 15.6), 1, min(15.6, chargePace), dt);
        } else {
          // Blend through sideways motion as the thumbstick crosses the horizontal axis.
          const pace = z < 0 ? 3.4 : run && !tired ? 12.8 : 6.2;
          const speed = 2.6 + (pace - 2.6) * ease(abs(z) * 2);
          moveInView(x, z, k.Space ? 0 : min(speed,g.army.marchLimit), dt);
        }
        if (vx * vx + vz * vz < 0.015 ** 2) vx = vz = 0;
        // The horse turns into a forward run, but can back up or sidestep independently.
        if ((gear.raised || defending) && !g.portrait) horse.root.rotation.y = turn(horse.root.rotation.y, pi - g.angle, dt * 13);
        else if (!k.Space && (start || z > 0) && (vx || vz))
          horse.root.rotation.y = turn(horse.root.rotation.y, atan2(vx, vz), dt * 13);
        g.facing = horse.root.rotation.y;
        hp.x += vx * dt;
        hp.z += vz * dt;
        if (rideCollide()) {
          if (hypot(vx, vz) > 6 && t > waitFor) {
            audio.play('neigh');
            waitFor = t + 1;
            burst(hp, 9, 'dust');
          }
          // Keep sliding along a wall, but do not build up momentum into it.
          const dx = (hp.x - lastX) / dt,
            dz = (hp.z - lastZ) / dt;
          vx = clamp(dx, min(0, vx), max(0, vx));
          vz = clamp(dz, min(0, vz), max(0, vz));
        }
        // Only hoof motion and forward impacts need saddle-relative components.
        const fx = sin(g.facing),
          fz = cos(g.facing);
        horseSpeed = vx * fx + vz * fz;
        sideSpeed = vz * fx - vx * fz;
        g.charging = !!(start && horseSpeed > 5 && t - chargeTimer > 0.175);
        if(g.charging)g.siege.charge();
        g.guard = defending && !g.attack && !tired;
        p.copy(hp);
        g.speed = hypot(vx, vz);
        g.energy += dt * (start ? -15 : run && g.speed > 7 ? -7 : 17);
      } else {
        g.guard = !!(brace && !tired && !g.attack && !using && p.y === 0);
        const sprint = run && !g.guard && !tired;
        let m = using ? 0 : g.guard ? 1.85 : g.attack || g.windup ? 2.24 : sprint ? 5.8 : 2.48;
        if (t < g.stun) m *= 0.22;
        moveInView(x, z, min(m,g.army.marchLimit), dt);
        g.speed = hypot(vx, vz);
        if(g.history.work&&!using)g.facing=turn(g.facing,angle(p,g.history.work.p),dt*9);
        if (using) {
          g.facing = turn(g.facing, angle(p, using.it), dt * 11);
          const drum = using.it.kind === 'drum';
          const gap = dist(p, using.it);
          const range = drum
            ? 1.5
            : {
                dummy: 0.95,
                post: 0.86,
                fire: 1.06,
                tent: 2.77,
                wagon: 1.91,
                well: 1.52,
                supply: 1.46,
                rack: 1.38,
              }[using.it.kind] || 1.4;
          if (gap > range && t - using.at < 0.38) {
            const step = min(2.9, (gap - range) / dt);
            vx = ((using.it.x - p.x) * step) / gap;
            vz = ((using.it.z - p.z) * step) / gap;
          } else vx = vz = 0;
          if (!using.done && t - using.at > 0.43) {
            use(using.it);
            using.done = true;
          }
          if (t - using.at > (drum ? 1.34 : 0.99)) using = null;
        } else if (g.attack || g.windup || g.guard || gear.raised) g.facing = turn(g.facing, g.attack?.a ?? pi - g.angle, dt * 18);
        else if (g.speed > 0.22) g.facing = turn(g.facing, atan2(vx, vz), dt * 13);
        g.energy += dt * (sprint && g.speed > 4 ? -10 : g.guard ? -3 : 17);
        p.x += vx * dt;
        p.z += vz * dt;
        if (k.jump && p.y === 0 && !g.guard && !using) {
          vy = 5.62;
          audio.play('jump');
        }
        if (vy || p.y) {
          vy -= 15.4 * dt;
          p.y += vy * dt;
          if (p.y <= 0) {
            p.y = vy = 0;
            audio.play('land');
          }
        }
        collide(p, 0.315);
        const d = dist(p, hp);
        if (d < 0.92 && d > 0.001) {
          p.x += ((p.x - hp.x) * (0.92 - d)) / d;
          p.z += ((p.z - hp.z) * (0.92 - d)) / d;
          collide(p, 0.315);
        }
        if (walkHome && t >= whistle - 0.8) {
          const pace = recall.step(dt);
          if (pace === null || pace < 0) {
            walkHome = horseSpeed = 0;
            if (pace === null) {
              whistle = t;
              audio.play('neigh');
              say('战马已到 · 按 E 上马');
            } else {
              whistle = 0;
              say('战马通行受阻 · 请移到空地再按 Q');
            }
          } else horseSpeed = recall.backing ? -pace : pace;
        }
        const walked = hypot(p.x - lastX, p.z - lastZ);
        g.speed = walked / dt;
        const along = (p.x - lastX) * sin(g.facing) + (p.z - lastZ) * cos(g.facing);
        footPhase += (tau * walked * (along < -0.001 ? -1 : 1)) / (g.speed > 4 ? 2.34 : 1.4);
      }
      if (g.attack) {
        const u = t - g.attack.at;
        if (g.attack.kind === 'sweep') {
          const tempo = gear.kind === 'sword' ? 1.78 : 1;
          sweepContact(g.attack, u * tempo, dt * tempo);
          if (u * tempo > sweepDuration) g.attack = null;
        } else {
          if (u >= 0.26 && !g.attack.done) {
            melee();
            g.attack.done = true;
          }
          if (u > 0.635) g.attack = null;
        }
      }
      g.energy = clamp(g.energy, 0, 100);
    }
    k.jump = false;
    strideForward = horseSpeed;
    strideSide = sideSpeed;
    const v = abs(strideForward);
    if (v > 0.08 || abs(strideSide) > 0.015) {
      const stride = v < 2.8 ? 1.6 : v < 6.3 ? 2.55 : 4.85;
      const prev = hoof;
      hoof += dt * tau * hypot(strideForward / stride, strideSide / 1.15);
      if (walkHome && Math.floor(prev / pi) !== Math.floor(hoof / pi)) {
        const volume = clamp(1 - dist(hp, p) / 32, 0, 1) ** 2;
        if (volume > 0) audio.play('approach', volume);
      }
      if (v > 4 && t >= stepDust && (!walkHome || dist(hp, p) < 50)) {
        burst(hp, 3, 'dust');
        stepDust = t + 0.078;
      }
    }
    g.velocity.set((p.x - lastX) / dt, 0, (p.z - lastZ) / dt);
    if (g.ride && !g.dueling && abs(horseSpeed) > 4) for (const e of g.enemies) if (e.health) trample(e);
    if(g.ride && !g.duel.state && abs(horseSpeed)>4)for(const u of g.civilians)
      if(t-u.struck>.75 && dist(p,u.pos)<1.47 && !blockedPath(p,u.pos))woundCivilian(u,34);
    g.army.step(dt);
    g.history.step(dt);
    g.court.step();
    g.realm.step();
    g.target = g.duel.state || g.parley.active ? null : findTarget();
  }
  function draw(dt) {
    drawTowers?.();
    const t = g.time;
    if (g.ride || g.transfer || walkHome || t < whistle || t > horseLast) {
      const rear = whistle > t ? 0.85 : g.charging ? 0.42 : 0;
      saddle = horse.pose(
        hypot(strideForward, strideSide),
        hoof,
        t,
        rear,
        g.transfer,
        strideSide,
        strideForward,
      );
      horseLast = t + (dist(hp, p) > 24 ? 0.22 : 1 / 25);
    }
    const seat = g.transfer?.gesture ? g.transfer : null;
    const riding = g.transfer ? g.transfer.lift > 0.5 : g.ride;
    const height = saddle * (g.transfer?.lift ?? Number(g.ride));
    if (seat) {
      seat.saddle = saddle;
      seat.turn = g.facing - seat.yaw;
    }
    hero.root.position.copy(p);
    hero.root.position.y += height;
    hero.root.rotation.y = g.facing;
    let next = g.dead
      ? 'dead'
      : g.transfer
        ? seat
          ? 'mount'
          : g.speed > 0.2
            ? 'walk'
            : 'idle'
        : g.attack
          ? 'thrust'
          : chargeTimer
            ? 'charge'
            : g.stun > t
              ? 'hit'
              : g.guard
                ? 'guard'
                : using || (g.history.work && !g.ride && g.speed<.25)
                  ? 'reach'
                  : g.ride
                    ? 'idle'
                    : p.y > 0.01
                      ? 'jump'
                      : g.speed > 4
                        ? 'run'
                        : g.speed > 0.22
                          ? 'walk'
                          : 'idle';
    if (g.windup) next = 'windup';
    if (g.attack?.kind === 'sweep') next = 'sweep';
    if (gear.raised && !g.dead && !g.transfer && !chargeTimer) next = 'aim';
    if (g.dueling && !g.dead) next = g.duelPose || 'idle';
    if (next === 'reach' && using?.it.kind === 'drum') next = 'drum';
    if (next !== mode) {
      mode = next;
      since = g.dueling ? g.duelSince : g.attack?.at ?? g.windup?.at ?? (next === 'drum' ? using.at : t);
    }
    const callTime = whistle > t && !g.transfer ? t - whistle + 1.1 : -1;
    const tempo = next === 'sweep' && gear.kind === 'sword' ? 1.78 : 1;
    hero.pose(mode, (t - since) * tempo, g.speed, riding ? hoof : footPhase, dt * tempo, riding, using?.it.kind, seat,
      callTime, g.dueling, g.windup?.power ?? g.attack?.power ?? 0, gear, g.pitch, t);
  }
  g.playerSave = persistence();
  function persistence() {
    // Preserve timers on the simulation clock. Transient input flags are released on load.
    const fields = [
      'time',
      'health',
      'energy',
      'facing',
      'pitch',
      'angle',
      'speed',
      'kills',
      'playerKills',
      'buff',
      'sharp',
      'dead',
      'stun',
      'hurt',
    ];
    const seatFields = ['at', 'yaw', 'side', 'duration', 'walk', 'u', 'lift'];
    const pick = (obj, fields) => Object.fromEntries(fields.map((k) => [k, obj[k]]));
    const finite = (obj, fields) => fields.every((k) => Number.isFinite(obj[k]) && Math.abs(obj[k]) < 1e10);
    const point = (v) =>
      Array.isArray(v) && v.length === 3 && v.every((n) => Number.isFinite(n) && Math.abs(n) < 2000);
    function snapshot() {
      const m = g.transfer;
      return {
        ...pick(g, fields),
        maxHP: playerMaxHP,
        reviveUntil: g.reviveUntil,
        gear: gear.snapshot(),
        gates:g.siege.snapshot(),
        pos: p.toArray(),
        horse: hp.toArray(),
        yaw: horse.root.rotation.y,
        ride: g.ride,
        footPhase,
        hoof,
        vy,
        vx,
        vz,
        horseSpeed,
        whistle,
        walkHome,
        approach: walkHome ? recall.approach() : 0,
        tired,
        lastAttack,
        transfer: m
          ? {
              ...pick(m, seatFields),
              up: m.up,
              sound: !!m.sound,
              path: m.path.map((v) => v.toArray()),
            }
          : null,
        attack: g.attack?.kind === 'sweep'
          ? { ...g.attack, victims: g.attack.victims.slice() }
          : g.attack ? { ...g.attack } : null,
        use: using ? { index: level.things.indexOf(using.it), at: using.at, done: using.done } : null,
        props: level.things.map((it) => [it.until || 0, it.active !== false]),
      };
    }
    function validateSave(s,enemyCount=g.enemies.length) {
      if (
        !s ||
        !finite(s, fields) ||
        (s.reviveUntil !== undefined && (!Number.isFinite(s.reviveUntil) || s.reviveUntil < 0 || s.reviveUntil > s.time + 2)) ||
        !gear.valid(s.gear) ||
        !g.siege.valid(s.gates) ||
        !finite(s, [
          'yaw',
          'footPhase',
          'hoof',
          'vy',
          'vx',
          'vz',
          'horseSpeed',
          'whistle',
          'walkHome',
          'lastAttack',
        ]) ||
        s.time < 0 ||
        s.health < 0 ||
        (s.maxHP !== undefined && s.maxHP !== playerMaxHP) ||
        s.health > (s.maxHP ?? 100) ||
        s.energy < 0 ||
        s.energy > 100 ||
        !Number.isSafeInteger(s.kills) ||
        !Number.isSafeInteger(s.playerKills) ||
        s.playerKills < 0 ||
        s.playerKills > s.kills ||
        !point(s.pos) ||
        !point(s.horse) ||
        typeof s.ride !== 'boolean' ||
        typeof s.tired !== 'boolean' ||
        !Array.isArray(s.props) ||
        s.props.length !== level.things.length ||
        !s.props.every(
          (pair) =>
            Array.isArray(pair) &&
            pair.length === 2 &&
            Number.isFinite(pair[0]) &&
            typeof pair[1] === 'boolean',
        )
      )
        return false;
      const m = s.transfer,
        a = s.attack,
        it = s.use;
      if (
        m !== null &&
        (!m ||
          !finite(m, seatFields) ||
          typeof m.up !== 'boolean' ||
          m.up === s.ride ||
          ![1, -1].includes(m.side) ||
          m.duration <= 0 ||
          m.walk <= 0 ||
          !Array.isArray(m.path) ||
          m.path.length < 2 ||
          m.path.length > 4 ||
          !m.path.every(point))
      )
        return false;
      if (a !== null && (!a || !finite(a, ['at', 'a']) || typeof a.done !== 'boolean')) return false;
      if (a?.kind === 'sweep' && (
        !finite(a, ['power']) || a.power < 0 || a.power > 1 ||
        typeof a.sharpened !== 'boolean' || typeof a.dummy !== 'boolean' ||
        !Array.isArray(a.victims) || a.victims.length > enemyCount ||
        !a.victims.every((id) => Number.isInteger(id) && id >= 0 && id < enemyCount)
      )) return false;
      if (
        it !== null &&
        (!it ||
          !Number.isInteger(it.index) ||
          !level.things[it.index] ||
          !Number.isFinite(it.at) ||
          typeof it.done !== 'boolean')
      )
        return false;
      return true;
    }
    function restore(s,enemyCount) {
      if (!validateSave(s,enemyCount)) throw Error('主角或场景记录不完整');
      gear.restore(s.gear);
      g.siege.restore(s.gates);
      cancelSweep();
      Object.assign(g, pick(s, fields), {
        health: s.maxHP === undefined ? Math.round(s.health * playerMaxHP / 100) : s.health,
        reviveUntil: s.reviveUntil ?? 0,
        ride: s.ride,
        target: null,
        guard: false,
        charging: false,
        hit: -1,
        shake: 0,
        flash: '',
        transfer: null,
        attack: s.attack?.kind === 'sweep'
          ? { ...pick(s.attack, ['kind', 'at', 'a', 'done', 'power', 'sharpened', 'dummy']),gate:!!s.attack.gate,
              victims: s.attack.victims.slice() }
          : s.attack ? pick(s.attack, ['at', 'a', 'done']) : null,
      });
      p.fromArray(s.pos);
      hp.fromArray(s.horse);
      horse.root.rotation.y = s.yaw;
      g.velocity.set(0, 0, 0);
      ({ footPhase, hoof, vy, vx, vz, horseSpeed, whistle, walkHome, tired, lastAttack } = s);
      // Pre-4.8 saves stored a teleport deadline here. Resume from the saved position.
      walkHome = Number(!!walkHome && !s.ride && !s.transfer && !s.dead);
      if (walkHome) recall.start(horseSpeed, s.approach === 1 || s.approach === -1 ? s.approach : 0);
      sideSpeed = strideSide = 0;
      strideForward = horseSpeed;
      waitFor = chargeTimer = stepDust = 0;
      horseLast = -1;
      since = g.time;
      mode = 'idle';
      using = s.use ? { it: level.things[s.use.index], at: s.use.at, done: s.use.done } : null;
      if (s.transfer) {
        const m = s.transfer,
          path = m.path.map((v) => V().fromArray(v)),
          lengths = path.slice(1).map((v, i) => dist(v, path[i]));
        g.transfer = {
          ...pick(m, seatFields),
          up: m.up,
          sound: !!m.sound,
          path,
          lengths,
          length: lengths.reduce((a, b) => a + b, 0),
        };
      }
      for (let i = 0; i < level.things.length; i++) {
        const it = level.things[i];
        it.until = s.props[i][0];
        if (it.kind === 'fire') it.active = s.props[i][1];
      }
    }
    return { snapshot, validateSave, restore };
  }
  return g;
}
