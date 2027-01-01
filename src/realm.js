import { camps, capital, kindName, siteName } from './world.js';
import { V } from './land.js';
import { bounds, trunkRoads as roads } from './terrain.js';
import { seats } from './geography.js';
import { plans, inside } from './cities.js';
import { watchPosts, watchRoute } from './stations.js';
import {createCampaigns,restoreDispatch} from './campaigns.js';
export const officers = [
  {
    name: '李广',
    first: 141,
    last: 120,
    cost: 160,
    kind: 'bow',
    art: '飞矢',
    unit: '弓手',
    bio: '善骑射，曾守右北平。弓手在部曲附近射击时增伤。',
  },
  {
    name: '卫青',
    first: 129,
    last: 107,
    cost: 230,
    kind: 'shield',
    art: '持阵',
    unit: '盾矛',
    bio: '北取河南地。盾兵和矛兵在部曲附近作战时增伤。',
  },
  {
    name: '霍去病',
    first: 123,
    last: 118,
    cost: 285,
    kind: 'horse',
    art: '奔袭',
    unit: '骑兵',
    bio: '两出河西，深入漠北。骑兵在部曲附近冲击时增伤。',
  },
  {
    name: '路博德',
    first: 119,
    last: 100,
    cost: 185,
    kind: 'spear',
    art: '破围',
    unit: '盾矛',
    bio: '曾随骠骑将军北征。盾兵和矛兵在部曲附近作战时增伤。',
  },
  {
    name: '赵充国',
    first: 99,
    last: 87,
    cost: 210,
    kind: 'horse',
    art: '突阵',
    unit: '骑兵',
    bio: '以骑射见长，曾率壮士突围。骑兵在部曲附近冲击时增伤。',
  },
  ...[
    ['公孙贺',129,92,182,'horse','轻骑','元光六年率骑出云中。'],
    ['公孙敖',129,97,155,'spear','合骑','曾率军出代郡，后随卫青征战。'],
    ['李息',129,108,145,'shield','守塞','曾与卫青出云中，进取河南地。'],
    ['韩说',124,91,172,'bow','游击','曾从卫青出塞，后为游击将军。'],
    ['曹襄',119,116,165,'horse','精骑','平阳侯，随卫青自定襄出塞。'],
    ['李广利',104,90,225,'horse','贰师','曾奉诏西征大宛。'],
  ].map(([name,first,last,cost,kind,art,bio])=>({name,first,last,cost,kind,art,bio,unit:kindName[kind]})),
  // Opening assignments are scenario choices. Keep earlier saves playable
  // through the usual recruiter if they do not already have these officers.
  {name:'程不识',first:141,post:13,cost:185,kind:'horse',art:'整阵',unit:'骑兵',bio:'擅整军阵，率骑兵扼守北道。'},
  {name:'李蔡',first:141,post:12,cost:175,kind:'horse',art:'驰援',unit:'骑兵',bio:'长于机动，可带骑兵驰援边郡。'},
  {name:'韩安国',first:141,post:9,cost:190,kind:'shield',art:'固守',unit:'盾矛',bio:'擅守城防，近旁盾兵和矛兵作战更强。'},
];
export const prices = { spear: 110, bow: 110, shield: 110, horse: 220 };
export const medicine = { cost: 40, extra: 2, duration: 60 };
import { periods as duration, cycleSeconds, grainPrice, rationPeriod, specialty, nextKind, regular, rosterFor, payroll, followFee } from './muster.js';
export { duration };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const inRange = (a, b, d) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 <= d * d;
const cap = 'capital';
const points = [capital, ...camps];
const base = (u) => (u.enemy ? u.camp : (u.base ?? cap));
const isFree = (u, allowLoan = false) =>
  u.health &&
  !u.campaign && (allowLoan || !u.borrowed) &&
  !u.elite &&
  !u.march &&
  !u.lock &&
  !u.active &&
  !u.raid &&
  !u.dueling;
const escortPost = (i) => V(((i % 4) - 1.5) * 1.9, 0, 1.6 + Math.floor(i / 4) * 2.4);
const escortLead = (group) =>
  group.find((u) => u.health && u.kind === 'horse') || group.find((u) => u.health) || null;

// Keep the world geometry and NPC objects out of saves. Only copy declared fields
// so imported files cannot replace site references, methods or DOM-bound data.
function townState({
  id,
  owned,
  progress,
  blocked,
  training,
  drill,
  trained,
  underAttack,
  lock,
  herbsUntil = 0,
}) {
  return { id, owned, progress, blocked, training, drill, trained, underAttack, lock, herbsUntil };
}
function reportState({ bc, message, time }) {
  return { bc, message, time };
}
const count = (n) => Number.isSafeInteger(n) && n >= 0;
const clock = (n) => Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER;
const fraction = (n) => Number.isFinite(n) && n >= 0 && n <= 1;
function validTown(t, i) {
  return (
    t?.id === points[i].id &&
    typeof t.owned === 'boolean' &&
    (t.id !== cap || t.owned) &&
    typeof t.underAttack === 'boolean' &&
    typeof t.training === 'string' &&
    Object.hasOwn(duration, t.training) &&
    fraction(t.progress) &&
    fraction(t.drill) &&
    count(t.trained) &&
    count(t.blocked) &&
    (t.herbsUntil === undefined || clock(t.herbsUntil)) &&
    clock(t.lock)
  );
}
function validReport(entry) {
  return (
    Number.isInteger(entry?.bc) &&
    entry.bc >= 87 &&
    entry.bc <= 141 &&
    clock(entry.time) &&
    typeof entry.message === 'string' &&
    entry.message.length <= 160 &&
    !/[<>&]/.test(entry.message)
  );
}

