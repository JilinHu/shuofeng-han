import { createTowers } from './towers.js';
import { V, pi, tau, sin, cos, atan2, min, max, abs, hypot, clamp } from './land.js';
import { camps, capital, kindName, siteName } from './world.js';
import { findPost, watchPosts, watchRoute } from './stations.js';
import { createColumn } from './follow.js';
import { detour } from './detour.js';
import { bounds } from './terrain.js';
import {capitalLimit, townLimit, rationPeriod, periods as trainingTimes} from './muster.js';
export {trainingTimes};
export const enemyCapacity=30*camps.length;
// Keep the original save IDs for regulars and loans. Extra graduates use enlist().
export const limit = 40;
export const borrowLimit = 8;
const localLimit = townLimit*camps.length + capitalLimit;
// Reserve independent places for the imperial escort and each town's watch.
// Leave space for a mobile army alongside full garrisons.
const auxLimit = 2 * localLimit + 60 + watchPosts.length * camps.length;
export const allyCapacity = limit + borrowLimit + auxLimit;
const footPace = 4.7;
const hp = { shield: 148, spear: 110, bow: 90, horse: 165, boss: 440 };
export function arcOfHit(yaw, angle) {
  const dot = cos(angle + pi - yaw);
  return dot > 0.42 ? 'front' : dot < -0.5 ? 'rear' : 'side';
}
export function scaledDamage(raw, arc, personal = false) {
  return Math.max(
    1,
    Math.round(raw * (personal ? 0.56 : 0.49) * { front: 0.58, side: 1.03, rear: 1.35 }[arc]),
  );
}
const sq = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const bearing = (a, b) => atan2(b.x - a.x, b.z - a.z);
const face = (x, y, k) => x + atan2(sin(y - x), cos(y - x)) * (1 - Math.exp(-k));
const point = (a) => a.pos || a.p;
function emptyBow() {
  return { positions: [], reset() {}, update() {}, volley() {} };
}
// A dead line soldier is never revived, even if an old save has a due timer.
const canReturn = a => a.enemy && (a.watch || a.patrol || a.kind==='boss');
const general = a => a.kind === 'boss' || a.officer || a.courtGeneral ||
  (a.campaign && a.commander && !a.commander.endsWith('部'));
const rationFactor = a => a.rationUntil ? 1.1 : 1;
// Only the named commander gets this bonus, never a loan or a proxy column.
const hanGeneral = a => a.kind!=='boss' && general(a);
const renown = a => !hanGeneral(a) ? 1 :
  a.commander==='卫青' || a.commander==='霍去病' ? 2 : 1.2;