// Generate paths from the same sampled roads used by the atlas and 3-D terrain.
// Cache the route per pair of settlements. No per-soldier path search at frame rate.
let graph;
const paths = new Map();
// The road graph joins settlement centres. Replace the diagonal segments
// that would cut through a tower with the streets through actual gates.
function gateRoad(points){
  const route=[];
  for(let i=0;i<points.length;){
    const point=points[i];
    const site=camps.find(c=>c.id>=6 && dist(c,point)<32);
    if(!site){route.push(point);i++;continue;}
    const before=points[i-1];
    while(i<points.length && dist(site,points[i])<32)i++;
    const after=points[i];
    function street(p,steps){
      const dx=p.x-site.x,dz=p.z-site.z;
      const east=Math.abs(dx)>Math.abs(dz);
      for(const step of steps)route.push({
        x:site.x+(east?Math.sign(dx)*step:0),
        z:site.z+(east?0:Math.sign(dz)*step),
      });
    }
    if(before)street(before,[27,15,6]);
    route.push({x:site.x,z:site.z});
    if(after)street(after,[6,15,27]);
  }
  // A diagonal approach may lengthen the bend between the street and road.
  const sampled=[];
  for(const p of route){
    const last=sampled.at(-1);
    if(last){
      const n=Math.ceil(dist(last,p)/12);
      for(let k=1;k<n;k++)sampled.push({x:last.x+(p.x-last.x)*k/n,z:last.z+(p.z-last.z)*k/n});
    }
    sampled.push(p);
  }
  return sampled;
}
export function roadPath(from, to) {
  const id = from.id + '>' + to.id;
  if (paths.has(id)) return paths.get(id);
  if (!graph) {
    graph = [];
    const cells=new Map();
    const join = (a, b) => {
      a.neighbours.push(b);
      b.neighbours.push(a);
    };
    for (const road of roads) {
      let prev = null;
      for (const [x, z] of road) {
        const cur = { x, z, neighbours: [] };
        if (prev) join(prev, cur);
        const cell=Math.floor(x/3)+2048*Math.floor(z/3);
        for(let a=-1;a<=1;a++)for(let d=-1;d<=1;d++){
          const near=cells.get(cell+a+2048*d);
          if(near) for(const b of near)if(b!==prev&&inRange(b,cur,2.5))join(b,cur);
        }
        if(!cells.has(cell))cells.set(cell,[]);
        cells.get(cell).push(cur);
        prev = cur;
        graph.push(cur);
      }
    }
  }
  const nearest = (p) => graph.reduce((a, b) => (dist(p, a) < dist(p, b) ? a : b));
  const start = nearest(from),
    goal = nearest(to);
  const q = [start],
    seen = new Map([[start, null]]);
  for (let i = 0; i < q.length && !seen.has(goal); i++) {
    const p = q[i];
    for (const n of p.neighbours)
      if (!seen.has(n)) {
        seen.set(n, p);
        q.push(n);
      }
  }
  if (!seen.has(goal)) throw Error('Road link missing ' + id);
  const path = [];
  for (let u = goal; u; u = seen.get(u)) path.push(u);
  path.reverse();
  const result = path.filter((u, i) => i % 3 === 0 && i < path.length - 3).map(({ x, z }) => ({ x, z }));
  result.push({ x: to.x, z: to.z });
  const route=gateRoad(result);
  paths.set(id,route);
  return route;
}
export function createRealm(g, say) {
  const A = g.army;
  const ledger = points.map((site) => ({
    site,
    id: site.id,
    owned: site === capital || !!site.han,
    progress: 0,
    blocked: 0,
    training: specialty(site.id),
    drill: 0,
    trained: 0,
    underAttack: false,
    herbsUntil: 0,
    lock: 0,
  }));
  // Keep ledger positions stable for saves, but only active seats take part
  // in orders, upkeep, capture, patrols and recruiting.
  const defaults=ledger.map(townState);
  const list=ledger.filter(t=>!t.site.civil);
  const towns = Object.fromEntries(list.map((t) => [t.id, t]));
  const r = {
    towns,
    list,
    coins: 180,
    payAt: g.time + cycleSeconds,
    wages, followFee, mobilize, followCost, returnHome,
    strength,
    establishPosts,
    school,
    advanceSchool,
    food: 1,
    rationLeft: rationPeriod,
    news: [],
    hired: new Map(),
    imperialLead: null,
    expedition: null,
    npcs: [],
    npc: null,
    snapshot,
    validateSave,
    restore,
    step,
    reward,
    arrive,
    cancel,
    garrison,
    otherTroops,
    soldiers:t=>garrison(t).filter(u=>regular(u)&&!u.officer&&u.kind!=='boss'),
    available,
    canReinforce,
    dispatch,
    issue,
    recall,
    admit, patient, medicalRoll, careTime, courtPost,
    train,
    hire,
    trackOfficer,
    orderOfficer,
    officerGoal,
    duty,
    recruit,
    buy,
    clinic,
    boostClinic,
    eat,
    launch,
    returnToCapital,
    roster,
    tactics,
    home,
    location,
    closestNpc,
    label,
    report,
    eligible,
    hostileAI,
    ready,
    chooseTarget,
    drillSeconds,
  };
  let last = 0,
    nextCouncil = 26,
    nextAssault = 98,
    nextPing = 0,
    cycle = 0;
  let lastRationCheck=g.time;
  function snapshot() {
    const ex = r.expedition;
    const index = (u) => A.allies.indexOf(u);
    return {
      coins: r.coins,
      campaigns:r.campaigns.snapshot(),
      payAt: r.payAt,
      payCycle: cycleSeconds,
      food: r.food,
      rationLeft: r.rationLeft,
      towns: ledger.map(townState),
      news: r.news.map(reportState),
      hired: Array.from(r.hired.values(), index),
      // A dead guard can remain in the original detachment after leaving the army.
      expedition: ex
        ? {
            target: ex.target.id,
            secured: ex.secured,
            returning: ex.returning,
            group: ex.group.map(index).filter((i) => i >= 0),
          }
        : null,
      last,
      nextCouncil,
      nextAssault,
      nextPing,
      cycle,
    };
  }
  function validateSave(data, armySave = A) {
    const allies = armySave?.allies;
    if (
      !Array.isArray(allies) ||
      !count(data?.coins) ||
      (data.payAt !== undefined && !clock(data.payAt)) ||
      (data.payCycle !== undefined && (!count(data.payCycle) || !data.payCycle)) ||
      !count(data.food) ||
      data.food > 12 ||
      (data.rationLeft !== undefined && (!clock(data.rationLeft) || data.rationLeft > rationPeriod)) ||
      !count(data.cycle) ||
      ![data.last, data.nextCouncil, data.nextAssault, data.nextPing].every(clock) ||
      !Array.isArray(data.towns) ||
      ![7,16,21,points.length].includes(data.towns.length) || !r.campaigns.valid(data.campaigns,armySave) ||
      !data.towns.every(validTown) ||
      !Array.isArray(data.news) ||
      data.news.length > 9 ||
      !data.news.every(validReport)
    )
      return false;

    // Check both directions. An unlisted officer or guard would never leave when
    // his service ends, while a wrong index could dismiss a regular soldier.
    const { hired, expedition: ex } = data;
    if (!Array.isArray(hired) || hired.length > officers.length) return false;
    const names = new Set();
    for (const i of hired) {
      if (!count(i)) return false;
      const u = allies[i];
      if (!u?.officer || !u.aux || u.elite || names.has(u.commander)) return false;
      if (!officers.some((o) => o.name === u.commander && o.kind === u.kind)) return false;
      names.add(u.commander);
    }
    if (names.size !== allies.filter((u) => u?.officer).length) return false;
    for(const u of allies)if(u.courtGeneral){
      if(!u.aux||u.officer||u.elite||u.campaign||u.watch||u.following||u.march||u.base!==cap||
        !officers.some(o=>o.name===u.commander)||names.has(u.commander))return false;
      names.add(u.commander);
    }
    const guards = allies.filter((u) => u?.elite).length;
    if (ex === null) return guards === 0;
    return (
      camps.some((c) => c.id === ex?.target) &&
      typeof ex.secured === 'boolean' &&
      (ex.returning === undefined || typeof ex.returning === 'boolean') &&
      Array.isArray(ex.group) &&
      guards >= 1 &&
      guards <= 12 &&
      ex.group.length === guards &&
      new Set(ex.group).size === guards &&
      ex.group.every((i) => {
        const u = allies[i];
        if (!count(i) || !u?.elite || !u.aux) return false;
        if (!u.health) return true;
        if (!ex.returning) return u.march?.mission !== '回銮';
        return u.march?.mission === '回銮' && u.march.to === cap && u.march.from === ex.target;
      })
    );
  }
  function restore(data) {
    if (!validateSave(data, A)) throw new Error('城池或驻军存档无效');
    r.coins = data.coins;
    // Pre-6.5.1 saves used 120 seconds. Carry over elapsed play time once.
    const elapsed = data.payAt == null ? 0 : Math.max(0, (data.payCycle ?? 120) - (data.payAt - g.time));
    r.payAt = data.payCycle === cycleSeconds && data.payAt != null
      ? data.payAt : g.time + Math.max(0, cycleSeconds - elapsed);
    r.food = data.food;
    lastRationCheck=g.time;
    r.rationLeft=data.rationLeft ?? Math.min(rationPeriod,A.rationSeconds || rationPeriod);
    list.length=0;
    for(const [i,t] of ledger.entries()){
      Object.assign(t,townState(data.towns[i]||defaults[i]));
      if(t.id!==cap && t.training!==specialty(t.id)){
        t.training=specialty(t.id);
        t.drill=0;
      }
      if(t.site.civil && t.owned && !t.progress && !t.underAttack && data.expedition?.target!==t.id &&
         ![...A.allies,...g.enemies].some(u=>!u.watch &&
           (base(u)===t.id || u.march?.to===t.id || u.march?.from===t.id))){
        delete towns[t.id];
        continue;
      }
      list.push(t);
      towns[t.id]=t;
    }
    if(data.towns.length<points.length){
      const first=data.towns.length-1;
      A.frontier(first);
      // New guards must be exempt before checking garrison limits.
      for(const t of list)if(!t.owned && t.id>=first)staffWatch(t);
    }
    r.campaigns.restore(data.campaigns);
    balanceEnemies();
    if (A.legacyDrill) Object.assign(towns[cap], A.legacyDrill);
    // Legacy saves can have cross-specialty relief still on the road.
    // Keep orders for attacks and officers, recall incompatible reinforcements.
    for (const u of A.allies) {
      if (!regular(u) || u.officer || u.following || !u.health) continue;
      const dest = towns[u.march?.to];
      if (dest?.owned && !fits(u,dest)) cancel(u);
      if (towns[base(u)]?.owned && !fits(u,towns[base(u)])) u.reserve = true;
    }
    redistribute();
    r.news.splice(0, r.news.length, ...data.news.map(n=>({...reportState(n),message:restoreDispatch(n.message)})));
    r.hired.clear();
    for (const i of data.hired) {
      const u = A.allies[i];
      if(!u.health&&!u.respawn){u.base=cap;u.respawn=u.since+180;}
      r.hired.set(u.commander, u);
    }
    const ex = data.expedition;
    r.expedition = ex
      ? {
          target: towns[ex.target],
          secured: ex.secured,
          returning: ex.returning ?? false,
          group: ex.group.map((i) => A.allies[i]),
        }
      : null;
    r.imperialLead = r.expedition ? escortLead(r.expedition.group) : null;
    r.npc = null;
    r.gain = 0;
    ({ last, nextCouncil, nextAssault, nextPing, cycle } = data);
    // Resolve save indices before retiring surplus legacy patrols.
    for(const u of A.allies.slice())if(u.watch&&!towns[u.base])A.retire(u);
    for (const t of list) if (t.id !== cap) staffWatch(t);
    seedGarrisons(data.towns.length);
    // Existing units keep the weapons and health recorded in the save.
    if (data.towns.length < points.length) equipNewEnemies(data.towns.length - 1);
    // Older campaigns left the escort in the conquered town until the edict expired.
    if (ex?.secured && !ex.returning) returnToCapital('亲征告捷');
  }
  function equipNewEnemies(first = 0) {
    for (const u of g.enemies) {
      const t = towns[u.camp];
      if (t && u.camp >= first) A.equipLocal(u, t.training);
    }
  }
  function label(t) {
    return siteName(t.site || t, g.history.bc);
  }
  function report(message, duration = 2.7) {
    r.news.unshift({ bc: g.history.bc, message, time: g.time });
    if (r.news.length > 9) r.news.pop();
    say(message, duration);
  }
  function location() {
    if (g.court.canAttend()) return towns[cap];
    if (g.siege?.gates.length) {
      const city = plans.find((c) => inside(c, g.p));
      if (city) return towns[city.id];
    }
    return list.find((t) => t.id !== cap && withinPost(t,g.p)) || null;
  }
  function home() {
    const t = location();
    return t?.owned ? t : null;
  }
  function closestNpc() {
    const here = home();
    if (!here || g.ride || g.transfer || g.dead) return null;
    return r.npcs.find((n) => n.site.id === here.id && inRange(g.p, n, n.reach)) || null;
  }
  function reward(e, personal) {
    const value = e.kind === 'boss' ? 95 : e.kind === 'horse' ? 30 : 20;
    const cash = personal ? value : Math.floor(value * 0.5);
    r.coins += cash;
    if (personal) {
      r.gain = cash;
    }
  }
  function garrison(t) {
    const team = t.owned ? A.allies : g.enemies;
    return team.filter(
      (u) =>
        u.health &&
        !u.reserve && !u.returningPay &&
        base(u) === t.id &&
        !u.march &&
        !u.fieldPost &&
        !u.raid &&
        !u.following &&
        !u.patrol &&
        !u.watch && !u.campaign && !u.courtGeneral &&
        (inRange(u.pos, t.site, t.id === cap ? 33 : 28) || (!u.enemy && inRange(u.pos,u.home,2) && inRange(u.home,t.site,80))),
    );
  }
  function readyTroops(t) {
    return garrison(t).filter((u) => isFree(u) && u.kind !== 'boss' && !u.officer && !u.watch);
  }
  // The enemy AI may use its own reserves. A player order must always be
  // checked against the live owner, even if a menu predates the capture.
  function fits(u, t) {
    return t.id === cap || u.kind === t.training;
  }
  function canReinforce(src, dst) {
    return !!(src?.owned && dst?.owned && src !== dst &&
      (src.id === cap || dst.id === cap || src.training === dst.training));
  }
  function available(t, dest = null) {
    if (!t?.owned || towns[t.id] !== t) return [];
    if (dest?.owned && !canReinforce(t, dest)) return [];
    return readyTroops(t).filter(u => !u.enemy && fits(u,t) && (!dest?.owned || fits(u,dest)));
  }
  function move(units, src, dst, mission) {
    const route = roadPath(src.site, dst.site);
    units.forEach((u, i) => {
      const shift = ((i % 3) - 1) * 1.12;
      const points = route.map((p, j) => {
        const b = route[j + 1] || p,
          a = route[j - 1] || p,
          scale = shift / Math.max(0.1, dist(a, b));
        return { x: p.x + (b.z - a.z) * scale, z: p.z - (b.x - a.x) * scale };
      });
      let index = 0;
      if (mission === '回銮') {
        // Riders and infantry can be on different stretches when the order arrives.
        // Join the capital-bound road locally rather than marching on to the target.
        for (let j = 1; j < points.length; j++)
          if (dist(u.pos, points[j]) < dist(u.pos, points[index])) index = j;
        const here = points[index],
          next = points[index + 1];
        if (next && (u.pos.x - here.x) * (next.x - here.x) + (u.pos.z - here.z) * (next.z - here.z) > 0)
          index++;
        const { x, z } = escortPost(i);
        points[points.length - 1] = { x, z };
      }
      if (src.id === cap && u.pos.z < -12)
        while (index < points.length - 1 && points[index].z > u.pos.z - 2) index++;
      u.march = { from: src.id, to: dst.id, points, index, mission, when: g.time };
      u.following = false;
      u.target = null;
      u.nextThink = 0;
      u.wake = 0;
      u.retreat = 0;
    });
    A.recount();
  }
  function dispatch(from, to, n) {
    const src = towns[from],
      dest = towns[to];
    if (!src?.owned) return '只能从汉军城池调兵';
    if (!dest || src === dest) return '请选择不同的出发地和目的地';
    if (dest.owned && !canReinforce(src,dest)) return '地方城池只能与长安或同兵种城池互调';
    if (!Number.isInteger(n) || n < 1 || n > 24) return '请指定 1 到 24 名士兵';
    if (dest.owned && strength(dest).room < n)
      return label(dest) + '编制不足 · 仅余 ' + strength(dest).room + ' 人';
    const group = available(src, dest);
    const kind = dest.owned && dest.id !== cap ? dest.training : src.id !== cap ? src.training : null;
    if (group.length < n) return label(src) + '可调' + (kindName[kind] || '驻军') + '仅 ' + group.length + ' 人';
    move(group.slice(0, n), src, dest, dest.owned ? '援守' : '攻城');
    report(label(src) + '调出' + (kindName[kind] || '') + ' ' + n + ' 人' + (dest.owned ? '驰援' : '进攻') + label(dest));
    return '';
  }
  function cancel(u) {
    if (!u.march || u.elite) return;
    u.march = null;
    if (u.enemy) return;
    if (!towns[base(u)]?.owned) {
      u.base = cap;
      A.station(u, capital);
      redistribute();
    }
  }
  function recall(t) {
    let count = 0;
    for (const u of A.allies)
      if (u.health && !u.campaign && u.march?.to === t.id && !u.elite) {
        cancel(u);
        u.target = null;
        u.nextThink = 0;
        count++;
      }
    return count;
  }
  function arrive(u) {
    if(u.campaign){
      if(u.enemy)return;
      u.march=null;
      if(!u.enemy)u.home.copy(u.pos);
      u.nextThink=0;return;
    }
    const trip = u.march;
    if (!trip) return;
    if (trip.mission === '驻点') {
      const { x, z } = trip.points.at(-1);
      u.fieldPost = { x, z };
      u.march = null;
      u.nextThink = 0;
      report(u.commander + '已抵达指定地点，就地驻守');
      return;
    }
    const target = towns[trip.to];
    // An attacking officer stays on campaign until the banner actually changes.
    if (target.owned === u.enemy) return;
    if (!u.enemy && regular(u) && !u.officer && !fits(u,target)) {
      cancel(u);
      return;
    }
    const s = strength(target);
    if (regular(u) && base(u) !== target.id && s.count >= s.limit) {
      cancel(u);
      if (!u.enemy) report(label(target) + '已满编，余部回原驻地');
      return;
    }
    delete u.reserve;
    u.march = null;
    if (u.enemy) {
      u.camp = target.id;
      u.patrol = null;
      A.equipLocal(u,target.training);
    } else u.base = target.id;
    A.station(u, target.site);
    if (u.officer) report(u.commander + '已进驻' + label(target));
    u.nextThink = 0;
    u.target = null;
  }
  function incoming(t, enemy) {
    return (enemy ? g.enemies : A.allies).filter((u) => u.health && !u.campaign && u.march?.to === t.id);
  }
  function hostileAI() {
    // The northern camps send actual reserves to a staging ground. A second order
    // commits troops from that ground against a captured site or the capital.
    // Routine orders must not drain the headquarters. No replacements are created.
    const spare = t => Math.max(0,readyTroops(t).length-(t.id===6 ? 15 : 2));
    const sources = list.filter(t => !t.owned && !t.underAttack && spare(t)>=2);
    if (!sources.length) return;
    const strong = sources.filter(t=>spare(t)>=3);
    const exposed = list.filter((t) => t.owned && t.id !== cap && (!t.site.han || t.id===12 || t.id===13) &&
      g.time > t.lock && !incoming(t, true).length);
    if (exposed.length && g.time >= nextAssault) {
      const dst = exposed.sort((a, b) => Number(!!a.site.han)-Number(!!b.site.han) || garrison(a).length - garrison(b).length)[0];
      const src = sources.sort((a, b) => dist(dst.site, a.site) - dist(dst.site, b.site))[0];
      const reserve = readyTroops(src);
      const group = reserve.slice(0, Math.min(10, spare(src)));
      move(group, src, dst, '反攻');
      nextAssault = g.time + 91;
      report('敌报 · ' + label(src) + '出动 ' + group.length + ' 人反攻' + label(dst));
      return;
    }
    const stage =
      !towns[0].owned && cycle % 2 === 0
        ? towns[0]
        : list.filter((t) => !t.owned).sort((a, b) => garrison(a).length - garrison(b).length)[0];
    cycle++;
    if (!stage || incoming(stage, true).length >= 3 || !strength(stage).room) return;
    const src = strong
      // Keep enough reserves at Shangjun for the nine-man assault and the
      // two sentries even after despatching a reinforcement column.
      .filter((t) => t !== stage && t.training === stage.training && (t.id !== 0 || readyTroops(t).length >= 10))
      .sort((a, b) => dist(a.site, stage.site) - dist(b.site, stage.site))[0];
    if (!src) return;
    const group = readyTroops(src).slice(0, Math.min(3, strength(stage).room));
    move(group, src, stage, '集结');
    report('斥候 · ' + label(src) + '调 ' + group.length + ' 人驰援' + label(stage));
  }
  function strength(t) {
    return rosterFor(t, A, g.enemies);
  }
  function wages() {
    return { ...payroll(A), remaining: Math.max(0, Math.ceil(r.payAt - g.time)) };
  }
  function settlePay() {
    if (g.time + 1e-8 < r.payAt) return;
    const periods = 1 + Math.floor((g.time + 1e-8 - r.payAt) / cycleSeconds);
    r.payAt += periods * cycleSeconds;
    const { men, amount } = payroll(A);
    const salary = periods * g.court.salary;
    r.coins += salary;
    const due = periods * amount,
      paid = Math.min(due, r.coins);
    r.coins -= paid;
    report(
      g.court.rank + '俸禄 +' + salary + ' 钱 · 军饷 ' +
        men +
        ' 人实付 ' +
        paid +
        ' 钱' +
        (due > paid ? '，不足 ' + (due - paid) + ' 钱' : '，余 ' + r.coins + ' 钱'),
      3.2,
    );
  }
  function train(id, kind) {
    const t = towns[id];
    if (!t?.owned || !Object.hasOwn(duration, kind)) return false;
    const s = strength(t);
    if (!s.mixed) return kind===specialty(t.id);
    if (s.mixed && (!s.room || s.qty[kind] >= s.quota[kind])) return false;
    if (t.training !== kind) {
      t.training = kind;
      t.drill = 0;
    }
    return true;
  }
  function drillSeconds(t) {
    return A.training.find((slot) => slot.kind === t.training).period;
  }
  function school(t) {
    const s = strength(t);
    // Only the named commander keeps a place. Ordinary losses refill in this one queue.
    const full = !s.room || (s.absentBoss && s.room===1);
    const paused = t.id === cap ? A.danger : t.underAttack ||
      (!t.owned && (inRange(g.p,t.site,35) || A.allies.some(u=>u.health && inRange(u.pos,t.site,28))));
    const left = Math.max(0, Math.ceil((1 - t.drill) * drillSeconds(t)));
    return {
      ...s,
      full,
      paused,
      left,
      status: s.count>s.limit ? '超编停训' : full ? '满编' : paused ? '交战停训' : kindName[t.training] + ' ' + left + ' 秒',
    };
  }
  function advanceSchool(t, dt) {
    const s = school(t);
    if (s.full) {
      t.drill = 0;
      return;
    }
    if (s.paused) return;
    const kind = nextKind(s, t.training);
    if (!kind) return;
    if (kind !== t.training) {
      t.training = kind;
      t.drill = 0;
    }
    t.drill = Math.min(1, t.drill + dt / drillSeconds(t));
    if (t.drill < 1 - 1e-9) return;
    const a =
      t.id === cap ? A.graduate(kind) : t.owned ? birth(t, kind, { origin: t.id }) : A.enemyRecruit(t, kind);
    if (!a) return;
    t.trained++;
    t.drill = 0;
    t.training = nextKind(strength(t), kind, true) || kind;
    if (t.owned) {
      A.raised++;
      if (!A.combat && inRange(g.p, t.site, 38)) say(label(t) + ' · ' + kindName[kind] + '成军');
    }
  }
  // Migrate previous 30-man border garrisons without changing saved enemy indices.
  function balanceEnemies(){
    for(const t of list){
      if(t.owned)continue;
      const s=strength(t);
      let extra=s.count-s.limit;
      if(extra<=0)continue;
      const pool=g.enemies.filter(u=>u.camp===t.id&&u.health&&regular(u)&&u.kind!=='boss')
        .sort((a,b)=>Number(!!(a.march||a.raid||a.active))-Number(!!(b.march||b.raid||b.active)));
      for(const u of pool){
        if(extra--<=0)break;
        const dst=list.find(q=>!q.owned&&q!==t&&strength(q).room>0);
        if(dst){
          u.camp=dst.id;
          A.equipLocal(u,dst.training);
          A.station(u,dst.site);
        }else{
          u.health=0;u.since=g.time-10;u.mode='dead';u.respawn=0;
          u.march=u.raid=u.target=u.lock=null;delete u.campaign;
          u.active=false;
        }
      }
    }
  }
  // A full roster stops recruitment. Returning soldiers keep their home and pay.
  function redistribute() {
    for (const u of A.allies) {
      if (!u.health || !u.reserve || u.march) continue;
      if (u.following) {delete u.reserve;continue;}
      const original=towns[base(u)];
      if (original?.owned && (u.officer || fits(u,original)) && strength(original).room) {
        delete u.reserve;
        A.station(u,original.site,true);
        continue;
      }
      if(u.officer && u.base===cap)continue;
      const t = list.find((x) => x.owned && fits(u,x) && strength(x).room > 0);
      if (!t) continue;
      delete u.reserve;
      u.base = t.id;
      A.station(u, t.site);
    }
  }
  function birth(t, kind, extra = {}) {
    if (!extra.following && !strength(t).room) return null;
    return A.enlist(kind, V(), { base: t.id, ...extra });
  }
  function mobilize(team,quotedCost) {
    const cost=team.reduce((sum,u)=>sum+followFee(u),0);
    if (cost>quotedCost) return '随行人数增加，请核对新费用';
    if (!pay(cost)) return '随行费不足 · 需 '+cost+' 钱';
    for (const u of team) {
      delete u.returningPay;
      delete u.firstCallPaid;
    }
    return '';
  }
  function returnHome(u) {
    const t=towns[u.origin ?? base(u)];
    const dest=t?.owned ? t : towns[cap];
    const keep=base(u)===dest.id;
    u.base=dest.id;
    A.station(u,dest.site,keep);
    if (!inTown(dest,u) && !inRange(u.pos,u.home,2)) u.returningPay=true;
    else delete u.returningPay;
  }
  function musterTeam(t) {
    const local=t===home();
    return garrison(t).filter(u=>isFree(u,local));
  }
  function followCost(t) {
    return musterTeam(t).reduce((sum,u)=>sum+followFee(u),0);
  }
  function issue(t,quotedCost) {
    if (!t?.owned || towns[t.id] !== t) return '只能召集汉军城池的驻军';
    // Loan troops may rejoin their commander in person, never by remote dispatch.
    const team = musterTeam(t);
    if (!team.length) return '暂无可调驻军';
    const error=mobilize(team,quotedCost);
    if(error)return error;
    for (const a of team) {
      a.following = true;
      a.nextThink = 0;
    }
    A.order = 'follow';
    A.recount();
    return '';
  }
  // Standing patrols are independent from recruitment and transport.
  function staffWatch(t) {
    const team = t.owned ? A.allies : g.enemies;
    const count = t.owned ? watchPosts.length : 2;
    for (let watch = 1; watch <= count; watch++) {
      if (team.some((u) => u.watch === watch && base(u) === t.id)) continue;
      if (!t.owned) {
        const guard = team.findLast(
          (u) =>
            u.camp === t.id &&
            !u.patrol &&
            !u.watch &&
            !u.raid &&
            !u.march &&
            (u.kind === 'spear' || u.kind === 'shield') &&
            u.health,
        );
        if (!guard && !t.underAttack) A.enemyRecruit(t,watch===1?'spear':'shield',watch);
        if (guard) {
          guard.watch = watch;
          guard.beat = watch === 1 ? 1 : 6;
          guard.wake = 0;
        }
      } else if (!t.underAttack) {
        const { kind, start } = watchPosts[watch - 1];
        const { x, z } = watchRoute({ base: t.id, watch })[start];
        A.enlist(kind, V(x, 0, z), { base: t.id, watch, beat: start + 1 });
      }
    }
  }
  function changeSide(t, own) {
    t.owned = own;
    t.training = specialty(t.id);
    t.herbsUntil = 0;
    t.progress = 0;
    t.drill = 0;
    t.lock = g.time + 75;
    t.underAttack = false;
    if (own) {
      r.coins += 120;
      for (const e of g.enemies)
        if (e.health && e.camp === t.id && !e.march && e.kind !== 'boss') {
          if(e.watch){e.health=0;e.since=g.time;e.mode='dead';e.respawn=g.time+60;continue;}
          const target = list
            .filter((x) => !x.owned && strength(x).room)
            .sort((a, b) => dist(a.site, e.pos) - dist(b.site, e.pos))[0];
          if (target) {
            e.camp = target.id;
            e.watch = e.beat = e.lookUntil = undefined;
            e.patrol = null;
            A.equipLocal(e,target.training);
            A.station(e, target.site);
          }
        }
      let returning = 0;
      for (const u of A.allies) {
        if (!u.health || u.campaign || u.march?.to !== t.id) continue;
        if (regular(u) && !u.officer && !fits(u,t)) {
          cancel(u);
          returning++;
        } else if (inRange(u.pos, t.site, u.officer ? 12 : 23)) arrive(u);
      }
      staffWatch(t);
      report('克复' + label(t) + ' · 赏钱 120，四名巡哨到岗' + (returning ? '，异兵种回防 ' + returning + ' 人' : '，校场开训'), 4);
    } else {
      for (const u of A.allies.slice())
        if (base(u) === t.id && !u.march) {
          if (u.watch) {
            A.retire(u);
            continue;
          }
          u.base = cap;
          A.station(u, capital);
        }
      for (const e of g.enemies) if (e.health && e.march?.to === t.id && inRange(e.pos, t.site, 24)) arrive(e);
      for (const e of g.enemies) if (e.camp === t.id && !e.health && (e.watch || e.patrol || e.kind==='boss'))
        e.respawn = Math.max(e.respawn, g.time + (e.kind==='boss' ? 160 : 60));
      redistribute();
      staffWatch(t);
      report(label(t) + '失守 · 敌军占领了校场', 4);
    }
  }
  function updateTown(t, dt) {
    if(g.parley?.active?.town===t)return;
    const site = t.site;
    const hero = !g.dead && inRange(g.p, site, 16);
    let han = 0,
      hostile = 0,
      onPoint = 0,
      invasion = 0;
    for (const u of A.allies)
      if (u.health && inRange(u.pos, site, 23)) {
        han++;
        if (u.march?.mission !== '回銮' && inRange(u.pos, site, 15)) onPoint++;
      }
    for (const u of g.enemies)
      if (u.health) {
        if (inRange(u.pos, site, 23) || (u.camp === t.id && u.kind === 'boss')) hostile++;
        if ((u.camp === t.id || u.march?.to === t.id) && !u.patrol && inRange(u.pos, site, 15)) invasion++;
      }
    const wasUnderAttack = t.underAttack;
    t.underAttack = t.owned ? hostile > 0 || A.underBowFire(t.id) : han > 0 || hero;
    if (t.owned && wasUnderAttack && !t.underAttack) staffWatch(t);
    t.blocked = t.owned ? han + Number(hero) : hostile;
    const fort = g.siege?.gates.find((c) => c.id === t.id);
    if (fort && !t.owned) {
      hostile = g.enemies.filter(
        (e) => e.health && (inside(fort, e.pos) || (e.camp === t.id && e.kind === 'boss')),
      ).length;
      t.blocked = hostile;
      if (fort.mode === 'sealed' || fort.mode === 'breach') t.underAttack = true;
    }
    const pushing = t.owned
      ? invasion && !han && !hero
      : fort?.mode !== 'sealed' && (hero || onPoint > 0) && !hostile;
    t.progress = Math.max(0, t.progress + ((pushing ? 1 : -1.5) * dt) / (t.owned ? 10 : 5));
    if (t.progress >= 1) {
      changeSide(t, !t.owned);
      return;
    }
  }

  function ready(type, office) {
    // District transactions target the selected town. Recheck ownership when paying.
    if (office) return !g.dead && !g.transfer && towns[office.id] === office && office.owned;
    const n = r.npc;
    return (
      !!n &&
      !g.dead &&
      !g.transfer &&
      n.kind === type &&
      n.site.id === home()?.id &&
      inRange(n, g.p, n.reach) &&
      !g.ride
    );
  }
  function pay(price) {
    if (r.coins < price) return false;
    r.coins -= price;
    return true;
  }
  function buy(count = 1, office) {
    if (!ready('merchant', office)) return '请到市贾跟前购买';
    if (![1, 3].includes(count) || r.food + count > 12) return '粮袋最多装十二份';
    if (!pay(grainPrice * count)) return '钱不足';
    r.food += count;
    return '';
  }
  // The map and the clinic share the same physical city limits.
  const cityWalls = new Map(plans.map(c=>[c.id,c]));
  // Provincial seats use the four gates in provinces.js, including the corners.
  const provincial = new Set(seats.map(s=>s.id));
  function withinPost(t,p,pad=0) {
    return provincial.has(t.id)
      ? Math.abs(p.x-t.site.x)<=20+pad && Math.abs(p.z-t.site.z)<=19+pad
      : inRange(p,t.site,18);
  }
  function inTown(t,u) {
    const walls = cityWalls.get(t.id);
    return walls ? inside(walls, u.pos, 2) : withinPost(t,u.pos,2);
  }
  function otherTroops(t,soldiers,{hideHanWatch=false}={}) {
    const counted = new Set(soldiers);
    const extra = u=>u.health && !counted.has(u) && inTown(t,u);
    const han = A.allies.filter(u=>!(hideHanWatch && u.watch) && extra(u)), foes = g.enemies.filter(extra);
    const counts = new Map();
    for (const u of [...han,...foes]) {
      const key = u.following ? '随军' : (u.enemy ? '敌' : '汉') +
        (u.watch || u.patrol ? '巡哨' : u.march ? '行军' : u.officer || u.kind==='boss' || u.courtGeneral ? '将领' : u.elite ? '御林军' : kindName[u.kind]);
      counts.set(key,(counts.get(key)||0)+1);
    }
    return {han:han.length,enemy:foes.length,groups:counts.size,details:[...counts].map(([name,n])=>name+' '+n+' 人').join('　')};
  }
  function localWound(t, u) {
    return u.health && u.health < u.maxHP && !u.dueling && inTown(t,u);
  }
  function resting(u) {
    return (
      !u.active &&
      !u.target &&
      !u.lock &&
      u.stun <= g.time &&
      u.cool <= g.time &&
      (u.struck < 0 || u.struck + 2 <= g.time)
    );
  }
  const suspended = (t) => !t.owned || (t.id === cap ? A.danger : t.underAttack);
  function clinic(t) {
    const paused = suspended(t);
    const seconds = Math.max(0, Math.ceil(t.herbsUntil - g.time));
    let followers = 0, injured = 0,
      patients = 0;
    if (t.owned)
      for (const u of A.allies)
        if (localWound(t, u)) {
          injured++;
          if (u.following) followers++;
          if (!paused && resting(u)) patients++;
        }
    const cost = injured ? medicine.cost + (injured - 1) * medicine.extra : 0;
    return { seconds, patients, injured, followers, cost, paused };
  }
  function boostClinic(office, quotedCost) {
    if (!ready('doctor', office)) return '请到本城军医跟前';
    const t = office || home(),
      state = clinic(t);
    if (state.seconds) return '本城正在加急救治';
    if (state.paused) return '城内交战，暂缓救治';
    if (!state.injured) return '本城暂无伤兵，无需添药';
    if (quotedCost !== undefined && state.cost > quotedCost) return '伤兵增多，请核对新药费';
    if (!pay(state.cost)) return '钱不足';
    t.herbsUntil = g.time + medicine.duration;
    return '';
  }
  // Half-second beats come from the saved game clock. Ordinary care uses
  // every fourth beat. Reloading cannot replay a beat or award offline HP.
  function tendWounds(pulse) {
    for (const t of list) {
      if (t.owned) {
        if (suspended(t) || (pulse % 4 && t.herbsUntil < pulse / 2)) continue;
        for (const u of A.allies) if (localWound(t,u) && resting(u)) u.health=Math.min(u.maxHP,u.health+1);
      } else if (!t.underAttack) {
        // Watches reset independently after withdrawal. Never refill fallen line troops.
        const withdrawn = !inRange(g.p,t.site,35) && !A.allies.some(u=>u.health && inRange(u.pos,t.site,28));
        for (const u of g.enemies) {
          if (!u.health || u.health>=u.maxHP || u.dueling || !resting(u)) continue;
          if (withdrawn && (u.watch || u.patrol) && u.camp===t.id && !inRange(u.pos,g.p,35))
            u.health=Math.min(u.maxHP,u.health+5);
          else if (!(pulse%4) && inTown(t,u)) u.health=Math.min(u.maxHP,u.health+1);
        }
      }
    }
  }
  function supplyColumn() {
    const dt=Math.max(0,g.time-lastRationCheck);
    lastRationCheck=g.time;
    if (!r.food || !A.followers) return;
    r.rationLeft=Math.max(0,r.rationLeft-dt);
    if (r.rationLeft>1e-8 || A.rationSeconds) return;
    const team=A.allies.filter(u=>u.health && u.following && !u.dueling);
    if (!team.length) return;
    distribute(team,true);
  }
  function distribute(soldiers,automatic) {
    r.food--;
    r.rationLeft=rationPeriod;
    lastRationCheck=g.time;
    A.feed(soldiers);
    say((automatic?'随军自动分粮':'分粮给 '+soldiers.length+' 人')+
      ' · 生命上限与攻击力 +10% · 余粮 '+r.food+' 份',3);
  }
  function eat() {
    if (g.dead || g.transfer) return '此时不能补给';
    if (!r.food) return '军粮已尽，请向市贾补给';
    if (A.rationSeconds) return '军粮尚有效 · 剩余 ' + A.rationSeconds + ' 秒';
    const soldiers = A.allies.filter(u=>u.health && !u.reserve && !u.dueling &&
      (u.following || inRange(u.pos,g.p,26)));
    if (!soldiers.length) return '无随军或附近友军，无需分粮';
    distribute(soldiers,false);
    return '';
  }
  function recruit(kind, office) {
    if (!ready('recruiter', office) || !Object.hasOwn(prices, kind)) return '请到当地军吏跟前';
    const town = office || home();
    if (town.id !== cap && kind !== specialty(town.id)) return '本城只招募' + kindName[town.training];
    if (!strength(town).room) return '本城已满编';
    if (r.coins < prices[kind]) return '钱不足';
    const u = birth(town, kind, { contract: true, firstCallPaid: true });
    if (!u) return '编制已满';
    pay(prices[kind]);
    return '';
  }
  // The saved simulation clock includes time spent on the map, never time offline.
  const recoverySeconds=180;
  function patient(name){
    return r.hired.get(name)||A.allies.find(u=>u.courtGeneral&&u.commander===name);
  }
  function medicalRoll(){
    return A.allies.filter(u=>(u.officer||u.courtGeneral)&&!u.health);
  }
  function careTime(u){
    const seconds=Math.max(0,Math.ceil(u.respawn-g.time));
    return Math.floor(seconds/60)+'分'+String(seconds%60).padStart(2,'0')+'秒';
  }
  function admit(u){
    if(u.campaign && u.commander && officers.some(o=>o.name===u.commander) && !patient(u.commander)){
      delete u.campaign;
      u.courtGeneral=true;
    }
    if(!u.officer&&!u.courtGeneral)return;
    u.respawn=g.time+recoverySeconds;
    u.base=cap;
    delete u.reserve;
    u.active=false;
    if(g.waypoint?.officer===u.commander)g.waypoint=null;
    report(u.commander+'重伤，送回长安休养 3 分钟',4);
  }
  function recover(u){
    if(!u.respawn)u.respawn=u.since+recoverySeconds;
    if(g.time<u.respawn||u.dueling)return;
    const free=strength(towns[cap]).room;
    Object.assign(u,{base:cap,mode:'idle',since:g.time,health:u.maxHP,respawn:0,active:false,
      speed:0,following:false,alert:false,guards:0,lock:null,target:null,march:null,fieldPost:null,
      cool:0,stun:0,struck:-1,retreat:0,avoid:0,detour:null,destination:null,dueling:false});
    if(u.officer&&!free)u.reserve=true;
    else delete u.reserve;
    u.vel.set(0,0,0);u.velocity.set(0,0,0);
    A.station(u,capital);
    u.pos.copy(u.home);u.slot.copy(u.home);
    A.recount();
    report(u.commander+'伤愈，已在长安'+(u.courtGeneral?'待聘':u.reserve?'候补，可调遣':'归队'),4);
  }
  function courtPost(u){
    if(!u?.health||!u.commander||patient(u.commander)||!officers.some(o=>o.name===u.commander))return false;
    delete u.campaign;
    u.courtGeneral=true;
    u.base=cap;
    u.march=null;
    A.station(u,capital);
    u.pos.copy(u.home);u.slot.copy(u.home);
    report(u.commander+'已回长安，可向军吏延请');
    return true;
  }
  function roster() {
    return officers.filter((o) => g.history.bc <= o.first || r.hired.has(o.name));
  }
  function eligible(o) {
    return roster().includes(o) && !r.hired.has(o.name) && patient(o.name)?.health!==0;
  }
  function hire(name, office) {
    const o = officers.find((e) => e.name === name);
    if (!ready('recruiter', office)) return '请到当地军吏跟前';
    const court=patient(name);
    if(court&&!court.health)return name+'正在长安休养 · '+careTime(court);
    if (!o || !eligible(o)) return '本年无法延请此将';
    if (r.coins < o.cost) return '钱不足';
    const u = birth(office || home(), o.kind, { officer: true, commander: o.name, following: true });
    if (!u) return '编制已满';
    pay(o.cost);
    if(court?.courtGeneral)A.retire(court);
    r.hired.set(o.name, u);
    for(const c of r.campaigns.active())if(c.leader===name&&c.lead)A.detachGeneral(c.lead,name);
    A.order = 'follow';
    A.recount();
    return '';
  }
  function trackOfficer(name) {
    if (typeof name !== 'string') return null;
    if (g.waypoint?.officer === name) {
      g.waypoint = null;
      return null;
    }
    const u = r.hired.get(name);
    if (!u?.health) return null;
    // Read the live position even between strategy ticks and while paused.
    g.waypoint = {
      officer: name,
      name,
      get x() {
        return u.pos.x;
      },
      get z() {
        return u.pos.z;
      },
    };
    return g.waypoint;
  }
  // An officer has one independent order. Neither the player's waypoint nor
  // the orders of the remaining column are used as his destination.
  function officerGoal(u) {
    if (!u?.health || !u.officer) return null;
    const t = towns[u.march?.to];
    if (t) return { x: t.site.x, z: t.site.z, name: label(t) };
    const p = u.fieldPost || u.march?.points.at(-1);
    return p ? { x: p.x, z: p.z, name: '指定地点' } : null;
  }
  function duty(u) {
    if(!u?.health)return u?.officer||u?.courtGeneral?'长安休养 · '+careTime(u):'阵亡';
    if(u.reserve&&u.base===cap&&!u.march&&!u.following)return '长安候补';
    if (u.dueling) return '决斗中';
    if (u.active || u.lock) return '交战';
    if (u.following) return '随行';
    if (u.fieldPost) return '驻守野外';
    const t = towns[u.march?.to];
    if (t) return (t.owned ? '调往' : '进攻') + label(t);
    if (u.march) return '前往驻点';
    return (inRange(u.pos, u.home, 1) ? '驻守' : '回防') + label(towns[base(u)]);
  }
  function orderOfficer(name, order) {
    const u = r.hired.get(name);
    if(u?.officer && !u.health)return name+' · '+duty(u);
    if (!u?.officer || !u.health || !A.allies.includes(u)) return '此将已不在军中';
    if (u.dueling) return name + '正在决斗，交锋结束后可调遣';
    if (!order || typeof order !== 'object') return '请指定目的地';
    const follow = order.follow === true;
    const town = points.find((p) => p.id === order.town);
    const t = town && towns[town.id];
    let trip = null,
      message;
    if (follow) {
      if (u.following) return name + '已在随行';
      const error=mobilize([u]);
      if(error)return error;
      message = '已召' + name + '归队随行 · 随行费 '+followFee(u)+' 钱';
    } else {
      const { x, z } = order;
      if (
        !t &&
        (order.town !== undefined ||
          !Number.isFinite(x) ||
          !Number.isFinite(z) ||
          Math.abs(x) > bounds.x - 1 ||
          z < bounds.north + 1 ||
          z > bounds.south - 1)
      )
        return '请选择舆图内的目的地';
      if (t?.owned && base(u) !== t.id && !strength(t).room && u.march?.to !== t.id) return label(t) + '已满编';
      if (t && u.march?.to === t.id) return name + '已在前往' + label(t) + '的路上';
      if (t && base(u) === t.id && !u.march && !u.fieldPost && !u.following && t.owned)
        return name + '已受命驻守' + label(t);
      // Validate and plan before replacing the current order.
      const path = A.officerPath(u, t, { x, z });
      if (!path.length) return '此处难以通行，请另选附近空地';
      trip = {
        from: base(u),
        to: t?.id ?? null,
        mission: t ? '调将' : '驻点',
        points: path,
        index: 0,
        when: g.time,
      };
      message = t ? name + '奉命' + (t.owned ? '进驻' : '进攻') + label(t) : name + '奉命前往指定地点驻守';
    }
    // If the original city has fallen while he was away, keep a valid fallback.
    if (!towns[base(u)].owned) {
      u.base = cap;
      A.station(u, capital);
    }
    if (u.following && !follow && t) u.returningPay=true;
    u.march = trip;
    if (follow || t?.id===base(u)) delete u.reserve;
    u.following = follow;
    u.fieldPost = u.target = u.destination = null;
    u.wake = u.nextThink = u.retreat = 0;
    if (follow && A.order === 'hold') A.order = 'follow';
    A.recount();
    report(message);
    return '';
  }
  function tactics(a) {
    for (const u of r.hired.values())
      if (
        u.health &&
        inRange(u.pos, a.pos, 24) &&
        (a.kind === u.kind || (['shield', 'spear'].includes(a.kind) && ['shield', 'spear'].includes(u.kind)))
      )
        return 0.22;
    return 0;
  }
  function chooseTarget() {
    const site = g.waypoint?.site;
    return (
      (site && towns[site.id] && !towns[site.id].owned ? towns[site.id] : null) || list.find((t) => !t.owned)
    );
  }
  function launch(id, delivered = false) {
    const t = towns[id];
    if (r.expedition || !t || t.owned || g.history.ended || (!delivered && !g.court.canAttend())) return false;
    const group = [
      'horse',
      'shield',
      'shield',
      'spear',
      'spear',
      'spear',
      'bow',
      'bow',
      'shield',
      'horse',
      'horse',
      'horse',
    ]
      .map((kind, i) => A.enlist(kind, escortPost(i), { elite: true, commander: '御林军' }))
      .filter(Boolean);
    if (group.length !== 12) {
      for (const u of group) A.retire(u);
      return false;
    }
    r.expedition = { group, target: t, secured: false, returning: false };
    move(group, towns[cap], t, '护驾');
    r.imperialLead = group[0];
    g.waypoint = { site: t.site, name: label(t), x: t.site.x, z: t.site.z };
    report('天子出长安 · 御林军进发' + label(t));
    return true;
  }
  function returnToCapital(reason = g.history.ended ? '奉诏班师' : '亲征期满') {
    const ex = r.expedition;
    if (!ex || ex.returning) return false;
    const survivors = ex.group.filter((u) => u.health);
    if (!survivors.length) {
      withdraw();
      report('亲征失利 · 宿卫尽殁');
      return false;
    }
    ex.returning = true;
    move(survivors, ex.target, towns[cap], '回銮');
    report(reason + ' · 御驾回銮，宿卫护送天子返回长安', 3.5);
    return true;
  }
  function withdraw() {
    if (!r.expedition) return;
    for (const u of r.expedition.group) A.retire(u);
    r.expedition = null;
    r.imperialLead = null;
  }
  function step() {
    const tracked = g.waypoint?.officer;
    if (tracked && !r.hired.get(tracked)?.health) g.waypoint = null;
    // Settle arrivals before a payday, including the exact frame of entry.
    for (const u of A.allies) if (u.returningPay && !u.march && !u.following &&
        (!u.health || inTown(towns[base(u)],u) || inRange(u.pos,u.home,2))) delete u.returningPay;
    supplyColumn();
    settlePay();
    if (g.time < nextPing) return;
    nextPing = g.time + 0.15;
    const dt = Math.min(0.35, g.time - last);
    const pulse = Math.floor(g.time * 2);
    const due = pulse === Math.floor(last * 2) + 1;
    last = g.time;
    for (const t of list) if (t.id !== cap) updateTown(t, dt);
    if (A.allies.some((u) => u.reserve && u.health)) redistribute();
    for (const t of list) if(g.parley?.active?.town!==t) advanceSchool(t, dt);
    r.campaigns.step();
    if (due) tendWounds(pulse);
    if (!g.parley?.active && g.time >= nextCouncil) {
      nextCouncil = g.time + 38;
      for (const t of list) if (t.id !== cap) staffWatch(t);
      hostileAI();
    }
    for (let i = A.allies.length - 1; i >= 0; i--) {
      const a = A.allies[i];
      if (!a.aux || a.health) continue;
      if(a.officer||a.courtGeneral){recover(a);continue;}
      if(g.time-a.since<4.5)continue;
      if (a.watch && (g.time - a.since < 60 || towns[a.base].underAttack)) continue;
      const replace = a.watch && towns[a.base];
      A.retire(a);
      if (replace?.owned) staffWatch(replace);
    }
    if (r.expedition) {
      const ex = r.expedition;
      r.imperialLead = escortLead(ex.group);
      if (!r.imperialLead) {
        withdraw();
        report('亲征失利 · 宿卫尽殁');
        return;
      }
      if (ex.returning) {
        // Early arrivals hold inside the walls until every surviving guard is home.
        if (ex.group.every((u) => !u.health || inRange(u.pos, capital, 8))) {
          withdraw();
          report('御驾已抵长安 · 御林军归建');
        }
      } else if (ex.target.owned) {
        ex.secured = true;
        returnToCapital('亲征告捷');
      } else if (r.imperialLead.health <= r.imperialLead.maxHP / 4) returnToCapital('御前告急');
    }
  }
  // Only new seats get their founding troops on migration. Empty posts in a
  // current save stay empty, including when their former troops are marching.
  function seedGarrisons(first = 0) {
    for (let i = first; i < ledger.length; i++) {
      const t = ledger[i];
      if (!t.site.initial || !t.owned) continue;
      const existing = A.allies.filter(u => u.base === t.id && regular(u)).length;
      for (let n = existing; n < t.site.initial; n++)
        if (!birth(t, t.training, { origin: t.id })) break;
    }
  }
  // Only fresh campaigns and full army resets get the starting officers.
  function establishPosts(){
    r.hired.clear();
    for (const u of A.allies) if (u.officer) r.hired.set(u.commander, u);
    for (const t of list) if (t.id !== cap) staffWatch(t);
    for(const o of officers){
      if(o.post===undefined || r.hired.has(o.name))continue;
      const town=towns[o.post];
      if(!town?.owned)continue;
      const u=birth(town,o.kind,{officer:true,commander:o.name,following:false});
      if(u)r.hired.set(o.name,u);
    }
    seedGarrisons();
    equipNewEnemies();
  }
  A.frontier();
  r.campaigns=createCampaigns(g,r,report);
  establishPosts();
  return r;
}