const generalPower = a => (general(a) ? 1.4 : 1) * renown(a) * rationFactor(a);
function unitHP(a, fed = false, legacy = false) {
  const base = hp[a.kind] + (a.kind === 'boss' ? a.camp * 60 : 0) +
    (fed ? 35 : 0) + (a.elite ? 95 : (legacy ? a.officer : hanGeneral(a)) ? 85 : 0);
  const total = legacy !== true && general(a) ? Math.round(base * 1.5) : base;
  return Math.round(total * (legacy ? 1 : renown(a)) * rationFactor(a));
}
function rescaleHealth(a, total) {
  if (a.maxHP === total) return;
  a.health = a.health ? Math.max(1, Math.round(a.health * total / a.maxHP)) : 0;
  a.maxHP = total;
}
function unit(i, kind, home, camp = -1) {
  const total = unitHP({kind, camp});
  return {
    i,
    kind,
    home,
    camp,
    pos: home.clone(),
    slot: home.clone(),
    enemy: camp >= 0,
    mode: 'idle',
    phase: i * 0.45,
    since: 0,
    speed: 0,
    yaw: camp >= 0 ? 0 : pi,
    health: total,
    maxHP: total,
    cool: 0,
    stun: 0,
    respawn: 0,
    alert: false,
    vel: V(),
    velocity: V(),
    nextThink: 0,
    struck: -1,
    active: false,
    following: false,
    guardAt: 0,
    guards: 0,
    target: null,
    lock: null,
    done: false,
    retreat: 0,
    obstruction: 0,
    avoid: 0,
  };
}
// Keep the parade ground behind the initial shoulder camera.
function barracks(i, kind) {
  if (i < 9) return V(((i % 3) - 1) * 1.75, 0, -19.5 + Math.floor(i / 3) * 1.86);
  if (i === 9) return V(-2.17, 0, 8.5);
  if (i === 10) return V(-3.65, 0, 9.15);
  if (i === 11) return V(3.83, 0, 9.12);
  if (i === 12) return V(4.18, 0, 13.55);
  const j = i - 13;
  return V(((j % 7) - 3) * 1.4, 0, 17.65 + Math.floor(j / 7) * 1.55);
}
export function createArmy(g, bows, { audio, say, burst, collide, wound, blockedPath }) {
  const column = createColumn(g,collide);
  const mounted = (a) => a.officer || a.kind === 'horse' || a.kind === 'boss' || a === g.realm?.imperialLead;
  bows ??= emptyBow();
  const allies = [],
    enemies = g.enemies,
    arrows = [],
    training = Object.keys(trainingTimes).map((kind) => ({
      kind,
      period: trainingTimes[kind],

    }));
  const army = {
    allies,
    bows,
    arrows,
    towers: createTowers(g, arrows, audio, blockedPath),
    training,
    limit,
    order: 'hold',
    volleyAt: 0,
    chargeAt: 0,
    charging,
    generalPower,
    get rationSeconds() {
      const end = allies.find(a=>a.health && a.rationUntil>g.time)?.rationUntil;
      return end ? Math.ceil(end-g.time) : 0;
    },
    feed(soldiers) {
      for (const a of soldiers) {
        a.rationUntil = g.time + rationPeriod;
        rescaleHealth(a,unitHP(a,provisions));
      }
    },
    detachGeneral(a, name) {
      a.commander = name + '部';
      rescaleHealth(a, unitHP(a, provisions));
    },
    hits: 0,
    danger: false,
    followers: 0,
    get marchLimit() {
      return allies.some(a=>a.health && a.following && !mounted(a)) ? footPace : Infinity;
    },
    alive: 0,
    regularAlive: 0,
    borrowedAlive: 0,
    selected: null,
    nearCamp: null,
    chief: null,
    orderTroops,
    select,
    toggle,
    step,
    damage,
    weapon,
    regroup,
    setPolicy,
    borrow,
    returnBorrowed,
    enlist,
    graduate,
    enemyRecruit, frontier, equipLocal,
    station,
    officerPath,
    retire,
    recount,
    reset,
    snapshot,
    validateSave,
    restore,
    combat: false,
    underBowFire: id => bowThreats.has(id),
    blocks: 0,
    shotCount: 0,
    raised: 0,
    localTarget: null,
  };
  let raidAt = 0,
    raidForm = 0,
    raidUntil = 0,
    raiders = [];
  let wing = pi,
    arrowSound = 0,
    volleyReport = 0,
    focus = null,
    commandUntil = 0,
    nextSearch = 0;
  const near = (p, d = 35) => sq(p, g.p) < d * d || (g.tactical && sq(p, g.p) < 65 * 65);
  function change(a, m) {
    if (a.mode !== m) {
      a.mode = m;
      a.since = g.time;
    }
  }
  // Keep one dense array for orders, rendering and the map. Borrowed soldiers
  // occupy its tail; even a fallen one retains his loan slot until expiry.
  let onLoan = 0,
    provisions = false;
  // Fixed slots remain at the head of the list. Local troops and imperial guards
  // sit between the capital's 40 drill slots and the temporary detachments.
  let auxiliaries = 0,
    serial = 48;
  function station(a, site, keep = false) {
    const preferred = keep ? a.home : site === capital && !a.aux && !a.enemy ? barracks(a.i, a.kind) : null;
    a.home.copy(findPost(site, a.kind, a.enemy ? enemies : allies, collide, a, preferred));
    a.wake = a.nextThink = 0;
  }
  // Start at the general's actual position, even when retasking mid-march.
  // Plan only on command. A reverse search can find a narrow gate from inside.
  function officerPath(a, town, goal) {
    const radius = mounted(a) ? 0.58 : 0.35;
    let end;
    if (town) end = findPost(town.site, a.kind, allies, collide, a);
    else {
      // On the scaled map a single pixel can cover a fence or a stall.
      // Snap to the nearest clear patch, keeping other officers' posts free.
      for (let ring = 0; ring <= 8 && !end; ring++) {
        const n = ring ? ring * 6 : 1;
        for (let i = 0; i < n; i++) {
          const theta = (i * tau) / n;
          const q = V(goal.x + 0.65 * ring * sin(theta), 0, goal.z + 0.65 * ring * cos(theta));
          if (abs(q.x) > bounds.x - 1 || q.z < bounds.north + 1 || q.z > bounds.south - 1 ||
              collide(q, radius + 0.12, true)) continue;
          if (allies.some((b) => b !== a && b.health && !b.watch &&
              sq(q, b.fieldPost || (b.officer && b.march ? b.march.points.at(-1) : b.home)) <
                (0.36 + radius + (mounted(b) ? 0.86 : 0.56)) ** 2)) continue;
          end = q;
          break;
        }
      }
    }
    if (!end) return [];
    let route = detour(a.pos, end, radius, collide, true).reverse();
    if (!route.length) {
      route = detour(end, a.pos, radius, collide, true);
      if (route.length) route = [...route.slice(1), end];
    }
    return route.map(({ x, z }) => ({ x, z }));
  }
  function enlist(kind, home, options = {}) {
    if(!options.campaign&&!options.elite&&!options.watch&&g.realm){
      const t=g.realm.towns[options.base??'capital'];
      if(!t?.owned||(!options.following && !g.realm.strength(t).room))return null;
    }
    if (
      auxiliaries >= auxLimit ||
      !Object.hasOwn(trainingTimes, kind)
    )
      return null;
    const a = unit(serial++, kind, home.clone());
    Object.assign(a, { aux: true, base: 'capital', drillAt: g.time + 3 }, options);
    if (!a.campaign && !a.watch && !a.elite) a.origin ??= a.base;
    if (options.base !== undefined && !a.watch && !a.elite) {
      station(a, a.base === 'capital' ? capital : camps[a.base]);
      a.pos.copy(a.home);
      a.slot.copy(a.home);
    }
    supply(a);
    a.health = a.maxHP;
    allies.splice(allies.length - onLoan, 0, a);
    auxiliaries++;
    recount();
    return a;
  }
  function retire(a) {
    const i = allies.indexOf(a);
    if (i < 0 || !a.aux) return;
    a.health = 0;
    a.following = false;
    a.march = null;
    allies.splice(i, 1);
    auxiliaries--;
    if (army.selected === a) army.selected = null;
    if (g.target?.unit === a) g.target = null;
    for (const e of enemies) {
      if (e.target === a) {
        e.target = null;
        e.nextThink = 0;
      }
      if (e.lock === a) {
        e.lock = null;
        change(e, 'idle');
      }
    }
    recount();
  }
  // Compare distance along each file's road, even around bends and during the return trip.
  const tails = new WeakMap();
  function roadLeft(a) {
    const {points,index} = a.march;
    let tail = tails.get(points);
    if (!tail) {
      tail = new Array(points.length).fill(0);
      for (let i=points.length-2; i>=0; i--)
        tail[i] = tail[i+1] + Math.sqrt(sq(points[i],points[i+1]));
      tails.set(points,tail);
    }
    return tail[index] + Math.sqrt(sq(a.pos,points[index]));
  }
  let rearFoot = -1;
  function march(a, dt) {
    const trip = a.march,
      points = trip.points;
    if (a.officer) {
      while (trip.index < points.length - 1 && sq(a.pos, points[trip.index]) < 0.2 ** 2) trip.index++;
      const goal = points[trip.index];
      const occupied = !g.dead && sq(goal, g.p) < (g.ride ? 1.9 : 1.25) ** 2;
      if (trip.index === points.length - 1 && sq(a.pos, goal) < (occupied ? (g.ride ? 2.3 : 1.6) : 0.15) ** 2) {
        idle(a);
        g.realm.arrive(a);
      } else toPost(a, goal, mounted(a) ? 8 : 4.7, dt, true);
      return;
    }
    // A sampled road or its offset file can pass through a building, including in old saves.
    // Drop only obstructed intermediate markers. The last marker remains the actual order.
    while (trip.index < points.length - 1) {
      const p = points[trip.index], d = sq(a.pos,p);
      if (d >= 2.8 ** 2 && (d > 15 ** 2 || !collide({x:p.x,y:0,z:p.z},mounted(a) ? .58 : .35,true))) break;
      trip.index++;
    }
    const aim = points[trip.index];
    const escort = a.elite && rearFoot>=0;
    const pace = !escort && mounted(a) ? 6.15 : footPace;
    // Allow room for the three ranks, but hold riders if the infantry falls behind.
    if (escort && mounted(a) && rearFoot-roadLeft(a)>10) return idle(a);
    if(a.enemy&&a.campaign&&trip.index===points.length-1&&sq(a.pos,aim)<7**2){idle(a);return;}
    if (trip.mission === '回銮') {
      // Keep the whole escort under orders until it assembles inside Chang'an.
      if (trip.index === points.length - 1 && sq(a.pos, aim) < 0.45 ** 2) idle(a);
      else toPost(a, aim, pace, dt);
      return;
    }
    if (trip.index === points.length - 1 && sq(a.pos, aim) < 7 ** 2) {
      g.realm.arrive(a);
      return;
    }
    // Keep the local detour across frames when a rank catches on a gatepost.
    toPost(a, aim, pace, dt, true);
  }
  const regularSlots = () => allies.length - onLoan - auxiliaries;
  function supply(a) {
    const total = unitHP(a, provisions);
    if (a.health > 0) a.health = min(total, a.health + max(0, total - a.maxHP));
    a.maxHP = total;
  }
  function setPolicy({ drill = false, remount = false, provisions: fed = false } = {}) {
    for (const slot of training) {
      const base=trainingTimes[slot.kind]*(slot.kind==='horse'&&remount?.75:1);
      slot.period=base*(drill?.65:1);
    }
    if (provisions !== fed) {
      provisions = fed;
      for (const a of allies) supply(a);
    }
  }
  function add(kind, slot = regularSlots()) {
    const a = unit(slot, kind, barracks(slot, kind));
    a.origin='capital';
    supply(a);
    if (slot < 9 && kind === 'horse') a.home.z -= 0.48;
    a.pos.copy(a.home);
    a.drillAt = g.time + 1.15 + (slot % 4) * 0.5;
    if (slot < regularSlots()) allies[slot] = a;
    else allies.splice(slot, 0, a);
    return a;
  }
  function borrow(kinds, commander) {
    let count = 0;
    const inFort = abs(g.p.x) < 20.36 && g.p.z > -12 && g.p.z < 24;
    for (const kind of kinds) {
      if (onLoan >= borrowLimit) break;
      if (!Object.hasOwn(trainingTimes, kind)) continue;
      const flank = onLoan % 2 ? 1 : -1,
        row = Math.floor(onLoan / 2);
      // Leave the middle gap clear for the supply stacks beside the yard.
      const a = unit(limit + onLoan, kind, V(flank * 5.98, 0, [14.24, 16.61, 20.1, 22.32][row]));
      supply(a);
      a.borrowed = true;
      a.commander = commander;
      a.following = true;
      a.drillAt = g.time + 2;
      if (!inFort) {
        const side = 3.1 * flank,
          trail = 3.4 + row * 2.32;
        a.pos.set(
          g.p.x + cos(wing) * side - sin(wing) * trail,
          0,
          g.p.z - sin(wing) * side - cos(wing) * trail,
        );
        collide(a.pos, mounted(a) ? 0.58 : 0.35);
      }
      allies.push(a);
      onLoan++;
      count++;
    }
    if (count) {
      if (army.order === 'hold') army.order = 'follow';
      recount();
    }
    return count;
  }
  function returnBorrowed() {
    if (!onLoan) return 0;
    let survivors = 0;
    for (const a of allies.splice(allies.length - onLoan)) {
      if (a.health) survivors++;
      a.health = 0;
      a.following = false;
      a.target = a.lock = null;
    }
    onLoan = 0;
    if (army.selected?.borrowed) army.selected = null;
    if (g.target?.unit?.borrowed) g.target = null;
    for (const e of enemies) {
      if (e.target?.borrowed) {
        e.target = null;
        e.nextThink = 0;
      }
      if (e.lock?.borrowed) {
        e.lock = null;
        change(e, 'idle');
      }
    }
    for (let i = arrows.length - 1; i >= 0; i--) {
      if (arrows[i].target.borrowed || arrows[i].shooter.borrowed) arrows.splice(i, 1);
    }
    recount();
    return survivors;
  }
  function reset() {
    bowThreats.clear();
    nextSearch = -1;
    column.reset();
    allies.length = 0;
    enemies.length = 0;
    arrows.length = 0;
    army.towers.reset();
    onLoan = 0;
    auxiliaries = 0;
    serial = 48;
    setPolicy();
    for (const kind of [
      'shield',
      'shield',
      'shield',
      'spear',
      'spear',
      'spear',
      'bow',
      'spear',
      'bow',
      'spear',
      'shield',
      'bow',
      'horse',
      'shield',
      'spear',
      'bow',
      'spear',
      'shield',
      'spear',
      'bow',
      'spear',
    ])
      add(kind);
    for (const c of camps.slice(0,6)) {
      c.troops.forEach((kind, j) => {
        const x = kind === 'boss' ? 0 : ((j % 4) - 1.5) * 3.05;
        const z = kind === 'boss' ? -5.6 : 6 - Math.floor(j / 4) * 3.57;
        const e = unit(enemies.length, kind, V(c.x + x, 0, c.z + z), c.id);
        e.name = kind === 'boss' ? c.boss : kindName[kind];
        enemies.push(e);
      });
    }
    for (const [x, z, range, camp] of [
      [0, -46, 11, 0],
      [-68, -105, 20, 1],
      [68, -118, 20, 2],
      [-181, -207, 24, 5],
      [96, -302, 34, 4],
    ]) {
      for (const [i, kind] of ['spear', 'shield', 'horse', 'bow'].entries()) {
        const e = unit(
          enemies.length,
          kind,
          V(x + ((i % 2) - 0.5) * 2.45, 0, z - Math.floor(i / 2) * 2.8),
          camp,
        );
        e.patrol = { x: e.home.x, z: e.home.z, range };
        e.name = '游哨·' + kindName[kind];
        enemies.push(e);
      }
    }

    Object.assign(army, {
      order: 'hold',
      followers: 0,
      alive: allies.length,
      regularAlive: allies.length,
      borrowedAlive: 0,
      raised: 0,
      selected: null,
      nearCamp: null,
      chief: null,
      volleyAt: 0,
      chargeAt: 0,
      danger: false,
    });
    raidAt = g.time + 75;
    raidForm = raidUntil = 0;
    raiders = [];
    army.raid = false;
    focus = null;
    wing = pi;
    volleyReport = arrowSound = 0;
    bows.reset();
    if(g.realm){
      frontier();
      g.realm.establishPosts();
    }
  }
  // Append after the original patrols so older saves keep every enemy index.
  function frontier(first=6){
    for(const c of camps.slice(first))for(const kind of c.troops){
      const e=unit(enemies.length,kind,V(),c.id);
      e.name=kind==='boss'?c.boss:kindName[kind];
      station(e,c);e.pos.copy(e.home);e.slot.copy(e.home);enemies.push(e);
    }
  }
  function select(a) {
    army.selected = a?.health && !a.enemy ? a : null;
  }
  function toggle(a) {
    if (!a?.health || a.enemy) return;
    if(a.courtGeneral)return say('朝廷武将 · 请向军吏延请');
    if(a.campaign)return say("奉诏出征，听命于本部主将");
    if (a.watch) {
      say(watchPosts[a.watch - 1].name + '巡哨 · 奉命守城，不能离岗');
      return;
    }
    if (a.elite) {
      say('御林军奉诏独立行动');
      return;
    }
    const fee = a.following ? 0 : g.realm.followFee(a);
    if (!a.following) {
      const error=g.realm.mobilize([a]);
      if (error) return say(error);
    }
    if (a.march) g.realm?.cancel(a);
    a.fieldPost = null;
    if (a.following) standDown(a);
    else {
      delete a.reserve;
      a.following = true;
    }
    a.target = null;
    army.selected = null;
    if (a.following) {
      focus = null;
      army.order = 'follow';
      a.nextThink = 0;
    }
    audio.play('pickup');
    say(kindName[a.kind] + (a.following ? ' · 已随军' + (fee?' −'+fee+' 钱':'') : ' · 返回'+g.realm.label(g.realm.towns[a.base ?? 'capital'])), 1.5);
    recount();
  }
  function recount() {
    // Keep the save order and unit indices stable. Officers lead in separate rows.
    let officers = 0;
    for (const a of allies) if (a.health && a.following && a.officer) officers++;
    army.leadingOfficers = officers;
    let front = 0, file = Math.ceil(officers / 5) * 5;
    let k = 0,
      living = 0,
      core = 0,
      lent = 0;
    for (const a of allies)
      if (a.health && !a.watch && !a.campaign && !a.courtGeneral) {
        living++;
        if (a.borrowed) lent++;
        else if (!a.aux) core++;
        if (a.following) {
          a.rank = a.officer ? front++ : file++;
          k++;
        }
      }
    army.followers = k;
    army.alive = living;
    army.borrowedAlive = lent;
    army.regularAlive = core;
    if (!k) army.order = 'hold';
  }
  function standDown(a) {
    if (!a.following) return;
    if (!a.borrowed && g.realm) {
      delete a.reserve;
      g.realm.returnHome(a);
    }
    a.following = false;
  }
  function regroup() {
    column.reset();
    for (const a of allies) {
      if (!a.health || a.march || a.campaign || a.fieldPost || a.watch || a.elite) continue;
      standDown(a);
      a.target = a.lock = null;
      a.stun = a.cool = a.retreat = 0;
      a.pos.copy(a.home);
      a.vel.set(0, 0, 0);
      a.velocity.set(0, 0, 0);
      a.avoid = 0;
      a.nextThink = 0;
      a.yaw = pi;
      change(a, 'idle');
      a.speed = 0;
    }
    army.order = 'hold';
    army.selected = null;
    focus = null;
    recount();
  }
  function volley() {
    if (g.time < army.volleyAt) {
      say('搭箭中 · ' + Math.ceil(army.volleyAt - g.time) + ' 秒', 1);
      return;
    }
    const gate = enemies.filter((e) => e.health && e.pos.z < -16 && e.pos.z >= -85 && abs(e.pos.x) < 25);
    let n = 0;
    for (const s of allies) {
      if (
        !s.health || s.dueling || s.campaign || s.watch || s.courtGeneral ||
        s.kind !== 'bow' ||
        s.stun > g.time ||
        s.march?.mission === '回銮'
      )
        continue;
      const target = closest(s, enemies, 42);
      if (!target) continue;
      action(s, target, true);
      n++;
    }
    if (!(gate.length && bows.positions.length) && !n) {
      say('射程内没有敌军', 1.4);
      return;
    }
    army.hits = 0;
    army.volleyAt = g.time + 30;
    arrowSound = g.time + 0.46;
    volleyReport = g.time + 2.9;
    audio.play('draw');
    say('三箭齐射 · ' + (n + (gate.length ? bows.positions.length : 0)) + ' 人');
    if (gate.length)
      bows.volley(g, gate, (e, pos, origin) => {
        if (e.health) {
          damage(e, 29, bearing(origin || V(0, 0, -12), e.pos), 2.5, false, 'arrow');
          army.hits++;
        }
      });
  }
  function charging(a) {
    return army.order === 'charge' && a.following && a.kind === 'horse' && a.lanceReady && g.time < commandUntil;
  }
  function orderTroops(n) {
    if (g.dead || g.parley?.active) return;
    if (n === 4) {
      // Use the player's location, never the map selection or nearest distant town.
      const town = g.realm?.home();
      if (!town) {
        say('请进入我方城池，再召集本城驻军');
        return;
      }
      const before = army.followers, cash=g.realm.coins;
      const error = g.realm.issue(town);
      if (error) {
        say(g.realm.label(town) + ' · ' + error);
        return;
      }
      focus = null;
      army.selected = null;
      audio.play('pickup');
      say(g.realm.label(town) + ' · 新增随行 ' + (army.followers - before) + ' 人 · 随行费 '+(cash-g.realm.coins)+' 钱');
      return;
    }
    if (n === 2) {
      volley();
      return;
    }
    if (n === 3) {
      for (const a of allies) {
        standDown(a);
        a.target = null;
      }
      focus = null;
      army.order = 'hold';
      audio.play('recall');
      say('各部回防驻地');
      g.history?.signal?.('recall');
    } else if (n === 1) {
      if (g.time < army.chargeAt) {
        say('骑兵整队 · ' + Math.ceil(army.chargeAt - g.time) + ' 秒', 1);
        return;
      }
      const riders = allies.filter(a => a.health && a.following && a.kind === 'horse' && !a.dueling && !a.campaign);
      if (!riders.length) {
        say('暂无随行骑兵');
        return;
      }
      for (const a of riders) {
        a.lanceReady = true;
        a.retreat = a.cool = a.nextThink = 0;
      }
      army.chargeAt = g.time + 15;
      army.order = 'charge';
      focus = closest(g, enemies, 75);
      if (!focus && g.waypoint) focus = closest({ pos: g.waypoint }, enemies, 28);
      commandUntil = g.time + 8;
      if (!focus) focus = { pos: V(g.p.x + sin(g.angle) * 27, 0, g.p.z - cos(g.angle) * 27) };
      audio.play('charge');
      say('骑枪冲锋 · ' + riders.length + ' 骑');
    }
    army.selected = null;
    recount();
  }
  // A living garrison can detach a raiding party. No waves or forced return.
  function raid() {
    const t = g.time;
    if (raiders.length) {
      if (t > raidUntil || !raiders.some((a) => a.health)) {
        for (const a of raiders) {
          a.raid = null;
          a.target = null;
        }
        raiders = [];
        army.raid = false;
        raidAt = t + 145;
      } else {
        const line = min(-5, -53 + max(0, t - raidForm) * 2.45);
        for (const a of raiders) if (a.health && a.raid) a.raid.z = line - Math.floor(a.raidIndex / 3) * 2.1;
      }
      return;
    }
    if (g.parley?.active || t < raidAt || g.realm?.towns[0].owned || g.siege?.gates[0]?.mode==='sealed') return;
    raidAt = t + 10;
    if (!enemies.some((a) => a.camp === 0 && a.kind === 'boss' && a.health)) return;
    const group = enemies.filter(
      (a) =>
        a.camp === 0 &&
        !a.march &&
        a.health &&
        a.kind !== 'boss' &&
        !a.active &&
        !a.lock &&
        !a.watch &&
        sq(a.home, a.pos) < 9,
    );
    if (group.length < 9) return;
    group.sort((a, b) => Number(!!b.patrol) - Number(!!a.patrol));
    raiders = group.slice(0, 9);
    const formation = { shield: 0, spear: 1, horse: 2, bow: 3 };
    raiders.sort((a, b) => formation[a.kind] - formation[b.kind]);
    raiders.forEach((a, i) => {
      a.raidIndex = i;
      a.raid = V(((i % 3) - 1) * 1.78, 0, -53 - Math.floor(i / 3) * 2.1);
    });
    raidForm = t + 8;
    raidUntil = t + 81;
    army.raid = true;
    if (g.realm) g.realm.report('长安告急 · 上郡九人方阵正向北门进军', 4);
    else say('斥候来报 · 上郡敌骑正在集结', 3);
  }
  function graduate(kind) {
    if(g.realm&&!g.realm.strength(g.realm.towns.capital).room)return null;
    let i=allies.findIndex(a=>!a.borrowed&&!a.aux&&!a.health&&g.time-a.since>4.2);
    if(i<0)i=regularSlots();
    // A regular transferred away still exists in the original dense array.
    const a=i<limit?add(kind,i):enlist(kind,V(),{base:'capital'});
    if(!a)return null;
    if(i<13)a.pos.set(((i%5)-2)*1.54,0,15.4);
    if(near(a.pos)){burst(a.pos,7,'dust');audio.play('pickup');}
    recount();
    return a;
  }
  function enemyRecruit(t,kind,watch=0){
    if(t.owned||(!watch&&!g.realm.strength(t).room)||!Object.hasOwn(trainingTimes,kind))return null;
    // Recycle only the array slot, never the old soldier, orders or combat state.
    const free = u => !u.health && !canReturn(u) && g.time-u.since>5 &&
      !raiders.includes(u) && !arrows.some(q=>q.shooter===u || q.target===u);
    let slot = enemies.findIndex(u=>u.camp===t.id && free(u));
    if(slot<0 && enemies.length>=enemyCapacity)slot=enemies.findIndex(free);
    if(slot<0)slot=enemies.length;
    if(slot>=enemyCapacity)return null;
    const e=unit(slot,kind,V(),t.id);
    if(slot<enemies.length)e.retrained=true;
    e.name=kindName[kind];
    if(watch){e.watch=watch;e.beat=watch===1?1:6;e.wake=0;}
    station(e,t.site);
    e.pos.copy(e.home);
    e.slot.copy(e.home);
    enemies[slot]=e;
    return e;
  }
  // Only alert the post under attack. Do not redirect passing columns or the player's escort.
  const bowThreats = new Map();
  function scanArchers() {
    bowThreats.clear();
    for (const e of enemies) {
      if (!e.health || e.kind!=='bow' || e.dueling || e.campaign) continue;
      const victim = e.lock || e.target;
      let id = e.march?.to;
      if (id == null && victim === g) id = g.realm.home()?.id;
      else if (id == null && victim && !victim.following && !victim.march && !victim.fieldPost)
        id = victim.base ?? 'capital';
      const t = g.realm?.towns[id];
      if (!t?.owned || sq(e.pos,t.site)>48**2) continue;
      if (!bowThreats.has(id)) bowThreats.set(id,[]);
      bowThreats.get(id).push(e);
    }
  }
  function localThreats(a) {
    if (!bowThreats.size || a.enemy || a.following || a.march || a.campaign || a.fieldPost ||
        a.reserve || a.elite || a.courtGeneral || a.borrowed) return null;
    const id=a.base ?? 'capital';
    const town=g.realm.towns[id];
    if(!town?.owned || sq(a.pos,town.site)>55**2)return null;
    return bowThreats.get(id);
  }
  function closest(a, list, range) {
    let target = null,
      best = range * range,
      p = point(a);
    for (const e of list) {
      if (!e.health || e.dueling) continue;
      const d = sq(p, e.pos);
      if (d < best) {
        best = d;
        target = e;
      }
    }
    return target;
  }
  // Only enemy garrisons can be fitted to a new training yard.
  function equipLocal(a,kind){
    if(!a.enemy||a.kind===kind||a.kind==='boss'||a.watch||a.campaign||a.patrol)return;
    const fraction=a.health/a.maxHP;
    a.kind=kind;
    a.name=kindName[kind];a.maxHP=hp[kind];a.retrained=true;
    a.health=fraction>0?Math.max(1,Math.round(a.maxHP*fraction)):0;
  }
  function damage(a, raw, angle, force = 0, charge = false, source = 'player', duel = false) {
    if (g.parley?.held(a) || !a.health || (a.dueling && !duel)) return;
    const t = g.time,
      personal = source === 'player',
      armor = a.kind === 'shield';
    const arc = arcOfHit(a.yaw, angle),
      front = arc === 'front';
    if (!duel) {
      // Unit matchups precede facing and active blocks, on both sides.
      if (armor && (source === 'field' || source === 'arrow')) raw *= 0.5;
      if (a.kind === 'horse' && source === 'spear') raw *= 1.5;
      raw = scaledDamage(raw * (a.elite ? 0.76 : hanGeneral(a) ? 0.86 : 1), arc, personal);
    }
    a.lastArc = arc;
    const ready = t >= a.guardAt && t >= a.stun && a.mode !== 'thrust' && a.mode !== 'draw';
    const parry =
      armor ||
      (!charge &&
        source !== 'arrow' &&
        source !== 'field' &&
        (a.guards + a.i * 3) % 5 < (a.kind === 'boss' ? 3 : 1));
    a.guards++;
    const blocked = !duel && front && ready && parry && a.kind !== 'bow';
    if (blocked) {
      a.guardAt = t + (armor ? 1.02 : 1.7);
      a.cool = max(a.cool, t + 0.48);
      a.stun = t + 0.4;
      force *= 0.19;
      raw = Math.max(1, Math.round(raw * (armor ? (charge ? 0.22 : 0.08) : 0.46)));
      a.lock = null;
      a.alert = false;
      a.speed = 0;
      change(a, 'guard');
      army.blocks++;
      if (near(a.pos)) audio.play('block');
    }
    a.health = max(0, a.health - raw);
    a.vel.set(sin(angle) * force, 0, cos(angle) * force);
    if (personal && !duel) {
      a.struck = t + 0.53;
      g.hit = t;
      g.shake = charge ? 0.09 : 0.032;
      g.flash = (blocked ? '格挡' : arc === 'rear' ? '背击' : arc === 'side' ? '侧击' : '正面') + '  −' + raw;
    }
    if (near(a.pos)) burst(a.pos, charge ? 14 : 5, 'spark');
    if (!a.health) {
      a.raid = null;
      if(a.enemy)delete a.campaign;
      a.march = null;
      a.fieldPost = null;
      a.lock = null;
      a.alert = false;
      a.target = null;
      a.speed = 0;
      a.following = false;
      delete a.returningPay;
      a.since = t;
      change(a, 'dead');
      if (a.enemy) {
        g.kills++;
        g.history?.signal?.('fight',a.pos);
        g.realm?.reward(a, personal);
        if (personal) g.playerKills = (g.playerKills || 0) + 1;
        a.respawn = canReturn(a) ? t + (a.kind==='boss' ? 160 : a.watch ? 60 : trainingTimes[a.kind]) : 0;
        if (personal && !duel)
          g.flash = (charge ? '冲锋破敌' : '破敌') + (g.realm ? '　+' + g.realm.gain + ' 钱' : '');
        if (a.kind === 'boss') {
          say(siteName(camps[a.camp], g.history?.bc) + ' · 击败守将' + a.name, 3);
          audio.play('cheer');
        }
      } else {
        if(a.officer||a.courtGeneral||a.campaign&&a.commander)g.realm?.admit(a);
        if (army.selected === a) army.selected = null;
        recount();
      }
      if (near(a.pos)) audio.play('fall');
    } else if (!blocked) {
      if ((personal || !a.lock) && a.kind !== 'boss') {
        a.stun = t + (personal ? 0.19 : 0.12);
        a.cool = max(a.cool, t + 0.28);
        a.lock = null;
        a.alert = false;
        change(a, 'hit');
      }
      if (near(a.pos)) audio.play('stab');
    }
    return raw;
  }
  function action(a, e, command = false) {
    a.lock = e;
    a.done = false;
    a.speed = 0;
    a.alert = e === g;
    a.commanded = command;
    const bow = a.kind === 'bow';
    a.cool = g.time + (bow ? 3.45 : mounted(a) ? 2.06 : 1.62) + (a.i % 4) * 0.083;
    a.since = g.time;
    change(a, bow ? 'draw' : 'thrust');
  }
  function shoot(a, e) {
    if (sq(a.pos, point(e)) > (a.commanded ? 44 : 32) ** 2) return;
    const start = a.pos.clone();
    start.y = mounted(a) ? 2.36 : 1.56;
    const end = point(e).clone();
    const duration = clamp(start.distanceTo(end) / 31, 0.24, 1.42);
    if (e.velocity) end.addScaledVector(e.velocity, duration * 0.67);
    end.y = e === g ? (g.ride ? 1.85 : 1.12) : mounted(e) ? 1.65 : 1.16;
    const spread = a.commanded ? 1 : 0;
    const angle = bearing(start, end);
    for (let side = -spread; side <= spread; side++) {
      const aim = end.clone();
      aim.x += side * 0.43 * cos(angle);
      aim.z -= side * 0.43 * sin(angle);
      arrows.push({start, end: aim, at: g.time, duration, shooter: a, target: e,
        commanded: a.commanded, angle: bearing(start, aim)});
      army.shotCount++;
    }
    if (near(a.pos)) audio.play('swing');
  }
  function missiles() {
    for (let i = arrows.length - 1; i >= 0; i--) {
      let q = arrows[i];
      if (g.time < q.at + q.duration) continue;
      arrows.splice(i, 1);
      const victim = q.target;
      if (!victim.health || sq(point(victim), q.end) > 1.8) continue;
      if (q.tower !== undefined) {
        if (g.realm?.towns[q.tower]?.owned !== q.side || Boolean(victim.enemy) !== q.side ||
            blockedPath?.(q.start, q.end, q.lift)) continue;
        if (victim === g) wound(q.shooter, 14, true, q.angle);
        else damage(victim, 36, q.angle, 1.1, false, 'arrow');
        continue;
      }
      if (blockedPath?.(q.start, q.end)) continue;
      if (victim === g) wound(q.shooter, 12, true, q.angle);
      else damage(victim, 29 * weapon(q.shooter), q.angle, 1.2, false, 'field');
      if (q.commanded) army.hits++;
    }
  }
  function weapon(a) {
    if (a.enemy) return generalPower(a);
    return generalPower(a) * (a.elite ? 1.47 : hanGeneral(a) ? 1.34 : 1) * (1 + (g.realm?.tactics(a) || 0));
  }
  function attack(a, dt) {
    const t = g.time - a.since,
      e = a.lock;
    const bow = a.kind === 'bow',
      target = point(e);
    if (!a.done) {
      a.yaw = face(a.yaw, bearing(a.pos, target), dt * 15);
      if (t >= (bow ? 0.64 : 0.3)) {
        a.done = true;
        a.alert = false;
        if (e.health && bow) shoot(a, e);
        else if (
          e.health &&
          sq(a.pos, target) < (mounted(a) ? 3.6 : 2.92) ** 2 &&
          cos(a.yaw - bearing(a.pos, target)) > 0.4 &&
          !blockedPath?.(a.pos, target)
        ) {
          let raw = { boss: 44, horse: 37, shield: 26, spear: 33 }[a.kind] || 28;
          if (charging(a)) {
            raw *= 3;
            a.lanceReady = false;
          }
          if (e === g) wound(a, a.kind === 'boss' ? 28 * generalPower(a) : a.kind === 'horse' ? 22 : 17, false);
          else damage(e, raw * weapon(a), bearing(a.pos, target), mounted(a) ? 4 : 1.63, mounted(a), a.kind === 'spear' ? 'spear' : 'melee');
        }
      }
    }
    if (t > (bow ? 0.92 : 0.72)) {
      a.lock = null;
      change(a, 'idle');
      if (mounted(a)) {
        a.retreat = g.time + 0.66;
        a.escape = a.yaw + pi + (a.i % 2 ? 0.56 : -0.56);
      }
    }
  }
  function steer(a, dest, pace, stop, dt, via = false) {
    const q = a.pos,
      inside = abs(q.x) < 20.34 && q.z > -12 && q.z < 24;
    let x = dest.x,
      z = dest.z;
    const toFort = abs(x) < 20.36 && z > -12 && z < 24;
    const entrance = !via && g.siege?.route(q,x,z,a.i);
    if(entrance){x=entrance.x;z=entrance.z;stop=Math.min(.35,stop);}
    // Funnel columns through the actual gate before turning toward an outpost.
    if (!via && (inside !== toFort || (!inside && z < -15 && q.z > -15 && abs(q.x) < 4.3))) {
      if (inside || (toFort && q.z < -11) || abs(q.x) < 4.1) {
        x = clamp((a.i % 3) - 1, -1, 1) * 1.53;
        z = toFort && abs(q.x) < 3.15 ? -7 : -16;
        if (inside && abs(q.x) > 8 && q.z > 0) z = clamp(q.z, 2, 17);
      } else if (toFort) {
        x = Math.sign(q.x) * 25;
        z = -17;
      }
    }
    if (!via && abs(q.x) < 4.1 && q.z < -10 && q.z > -15 && abs(x) > 3.5) {
      x = clamp(x, -2.2, 2.2);
      z = toFort ? -7 : -16;
    }
    const dx = x - q.x,
      dz = z - q.z,
      len = hypot(dx, dz);
    if (len <= stop + 0.0001 || !pace) {
      a.speed = 0;
      change(a, 'idle');
      return;
    }
    const s = min(pace, (len - stop) / dt);
    let yaw = atan2(dx, dz);
    // A stationary player may stand right in a gate lane. Aim around their
    // shoulder before contact so separation cannot cancel the next stride.
    if (!g.dead && !a.target && !a.lock && sq(q, g.p) < 12.25) {
      const px = g.p.x - q.x,
        pz = g.p.z - q.z;
      const ahead = (px * dx + pz * dz) / len,
        cross = (px * dz - pz * dx) / len;
      const radius = (g.ride ? 1.1 : 0.44) + (mounted(a) ? 0.86 : 0.56);
      if (ahead > 0 && ahead < len && abs(cross) < radius) {
        const sign = abs(cross) < 0.001 ? (a.i % 2 ? 1 : -1) : Math.sign(cross);
        yaw -= sign * atan2(radius - abs(cross), max(0.18, ahead - radius * 0.87));
      }
    }
    a.yaw = face(a.yaw, yaw, dt * 11);
    const preX = q.x,
      preZ = q.z,
      rad = mounted(a) ? 0.58 : 0.35;
    q.x += sin(yaw) * s * dt;
    q.z += cos(yaw) * s * dt;
    const hit = collide(q, rad);
    if (hit && hypot(q.x - preX, q.z - preZ) < s * dt * 0.3) {
      if (!a.avoid || a.avoidUntil < g.time) {
        a.avoid = a.i % 2 ? 1 : -1;
        a.avoidUntil = g.time + 2.6;
      }
      q.x += cos(yaw) * a.avoid * s * dt;
      q.z -= sin(yaw) * a.avoid * s * dt;
      collide(q, rad);
    }
    a.speed = min(s, hypot(q.x - preX, q.z - preZ) / dt);
    change(a, a.speed > 0.001 ? 'walk' : 'idle');
    return hit;
  }
  // Rebuild once per AI tick. Neighbour checks visit only local files.
  const hanGrid=new Map(),foeGrid=new Map(),scratch=[];
  const bin=(x,z)=>Math.floor(x/10)+512*Math.floor(z/10);
  function indexTeam(units,grid){
    for(const bucket of grid.current||[])bucket.length=0;
    grid.current=[];
    for(const u of units)if(u.health){
      const id=bin(u.pos.x,u.pos.z);
      let bucket=grid.get(id);
      if(!bucket)grid.set(id,bucket=[]);
      if(!bucket.length)grid.current.push(bucket);
      bucket.push(u);
    }
  }
  function adjacent(a, list, r, returning = false) {
    const q = a.pos;
    const grid=list===allies?hanGrid:foeGrid;
    scratch.length=0;
    const cell=bin(q.x,q.z);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const bin=grid.get(cell+i+j*512);
      if(bin?.length)for(const u of bin)scratch.push(u);
    }
    for (const b of scratch) {
      if (b === a || !b.health || abs(q.x - b.pos.x) > 2.2 || abs(q.z - b.pos.z) > 2.2) continue;
      const minD = r + (mounted(b) ? 0.8 : 0.5);
      const d = sq(q, b.pos);
      if (d < minD * minD) {
        const f = (minD / Math.sqrt(max(0.00001, d)) - 1) * (returning ? 0.046 : 0.18);
        q.x += d < 0.00001 ? 0.1 : (q.x - b.pos.x) * f;
        q.z += (q.z - b.pos.z) * f;
      }
    }
  }
  function idle(a) {
    a.speed = 0;
    change(a, 'idle');
  }
  let searches = 0;
  const southCorners = [V(-24.9, 0, 28.4), V(24.9, 0, 28.4)];
  const northCorners = [V(-24.9, 0, -17.4), V(24.9, 0, -17.4)];
  function toPost(a, dest, pace, dt, routed = false) {
    const q = a.pos;
    // The southern rampart has no opening. First round its corner, then
    // follow the outside of the wall as far as the northern approach.
    const flank = Number(q.x >= 0);
    if (!routed && q.z >= 24 && dest.z < 23 && abs(q.x) < 24.4) dest = southCorners[flank];
    else if (!routed && abs(q.x) > 20.35 && q.z > -15.5 && abs(dest.x) < 20.35 && dest.z < 23)
      dest = northCorners[flank];
    if (a.destination !== dest) {
      a.destination = dest;
      a.detour = null;
      a.checkAt = 0;
      a.replanAt = 0;
    }
    let via = a.detour?.at(-1);
    while (via && sq(q, via) < 0.23 ** 2) {
      a.detour.pop();
      via = a.detour.at(-1);
    }
    const direct = routed || !!via || sq(q, dest) < 15 ** 2 || (q.z < -14.8 && dest.z < -14.8) || abs(dest.x) > 20.35;
    const blocked = steer(a, via || dest, pace, 0.02, dt, direct);
    const dist = Math.sqrt(sq(q, dest));
    const stalled =
      a.checkAt && g.time >= a.checkAt && dist > a.checkDistance - 0.25 && (!via || sq(q, a.checkFrom) < 0.5);
    if (!a.checkAt || g.time >= a.checkAt) {
      a.checkAt = g.time + 0.82;
      a.checkDistance = dist;
      (a.checkFrom ??= V()).copy(q);
    }
    // Budget searches across the column. The common straight walk needs
    // no grid. After a fight the route is generated from the new position.
    if ((blocked || stalled) && dist > 0.45 && g.time >= a.replanAt && searches < 2) {
      searches++;
      a.detour = detour(q, dest, mounted(a) ? 0.58 : 0.35, collide);
      a.replanAt = g.time + 0.72;
    }
  }
  function watchStep(a, dt) {
    const path = watchRoute(a);
    if (a.lookUntil > g.time) {
      idle(a);
      a.yaw = face(a.yaw, path[(a.beat + path.length - 1) % path.length].yaw, dt * 5);
      return;
    }
    const next = path[a.beat];
    const occupied = !g.dead && sq(g.p, next) < (g.ride ? 1.65 : 0.98) ** 2;
    if (sq(a.pos, next) < (occupied ? (g.ride ? 2.1 : 1.32) : 0.19) ** 2) {
      a.beat = (a.beat + 1) % path.length;
      if (next.pause) {
        a.lookUntil = g.time + 1.8 + (a.i % 3) * 0.3;
        idle(a);
        return;
      }
    }
    toPost(a, path[a.beat], 1.42 + 0.05 * (a.i % 3), dt);
  }
  function update(a, dt) {
    const q = a.pos,
      t = g.time,
      horse = mounted(a);
    if (a.vel.lengthSq() > 0.002) {
      q.addScaledVector(a.vel, dt);
      a.vel.multiplyScalar(Math.exp(-dt * 6.5));
      collide(q, 0.35);
    }
    if (!a.health) {
      if (
        canReturn(a) &&
        !g.realm?.towns[a.camp]?.owned &&
        !g.realm?.towns[a.camp]?.underAttack &&
        t >= a.respawn &&
        sq(g.p, a.home) > 28 ** 2 &&
        !closest({ pos: a.home }, allies, 18)
      ) {
        if(g.realm && !a.watch && !a.patrol && !g.realm.strength(g.realm.towns[a.camp]).room){
          a.respawn=t+3;
          return;
        }
        a.pos.copy(a.home);
        a.health = a.maxHP;
        a.stun = a.cool = a.retreat = 0;
        a.yaw = 0;
        a.guards = 0;
        a.vel.set(0, 0, 0);
        change(a, 'idle');
      }
      return;
    }
    if (t < a.stun) return;
    if (a.lock) {
      attack(a, dt);
      return;
    }
    let enemy = a.enemy,
      range = g.parley?.engaging(a) ? 76 : horse ? 24 : a.kind === 'bow' ? 30 : 16;
    const threats=localThreats(a);
    const returning = a.march?.mission === '回銮';
    if (returning) a.target = null;
    else if (t >= a.nextThink || (a.target && !a.target.health)) {
      if (enemy) {
        const nearHero = !g.dead && !g.duel?.state && sq(q, g.p) < range * range;
        const ally = closest(a, allies, range);
        a.target = nearHero && (!ally || sq(q, g.p) < sq(ally.pos, q) * 1.25) ? g : ally;
        if (!g.parley?.engaging(a) && !a.raid && !a.march && sq(a.home, q) > 45 ** 2) a.target = null;
      } else {
        const d = a.following
          ? charging(a)
            ? 33
            : range
          : a.march && a.kind === 'bow'
            ? range
            : min(range, 15);
        a.target = closest(a, enemies, d);
        if (
          (!a.following && !a.march && !a.watch && a.target && sq(a.target.pos, a.fieldPost || a.home) > 18 ** 2) ||
          (a.following && !charging(a) &&
            (sq(q, g.p) > 23 ** 2 || (a.target && blockedPath?.(q, point(a.target)))))
        )
          a.target = null;
      }
      if (a.watch && !g.parley?.engaging(a) && a.target && sq(point(a.target), camps[enemy ? a.camp : a.base]) > 21 ** 2)
        a.target = null;
      // Keep fighting immediate threats. Otherwise break the normal guard radius for besieging bows.
      if (threats && (!a.target || sq(a.target.pos,q)>6**2)) {
        const bow = closest(a, threats, a.kind==='bow' ? 29 : Infinity);
        if (bow && (a.kind!=='bow' || !blockedPath?.(q,bow.pos))) a.target=bow;
      }
      a.nextThink = t + 0.14;
    }
    const target = a.target;
    a.active = !!target;
    const intercept=target && threats?.includes(target) && a.kind!=='bow';
    if ((target && !intercept) || (a.following && !a.officer) || a.raid)
      a.destination = null;
    const startX = q.x,
      startZ = q.z;
    if (g.siege?.tactics(a,dt,steer,change)) {
      // The siege has assigned a position or a swing against the gate.
    } else if (target) {
      const pos = point(target),
        d = Math.sqrt(sq(pos, q)),
        r = a.kind === 'bow' ? 29 : horse ? 3.12 : 2.33;
      const obstructed = d < r && blockedPath?.(q, pos);
      if (!obstructed && t > a.cool && d < r) {
        action(a, target);
        return;
      }
      if (horse && a.retreat > t) {
        a.slot.set(q.x + sin(a.escape) * 4, 0, q.z + cos(a.escape) * 4);
        steer(a, a.slot, 6.6, 0.2, dt);
      } else if (intercept && (obstructed || d>r*.9)) {
        toPost(a,pos,horse ? 9.8 : 4.05,dt);
      } else if (obstructed) steer(a, pos, horse ? 8 : 3.7, 0.8, dt);
      else if (d > r * 0.9) steer(a, pos, charging(a) ? 15.5 : horse ? 9.8 : 4.05, r * 0.85, dt);
      else {
        a.speed = 0;
        change(a, 'idle');
        a.yaw = face(a.yaw, bearing(q, pos), dt * 10);
      }
    } else if (a.march) {
      march(a, dt);
    } else if (a.raid) {
      steer(a, a.raid, 4.35, 0.22, dt);
      if (!a.speed) a.yaw = face(a.yaw, 0, dt * 6);
    } else if (!enemy && a.following) {
      a.destination = null;
      if (charging(a) && focus) {
        const f = point(focus);
        a.slot.set(f.x + (a.rank % 5 - 2) * 1.85, 0, f.z + Math.floor(a.rank / 5) * 1.65);
        const gap = Math.sqrt(sq(q, a.slot));
        const pace = min(15.5, 3.1 + gap * 1.8);
        steer(a, a.slot, pace, 0.34, dt);
      } else column.move(a, horse, wing, dt, steer, idle);
      if (!a.speed) a.yaw = face(a.yaw, wing, dt * 6);
    } else if (a.watch) {
      watchStep(a, dt);
    } else if (a.patrol) {
      const b = a.patrol;
      a.home.x = b.x + b.range * sin((t * 1.9) / b.range);
      a.home.z = b.z + 3.4 * sin(t * 0.088);
      steer(a, a.home, 2.42, 0.2, dt);
    } else {
      const anchor = a.fieldPost || a.home;
      const gap = sq(q, anchor);
      const space = (g.ride ? 1.06 : 0.38) + (horse ? 0.81 : 0.51);
      if (gap < 0.036 ** 2 || (gap < (space + 0.4) ** 2 && !g.dead && sq(anchor, g.p) < space * space)) {
        a.destination = null;
        idle(a);
        a.yaw = face(a.yaw, enemy ? 0 : pi, dt * 8);
        if (sq(q, g.p) >= space * space || g.dead) return;
      } else {
        toPost(a, anchor, horse ? 8 : 3.7, dt, !!a.fieldPost);
      }
    }
    if (a.speed || target || !enemy) {
      const r = horse ? 0.81 : 0.51;
      // Limit separation while following or returning. Otherwise a crowd in
      // the gateway can cancel a soldier's entire forward step.
      if (target || charging(a) || a.raid || a.patrol || a.watch)
        adjacent(a, enemy ? enemies : allies, r);
      else if (a.speed && (a.following || sq(a.fieldPost || a.home, q) > 0.5)) {
        const x = q.x,
          z = q.z;
        adjacent(a, enemy ? enemies : allies, r, true);
        const d = hypot(q.x - x, q.z - z);
        if (d > dt * a.speed * 0.4) {
          const f = (dt * a.speed * 0.4) / d;
          q.x = x + (q.x - x) * f;
          q.z = z + (q.z - z) * f;
        }
      }
      if (target) adjacent(a, enemy ? allies : enemies, r);
      const delta = sq(q, g.p),
        space = (g.ride ? 1.06 : 0.38) + r;
      if (delta < space * space && delta > 0.00001 && !g.dead) {
        const f = (space / Math.sqrt(delta) - 1) * 0.76;
        q.x += (q.x - g.p.x) * f;
        q.z += (q.z - g.p.z) * f;
      }
      collide(q, horse ? 0.57 : 0.35);
    }
    if (a.mode === 'walk') {
      a.speed = min(a.speed, hypot(q.x - startX, q.z - startZ) / dt);
      if (a.speed < 0.075) idle(a);
    }
    const stride = horse ? (a.speed < 2.8 ? 1.6 : a.speed < 6.3 ? 2.55 : 4.85) : 1.85;
    a.phase += (tau * dt * a.speed) / stride;
  }
  function step(dt) {
    const t = g.time;
    for (const a of allies) if (a.rationUntil && t >= a.rationUntil) {
      delete a.rationUntil;
      rescaleHealth(a,unitHP(a,provisions));
    }
    rearFoot = -1;
    for (const u of g.realm?.expedition?.group || [])
      if (u.health && u.march && !mounted(u)) rearFoot=max(rearFoot,roadLeft(u));
    column.begin();
    searches = 0;
    indexTeam(allies,hanGrid);indexTeam(enemies,foeGrid);
    recount();
    raid();
    if (army.order === 'charge' && (!focus || t >= commandUntil || !allies.some(a => a.health && charging(a)))) {
      army.order = 'follow';
      focus = null;
    }
    if (g.speed > 0.28) wing = face(wing, g.facing, dt * 3.1);
    if (arrowSound && t >= arrowSound) {
      audio.play('arrows');
      arrowSound = 0;
    }
    if (volleyReport && t >= volleyReport) {
      say('齐射命中 ' + army.hits + ' 箭', 1.4);
      volleyReport = 0;
    }
    bows.update(dt, g);
    army.towers.step();
    missiles();
    if (t > nextSearch) {
      nextSearch = t + 0.15;
      scanArchers();
      let best = 42 ** 2;
      army.nearCamp = null;
      army.chief = null;
      for (const c of camps)
        if (g.realm?.towns[c.id] && sq(g.p, c) < best) {
          best = sq(g.p, c);
          army.nearCamp = c;
        }
      if (army.nearCamp) army.chief = enemies.find((e) => e.kind === 'boss' && e.camp === army.nearCamp.id);
      army.localTarget = closest(g, enemies, 45);
      army.combat = !!army.localTarget && sq(g.p, army.localTarget.pos) < 29 ** 2;
      army.danger = bowThreats.has('capital') || enemies.some((e) => e.health && e.pos.z > -25 && abs(e.pos.x) < 18);
    }
    for (const list of [allies, enemies])
      for (const a of list) {
        if (a.dueling || g.parley?.held(a)) continue;
        if (a.enemy && !a.health && g.parley?.active?.town.id===a.camp) continue;
        if (g.duel?.state && a.health && g.duel.clearLane(a, dt)) continue;
        if (!a.health && a.kind==='boss' && g.realm?.towns[a.camp]?.underAttack) a.respawn+=dt;
        if (!a.health && (!canReturn(a) || t < a.respawn || g.realm?.towns[a.camp]?.owned) && t - a.since > 1)
          continue;
        if (
          a.watch &&
          a.health &&
          !a.active &&
          !a.lock &&
          !a.target &&
          sq(a.pos, g.p) > 65 ** 2 &&
          a.stun <= t
        ) {
          if (a.wake > t) continue;
          a.wake = t + 0.23;
          if (!localThreats(a) && !closest(a, a.enemy ? allies : enemies, 32)) {
            watchStep(a, 0.23);
            a.phase += (tau * 0.23 * a.speed) / 1.85;
            continue;
          }
        }
        if (
          a.aux &&
          !a.watch &&
          a.health &&
          !a.following &&
          !a.march &&
          !a.active &&
          !a.lock &&
          sq(a.pos, a.fieldPost || a.home) < 0.036 ** 2 &&
          sq(a.pos, g.p) > 42 ** 2
        ) {
          if (a.wake > t) continue;
          a.wake = t + 0.23;
          if (!localThreats(a) && !closest(a, enemies, 34)) {
            a.speed = 0;
            change(a, 'idle');
            continue;
          }
        }
        if (!a.march && !a.raid && a.patrol && a.health && sq(a.pos, g.p) > 105 ** 2 && !a.active) {
          if (a.wake > t) continue;
          a.wake = t + 0.5;
          if (!closest(a, allies, 55)) {
            a.home.x = a.patrol.x + a.patrol.range * sin((t * 1.9) / a.patrol.range);
            a.home.z = a.patrol.z + 3.4 * sin(t * 0.088);
            a.pos.copy(a.home);
            continue;
          }
        }
        if (
          !a.march &&
          !a.raid &&
          !a.patrol &&
          !a.watch &&
          a.enemy &&
          a.health &&
          !a.active &&
          !a.lock &&
          sq(a.pos, a.home) < 0.036 ** 2 &&
          sq(a.pos, g.p) > 48 ** 2 &&
          a.vel.lengthSq() < 0.01
        ) {
          if (a.wake > t) continue;
          a.wake = t + 0.2;
          if (!closest(a, allies, 34)) {
            a.speed = 0;
            a.velocity.set(0, 0, 0);
            change(a, 'idle');
            continue;
          }
        }
        let x = a.pos.x,
          z = a.pos.z;
        update(a, dt);
        a.velocity.set(clamp((a.pos.x - x) / dt, -16, 16), 0, clamp((a.pos.z - z) / dt, -16, 16));
      }
  }
  // Persist the logical units, never their renderer, meshes, or circular target links.
  // A unit's stable i is not its array index: loans occupy the tail, after auxiliaries.
  const numbers = [
    'i',
    'camp',
    'phase',
    'since',
    'speed',
    'yaw',
    'health',
    'maxHP',
    'cool',
    'stun',
    'respawn',
    'nextThink',
    'struck',
    'guardAt',
    'guards',
    'retreat',
    'avoid',
  ];
  const extraNumbers = ['rationUntil','campaign','wake', 'drillAt', 'avoidUntil', 'escape', 'raidIndex', 'watch', 'beat', 'lookUntil'];
  const flags = ['enemy', 'alert', 'active', 'following', 'done'];
  const extraFlags = ['firstCallPaid','returningPay','lanceReady', 'commanded', 'aux', 'borrowed', 'contract', 'officer', 'elite', 'reserve','courtGeneral','retrained'];
  const fields = [
    ...numbers,
    ...extraNumbers,
    ...flags,
    ...extraFlags,
    'kind',
    'mode',
    'name',
    'commander',
    'base',
    'origin',
    'lastArc',
  ];
  const vectors = ['home', 'pos', 'slot', 'vel', 'velocity'];
  const armyStats = ['hits', 'shotCount', 'blocks', 'raised', 'volleyAt'];
  function copyFields(dst, src, keys) {
    for (const k of keys) if (Object.hasOwn(src, k) && src[k] !== undefined) dst[k] = src[k];
    return dst;
  }
  const copyPatrol = (p) => (p ? { x: p.x, z: p.z, range: p.range } : null);
  const copyMarch = (m) =>
    m
      ? {
          from: m.from,
          to: m.to,
          mission: m.mission,
          when: m.when,
          index: m.index,
          points: m.points.map(({ x, z }) => ({ x, z })),
        }
      : null;
  function snapshot() {
    // References within a snapshot: allies use their array index, enemies use -1-index.
    const ids = new Map([[g, 'hero']]);
    allies.forEach((a, i) => ids.set(a, i));
    enemies.forEach((a, i) => ids.set(a, -i - 1));
    const ref = (a) => ids.get(a) ?? null;
    function record(a) {
      const x = copyFields({}, a, fields);
      for (const k of vectors) x[k] = a[k].toArray();
      x.patrol = copyPatrol(a.patrol);
      x.march = copyMarch(a.march);
      if (a.fieldPost) x.fieldPost = { x: a.fieldPost.x, z: a.fieldPost.z };
      x.raid = a.raid?.toArray() ?? null;
      x.target = ref(a.target);
      x.lock = ref(a.lock);
      return x;
    }
    return {
      ...copyFields({}, army, armyStats),
      chargeAt: army.chargeAt,
      order: army.order,
      selected: ref(army.selected),
      allies: allies.map(record),
      enemies: enemies.map(record),
      training: training.map(({kind,period})=>({kind,period})),
      provisions,
      serial,
      wing,
      commandUntil,
      focus: ref(focus),
      destination: focus && !ids.has(focus) ? focus.pos.toArray() : null,
      raidAt,
      raidForm,
      raidUntil,
      raiders: raiders.map(ref),
      volleyReport,
      arrowSound,
      arrows: arrows
        .filter((q) => ids.has(q.shooter) && ids.has(q.target))
        .map((q) => ({
          at: q.at,
          duration: q.duration,
          angle: q.angle,
          commanded: q.commanded,
          start: q.start.toArray(),
          end: q.end.toArray(),
          target: ref(q.target),
          shooter: ref(q.shooter),
        })),
    };
  }
  const number = (x) => Number.isFinite(x) && abs(x) <= 1e12;
  const integer = (x, n = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(x) && x >= 0 && x < n;
  const vector = (x) => Array.isArray(x) && x.length === 3 && x.every((v) => number(v) && abs(v) < 10000);
  const waypoint = (x) => x && number(x.x) && number(x.z) && abs(x.x) < 10000 && abs(x.z) < 10000;
  const site = (id) => id === 'capital' || integer(id, camps.length);
  const onMap = (p) => waypoint(p) && abs(p.x) <= bounds.x && p.z >= bounds.north && p.z <= bounds.south;
  function validMarch(m, unit) {
    if (unit.officer) {
      return m && !unit.following && unit.health > 0 && site(m.from) && number(m.when) &&
        ((m.mission === '调将' && site(m.to)) || (m.mission === '驻点' && m.to === null)) &&
        Array.isArray(m.points) && m.points.length <= 1024 && integer(m.index, m.points.length) &&
        m.points.every(onMap);
    }
    return (
      m &&
      site(m.from) &&
      site(m.to) &&
      m.from !== m.to &&
      number(m.when) &&
      (unit.enemy
        ? m.from !== 'capital' && m.to !== 'capital' && ['集结', '反攻','迎战'].includes(m.mission)
        : ['攻城', '援守', '护驾','北征'].includes(m.mission) ||
          (unit.elite && m.mission === '回銮' && m.to === 'capital')) &&
      Array.isArray(m.points) &&
      m.points.length <= 1024 &&
      integer(m.index, m.points.length) &&
      m.points.every(waypoint)
    );
  }
  // Validate before changing any live arrays. Accept only known fields and reconstruct
  // all nested values explicitly, including player-supplied files from other browsers.
  function validateSave(s) {
    if (
      !s ||
      !Array.isArray(s.allies) ||
      s.allies.length > allyCapacity ||
      !Array.isArray(s.enemies) ||
      s.enemies.length < roster.length || s.enemies.length > enemyCapacity ||
      !Array.isArray(s.training) ||
      s.training.length !== training.length ||
      !Array.isArray(s.raiders) ||
      ![0, 9].includes(s.raiders.length) ||
      !Array.isArray(s.arrows) ||
      s.arrows.length > 512 ||
      typeof s.provisions !== 'boolean' ||
      !integer(s.serial) ||
      s.serial < limit + borrowLimit ||
      (s.chargeAt !== undefined && !number(s.chargeAt)) ||
      !['hold', 'follow', 'charge'].includes(s.order) ||
      ![
        ...armyStats,
        'wing',
        'commandUntil',
        'raidAt',
        'raidForm',
        'raidUntil',
        'volleyReport',
        'arrowSound',
      ].every((k) => number(s[k]))
    )
      return false;
    for (let i = 0; i < training.length; i++) {
      const t = s.training[i];
      if (t?.kind !== training[i].kind || (t.next!==undefined&&!number(t.next)) || !number(t.period) || t.period <= 0) return false;
    }
    const allyId = (i) => integer(i, s.allies.length);
    const enemyId = (i) => Number.isInteger(i) && i < 0 && i >= -s.enemies.length;
    const victim = (i, enemy) => (enemy ? i === 'hero' || allyId(i) : enemyId(i));
    if (
      (s.selected !== null && !allyId(s.selected)) ||
      (s.focus !== null && !enemyId(s.focus)) ||
      (s.destination !== null && !vector(s.destination)) ||
      !s.raiders.every(enemyId) ||
      new Set(s.raiders).size !== s.raiders.length
    )
      return false;
    for (const q of s.arrows)
      if (
        !q ||
        !vector(q.start) ||
        !vector(q.end) ||
        !number(q.angle) ||
        !number(q.at) ||
        !number(q.duration) ||
        q.duration <= 0 ||
        typeof q.commanded !== 'boolean' ||
        !(allyId(q.shooter) || enemyId(q.shooter)) ||
        !victim(q.target, enemyId(q.shooter))
      )
        return false;
    let regular = 0,
      aux = 0,
      loans = 0,
      lastAux = limit + borrowLimit - 1;
    for (const side of [s.allies, s.enemies]) {
      const enemy = side === s.enemies;
      for (let i = 0; i < side.length; i++) {
        const u = side[i];
        if (
          u?.enemy !== enemy ||
          (u.rationUntil !== undefined && (enemy || u.rationUntil <= 0)) ||
          !numbers.every((k) => number(u[k])) ||
          !extraNumbers.every((k) => u[k] === undefined || number(u[k])) ||
          (u.watch !== undefined &&
            (!integer(u.watch - 1, enemy ? 2 : watchPosts.length) ||
              !integer(u.beat, 10) ||
              !['spear', 'shield'].includes(u.kind) ||
              u.patrol ||
              u.march ||
              u.raid ||
              u.following ||
              (!enemy &&
                (!u.aux || u.elite || u.officer || u.contract || !integer(u.base, camps.length))))) ||
          !flags.every((k) => typeof u[k] === 'boolean') ||
          !extraFlags.every((k) => u[k] === undefined || typeof u[k] === 'boolean') ||
          !vectors.every((k) => vector(u[k])) ||
          !integer(u.i) ||
          !['idle', 'dead', 'walk', 'train', 'guard', 'hit', 'draw', 'thrust'].includes(u.mode) ||
          (u.lastArc !== undefined && !['front', 'rear', 'side'].includes(u.lastArc)) ||
          (u.commander !== undefined &&
            (typeof u.commander !== 'string' || !/^[-\p{L}\p{N} _·]{1,48}$/u.test(u.commander))) ||
          (u.base !== undefined && !site(u.base)) ||
          (u.origin !== undefined && !site(u.origin)) ||
          (u.fieldPost !== undefined &&
            (!u.officer || !u.health || u.following || u.march || !onMap(u.fieldPost))) ||
          u.health < 0 ||
          u.health > u.maxHP ||
          (u.retreat > 0 && !number(u.escape)) ||
          (u.lock !== null && !victim(u.lock, enemy)) ||
          (u.target !== null && !victim(u.target, enemy)) ||
          (u.patrol !== null && (!enemy || !waypoint(u.patrol) || !number(u.patrol.range))) ||
          (u.raid !== null &&
            (!enemy || !vector(u.raid) || !integer(u.raidIndex, 9) || s.raiders[u.raidIndex] !== -1 - i)) ||
          (u.march !== null && !validMarch(u.march, u))
        )
          return false;
        if (enemy) {
          const chief=u.kind==='boss'&&u.camp>=6&&!!camps[u.camp]?.boss;
          if(i>=roster.length&&((!chief&&!Object.hasOwn(trainingTimes,u.kind))||u.reserve))return false;
          if(u.retrained && (roster[i]?.kind==='boss'||!Object.hasOwn(trainingTimes,u.kind)))return false;
          const original=(!u.retrained&&roster[i])||(chief?{kind:'boss',name:camps[u.camp].boss,camp:u.camp,maxHP:unitHP(u)}:{kind:u.kind,name:kindName[u.kind],maxHP:hp[u.kind]});
          if (
            u.i !== i ||
            u.kind !== original.kind ||
            u.name !== original.name ||
            (u.maxHP !== original.maxHP && !(u.kind === 'boss' && u.maxHP === unitHP(u,false,true))) ||
            !integer(u.camp, camps.length) ||
            (u.kind === 'boss' && u.camp !== original.camp) ||
            u.aux ||
            u.borrowed ||
            u.elite ||
            u.officer ||
            u.contract
          )
            return false;
        } else {
          if (
            u.camp !== -1 ||
            u.name !== undefined ||
            typeof u.kind !== 'string' ||
            !Object.hasOwn(trainingTimes, u.kind) ||
            (u.maxHP !== unitHP(u,s.provisions) && u.maxHP !== unitHP(u,s.provisions,true) && u.maxHP !== unitHP(u,s.provisions,'previous')) ||
            (!u.aux && (u.elite || u.officer || u.contract))
          )
            return false;
          if (u.borrowed) {
            if (u.aux || u.i !== limit + loans || ++loans > borrowLimit) return false;
          } else if (u.aux) {
            if (loans || u.i <= lastAux || u.i >= s.serial || ++aux > auxLimit) return false;
            lastAux = u.i;
          } else if (aux || loans || u.i !== i || ++regular > limit) return false;
        }
      }
    }
    return regular >= 21;
  }
  function restore(s) {
    column.reset();
    if (!validateSave(s)) throw Error('军阵存档无效');
    function hydrate(u) {
      const a = copyFields(unit(u.i, u.kind, V(...u.home), u.camp), u, fields);
      if (!a.enemy && !a.borrowed && !a.campaign && !a.watch && !a.elite)
        a.origin ??= a.aux ? (a.base ?? 'capital') : 'capital';
      if (a.enemy && !canReturn(a)) a.respawn=0;
      // Preserve wounds in legacy campaigns, including fallen generals awaiting care.
      if (general(a)) rescaleHealth(a, unitHP(a, !a.enemy && s.provisions));
      for (const k of vectors) a[k].fromArray(u[k]);
      a.patrol = copyPatrol(u.patrol);
      a.march = copyMarch(u.march);
      if (u.fieldPost) a.fieldPost = { x: u.fieldPost.x, z: u.fieldPost.z };
      a.raid = u.raid ? V(...u.raid) : null;
      return a;
    }
    // Keep the original array identities used by battle, HUD and the atlas.
    allies.splice(0, allies.length, ...s.allies.map(hydrate));
    enemies.splice(0, enemies.length, ...s.enemies.map(hydrate));
    // Old saves could share the same post and used five positions in the
    // capital's training yard. Reassign only the post, never the live position.
    for (const a of allies) {
      if (!a.health || a.campaign || a.borrowed || a.watch || (a.elite && a.march)) continue;
      const site = camps[a.base] || capital;
      if (site === capital && !a.aux) {
        if (a.base === 'capital' && sq(a.home, barracks(a.i, a.kind)) > 0.5) station(a, site);
        continue;
      }
      station(
        a,
        site,
        !(site === capital && (a.home.z === 14.7 || (abs(a.home.x) <= 3.11 && a.home.z < -12))),
      );
    }
    const deref = (id) => (id === null ? null : id === 'hero' ? g : id < 0 ? enemies[-1 - id] : allies[id]);
    for (const [list, data] of [
      [allies, s.allies],
      [enemies, s.enemies],
    ])
      list.forEach((a, i) => {
        a.target = deref(data[i].target);
        a.lock = deref(data[i].lock);
      });
    arrows.length = 0;
    army.towers.reset();
    for (const q of s.arrows)
      arrows.push({
        start: V(...q.start),
        end: V(...q.end),
        shooter: deref(q.shooter),
        target: deref(q.target),
        at: q.at,
        duration: q.duration,
        angle: q.angle,
        commanded: q.commanded,
      });
    bows.reset();
    // The realm owns the single school queue. Migrate one active class from old parallel clocks.
    army.legacyDrill=null;
    if(s.training.every(t=>Number.isFinite(t.next))){
      const first=s.training.reduce((a,b)=>a.next<=b.next?a:b);
      army.legacyDrill={training:first.kind,drill:clamp(1-(first.next-g.time)/first.period,0,1)};
    }
    training.forEach((slot,i)=>{slot.period=s.training[i].period;});
    provisions = s.provisions;
    serial = s.serial;
    onLoan = allies.filter((a) => a.borrowed).length;
    auxiliaries = allies.filter((a) => a.aux).length;
    copyFields(army, s, armyStats);
    wing = s.wing;
    army.chargeAt = s.chargeAt ?? 0;
    army.order = s.order;
    army.selected = deref(s.selected);
    commandUntil = s.commandUntil;
    focus = s.destination ? { pos: V(...s.destination) } : deref(s.focus);
    raidAt = s.raidAt;
    raidForm = s.raidForm;
    raidUntil = s.raidUntil;
    raiders = s.raiders.map(deref);
    army.raid = !!raiders.length;
    volleyReport = s.volleyReport;
    arrowSound = s.arrowSound;
    bowThreats.clear();
    nextSearch = -1;
    army.nearCamp = army.chief = army.localTarget = null;
    army.combat = army.danger = false;
    if (g.target?.unit) g.target = null;
    recount();
  }
  reset();
  const roster = enemies.map(({ kind, name, maxHP, camp }) => ({ kind, name, maxHP, camp }));
  return army;
}
