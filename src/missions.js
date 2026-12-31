// Locations below are stage directions for the fictional campaign, not historical claims.
import { capital, camps, landmarks } from './world.js';
import { V } from './land.js';
const [longxi, wine, yumen] = landmarks;
const shanggu = landmarks.find(s=>s.name==='上谷');
const [north, hills, mayi, river, desert, west] = camps;
const point = (site, dx, dz, name, model, prompt, line, seconds = 1) => ({
  x: site.x + dx,
  z: site.z + dz,
  name,
  model,
  prompt,
  line,
  seconds,
  kind: 'duty',
  h: 2.32,
});
const watch = (site, dx, dz, name) => ({
  ...point(site, dx, dz, name, 'stake', '伏察敌阵', '在望桩旁停留三秒，查明驻军。离开望桩将中断侦察。', 3),
  scout: site,
});
const fire = (site, dx, dz, name) =>
  point(site, dx, dz, name, 'fire', '引燃烽火', '燧卒 · 火起为号。日后带伤兵靠近火台，我们会替他们疗伤。', 1.8);
const flag = (site, dx, dz, name) =>
  point(site, dx, dz, name, 'flag', '集结立旗', '军候 · 须有三名随军在旗旁十二米内列阵，守住三秒。', 3);
const gate = (dx, dz, n) =>
  point(wine, dx, dz, '试马旗 ' + n + '/3', 'gate', '', '骑马依次穿过三对红旗，过旗时保持奔跑。');
const rescue = [
  point(west, 4, 41, '伤卒 · 韩安', 'hurt', '包扎韩安', '韩安 · 箭擦过了肩，替我扎紧些，我还能走。', 1.45),
  point(west, 8, 39, '伤卒 · 赵平', 'hurt', '扶起赵平', '赵平 · 盾丢在沙里了……搭把手，让我站起来。', 1.15),
  point(west, 11, 43, '伤卒 · 石生', 'hurt', '喂石生饮水', '石生 · 只求一口水。往东走，酒泉有军医。', 1.35),
];
const doctor = point(
  wine,
  -4,
  5,
  '酒泉 · 医帐',
  'doctor',
  '安置为驿卒',
  '军医 · 让他们守在医帐，以后可照料过往伤兵。',
);
const captain = point(
  wine,
  3,
  5,
  '酒泉 · 军候',
  'guard',
  '编入随军',
  '军候 · 三人愿重披甲衣。带上他们，回防时归长安。',
);
const pausePoint = point(
  wine,
  -22,
  -7,
  '掉队的伤卒',
  'hurt',
  '替韩安换药',
  '韩安 · 伤口又渗血了。替我换下布条，再走一程。',
  2,
);
const depot = point(river, 6, 31, '朔方 · 暗仓', 'crate', '存入一份军粮', '藏粮于此，往后可为过路将士疗伤。');

const routes = {
  138: [
    [
      point(
        longxi,
        -6,
        5,
        '陇西 · 马厩',
        'crate',
        '核对马印',
        '驿丞 · 马簿里少记了一匹驮马。查过鞍袋，再找使团交割。',
      ),
      point(
        longxi,
        5,
        -3,
        '陇西 · 使者',
        'clerk',
        '交还驿马簿',
        '使者 · 有了马印，沿途亭障才肯换马。请把木简交给我。',
      ),
    ],
  ],
  133: [
    [watch(mayi, -9, 32, '马邑 · 望桩')],
    [point(capital, 3, 4, '长安 · 军吏', 'guard', '呈报敌情', '军吏 · 敌军是否仍在城下？')],
  ],
  129: [
    [
      point(shanggu, -5, 4, '上谷 · 柴堆', 'crate', '取干柴', '燧卒 · 北台的柴全湿了，取一捆干柴来。'),
      fire(shanggu, 6, -5, '上谷 · 北台'),
    ],
  ],
  127: [[flag(river, -6, 30, '朔方 · 戍旗')]],
  123: [[flag(north, 5, 26, '上郡 · 巡防旗')]],
  121: [
    [watch(hills, 15, 18, '祁连 · 望桩')],
    [point(wine, 5, 3, '酒泉 · 候骑', 'guard', '交付军报', '候骑 · 山口还有多少兵马？我带信回营。')],
  ],
  119: [[flag(desert, -6, 22, '漠北 · 军旗')]],
  117: [
    [point(capital, 3, 4, '长安 · 旧部', 'guard', '交还旧旗', '老卒 · 旗留下吧。再去擂一遍战鼓，送将军一程。')],
  ],
  110: [[fire(north, -8, 28, '上郡 · 西燧'), fire(north, 9, 29, '上郡 · 东燧')]],
  107: [
    [
      point(
        wine,
        5,
        4,
        '酒泉 · 粮垛',
        'crate',
        '核验封泥',
        '封泥有裂痕。开仓清点，带巡防簿去玉门点火报平安。',
        1.8,
      ),
    ],
    [fire(yumen, 5, 4, '玉门 · 前燧')],
  ],
  104: [
    [
      point(
        capital,
        3,
        4,
        '长安 · 太史吏',
        'clerk',
        '领取历书',
        '太史吏 · 岁首改在正月。请揭下陇西驿旁的旧历。',
      ),
    ],
    [
      point(longxi, 4, 5, '陇西 · 历榜', 'board', '揭下旧历', '榜上还是旧年的历日。'),
      point(longxi, 4, 5, '陇西 · 历榜', 'blank', '张贴新历', '压住卷角，将新历钉在木榜上。', 1.4),
    ],
  ],
  101: [[gate(-11, 17, 1), gate(0, 17, 2), gate(11, 17, 3)]],
  100: [
    [
      point(
        river,
        -9,
        32,
        '朔方 · 遗粮',
        'crate',
        '收拾散落粮袋',
        '收拾一袋遗粮，带去东侧暗仓，可省下随身的军粮。',
        2.6,
      ),
      depot,
    ],
  ],
  99: [rescue, [doctor, captain]],
  91: [
    [point(capital, 4, 5, '长安 · 伤民', 'patient', '询问伤势', '伤民 · 家里人走散了。能替我从井里打些水吗？')],
    [
      point(
        capital,
        4,
        5,
        '长安 · 伤民',
        'patient',
        '给伤民送水',
        '伤民 · 多谢。这壶水够我们撑到明早了。',
        1.4,
      ),
    ],
  ],
};
export const newField = () => ({ phase: 0, mask: 0, road: 0, dressed: false, choice: 0, intel: null });
export function validField(f, bc, steps, done) {
  if (f === undefined) return true; // pre-5.4 saves
  const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  if (
    !f ||
    !int(f.mask, 7) ||
    !int(f.choice, 2) ||
    typeof f.dressed !== 'boolean' ||
    !Number.isFinite(f.road) ||
    f.road < 0 ||
    f.road > 1 ||
    !int(f.phase, done ? 0 : bc === 91 && steps === 1 ? 1 : Math.max(0, (routes[bc]?.[steps]?.length || 1) - 1))
  )
    return false;
  if (
    f.intel !== null &&
    (![121, 133].includes(bc) ||
      !Array.isArray(f.intel) ||
      f.intel.length !== 3 ||
      !f.intel.every((n) => int(n, 500)))
  )
    return false;
  if (bc !== 99) return !f.mask && !f.road && !f.choice && !f.dressed;
  return (
    !f.phase &&
    (steps ? f.mask === 7 : f.mask !== 7 && !f.road) &&
    (f.dressed ? f.road >= 0.5 : f.road <= 0.5) &&
    (done ? f.road === 1 && !!f.choice : !f.choice)
  );
}
const count = (f) => rescue.filter((_, i) => f.mask & (1 << i)).length;
const intel = (f) =>
  f.intel ? '步卒 ' + f.intel[0] + ' · 弓手 ' + f.intel[1] + ' · 骑兵 ' + f.intel[2] : '沿途军情已录';
export function outcome(entry) {
  if (!entry.done || !entry.field) return '';
  const f = entry.field;
  switch (entry.bc) {
    case 99:
      return f.choice === 1 ? '三名归卒留守酒泉医帐，替经过的同袍疗伤。' : '三名归卒编入随军，回防时归长安。';
    case 133:
    case 121:
      return '已交军报 · ' + intel(f);
    case 129:
    case 110:
    case 107:
      return '烽火已燃。带伤兵靠近火台，可就地疗伤。';
    case 100:
      return '暗仓已备好，附近的伤兵可以休整。';
    case 104:
      return '陇西驿已挂出新历。';
    case 91:
      return '伤民已饮水起身，在长安街边歇脚。';
    case 127:
    case 119:
      return '军旗立起，部众可在旗下休整疗伤。';
    case 101:
      return '三道试马旗全部通过，酒泉验马完毕。';
    default:
      return '';
  }
}
// Each man takes a separate line from his actual rescue spot to the dressing stop and then to camp.
function position(i, t) {
  const a = rescue[i],
    b = { x: pausePoint.x + i * 1.2, z: pausePoint.z - i * 1.35 },
    c = { x: doctor.x + 1.6 + i * 1.38, z: doctor.z - 2.3 + (i === 1 ? 0.6 : 0) };
  const [from, to, u] = t < 0.5 ? [a, b, t * 2] : [b, c, t * 2 - 1];
  return {
    variant: i,
    x: from.x + (to.x - from.x) * u,
    z: from.z + (to.z - from.z) * u,
    yaw: Math.atan2(to.x - from.x, to.z - from.z),
  };
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function createField(g, h, things, notify, complete) {
  let job = null,
    lastAid = 0,
    nearby = false,
    walking = false;
  const entry = () => h.entry;
  const peers = (p) => g.army.allies.filter((u) => u.following && u.health && dist(u.pos, p) < 12).length;
  const waiting = (f) => f.road === 0.5 && !f.dressed;
  function setPoint(p, text, line) {
    const a = h.objective;
    if (g.waypoint?.duty) Object.assign(g.waypoint, { x: p.x, z: p.z, name: p.name });
    a.point = p;
    a.text = text;
    a.line = line || p.line;
  }
  function update() {
    const a = h.objective,
      { bc, steps, field: f } = entry();
    job = null;
    walking = false;
    nearby = false;
    h.work = null;
    h.revision++;
    if (!a) return;
    if (a.type === 'drum' || (a.type === 'well' && !f.phase)) {
      const o = things.find((t) => t.kind === a.type);
      if (o)
        setPoint(
          { x: o.x, z: o.z, name: a.type === 'drum' ? '长安 · 战鼓' : '长安 · 水井' },
          a.text,
          '下马后靠近，按 E 交互。',
        );
      return;
    }
    const seq = routes[bc]?.[steps];
    if (!seq) return;
    const p = seq[bc === 91 ? 0 : f.phase];
    if (bc === 99) {
      if (!steps) {
        const next = rescue.find((_, i) => !(f.mask & (1 << i)));
        setPoint(
          next,
          '敦煌南门外 · E 救治 ' + count(f) + '/3',
          '在南门外东侧找到三名伤卒，靠近分别按 E 施救。可骑马操作。',
        );
      } else if (waiting(f)) setPoint(pausePoint, '护送中断 · E 换药');
      else if (f.road < 1) escort();
      else setPoint(doctor, '酒泉 · 选择安置去处', '交给军医留守疗伤，或找军候编入随军。');
    } else if (bc === 100 && !f.phase && g.realm?.food) {
      setPoint(depot, '朔方 · 存粮或拾遗粮', '在暗仓按 E 消耗一份军粮，或先去西侧散袋收拾遗粮。');
    } else if (bc === 101) setPoint(p, '酒泉 · 骑马冲过 ' + p.name);
    else if (bc === 123)
      setPoint(p, '上郡 · 破敌或占领后验旗', '在上郡附近击败敌人。若已占领，靠近巡防旗按 E 巡查。');
    else if (a.type === 'escort') setPoint(p, p.name + ' · 集结三人');
    else setPoint(p, p.name + ' · ' + p.prompt, p.line + (steps && f.intel ? '　' + intel(f) : ''));
  }
  function escort() {
    const f = entry().field,
      m = position(1, f.road);
    m.name = '归卒队伍';
    walking = !g.dead && dist(g.p, m) < 13;
    setPoint(
      m,
      (walking ? '护送至酒泉 ' : '回到归卒身边 ') + Math.floor(f.road * 100) + '%',
      '随三名归卒向东撤往酒泉。离队超过十三米，他们会原地等候。',
    );
  }
  function targets() {
    const a = h.objective;
    if (!a?.point) return [];
    const { bc, steps, field: f } = entry();
    if (bc === 99) {
      if (!steps) return rescue.filter((_, i) => !(f.mask & (1 << i)));
      return waiting(f) ? [pausePoint] : f.road === 1 ? [doctor, captain] : [];
    }
    if (bc === 100 && !f.phase) return [routes[100][0][0], depot];
    return a.point.kind === 'duty' ? [a.point] : [];
  }
  function contact() {
    let best = null,
      d = 3.15;
    for (const p of targets()) {
      const gap = dist(g.p, p);
      if (!p.prompt || gap > d) continue;
      best = p;
      d = gap;
    }
    return best;
  }
  function begin(p) {
    if (job || !targets().includes(p)) return;
    const { bc, field: f } = entry();
    if (bc === 123 && !g.realm.towns[0].owned) return notify('上郡仍在敌手 · 请在附近击败一名敌军');
    if (p === depot && !f.phase && !g.realm.food) {
      update();
      return notify('军粮不足 · 先去西侧收拾遗粮');
    }
    if (h.objective.type === 'escort' && peers(p) < 3)
      return notify('旗旁随军 ' + peers(p) + '/3 · 等候队友或召集援兵');
    job = { p, elapsed: 0 };
    h.work = { p, progress: 0 };
    h.revision++;
  }
  function settle() {
    if(g.realm.strength(g.realm.towns.capital).room<3)return false;
    const recruits = [];
    for (const [i, kind] of ['spear', 'shield', 'bow'].entries()) {
      const u = g.army.enlist(kind, V(), { base: 'capital', following: true });
      if (!u) {
        for (const v of recruits) g.army.retire(v);
        return false;
      }
      const p = position(i, 1);
      u.pos.set(p.x, 0, p.z);
      u.slot.copy(u.pos);
      recruits.push(u);
    }
    g.army.order = 'follow';
    g.army.recount();
    return true;
  }
  function finish(p) {
    const { bc, steps, field: f } = entry();
    if (p.scout) {
      const troops = g.enemies.filter((u) => u.health > 0 && dist(u.pos, p.scout) < 45);
      const n = (kind) => troops.filter((u) => u.kind === kind).length;
      f.intel = [troops.length - n('horse') - n('bow'), n('bow'), n('horse')];
      g.realm.report(p.scout.name + '军情 · ' + intel(f));
    }
    if (bc === 99) {
      if (!steps) {
        f.mask |= 1 << rescue.indexOf(p);
        if (f.mask !== 7) {
          update();
          return notify(p.name.slice(-2) + '已起身 · 还差 ' + (3 - count(f)) + ' 人');
        }
      } else if (p === pausePoint) {
        f.dressed = true;
        update();
        return notify('韩安 · 多谢，前面就是酒泉了。');
      } else {
        if (p === captain && !settle()) {
          update();
          return notify('随军员额不足 · 可在医帐安置三人');
        }
        f.choice = p === doctor ? 1 : 2;
      }
    } else if (bc === 100 && p === depot) {
      if (!f.phase) {
        if (!g.realm.food) {
          update();
          return notify('军粮不足，请去西侧收拾遗粮');
        }
        g.realm.food--;
      }
    } else if (bc !== 91 && f.phase + 1 < routes[bc][steps].length) {
      f.phase++;
      update();
      return notify(h.objective.text);
    }
    complete();
    if (p.scout) notify(intel(f) + ' · ' + h.objective.text, 3.2);
  }
  function water() {
    if (entry().bc !== 91 || entry().steps !== 1 || entry().field.phase) return;
    entry().field.phase = 1;
    update();
  }
  function tick(dt) {
    const a = h.objective,
      { bc, steps, field: f } = entry();
    if (g.time >= lastAid) {
      lastAid = g.time + 2;
      const posts = traces().filter((p) => p.aid);
      if (posts.length)
        for (const u of g.army.allies)
          if (u.health > 0 && u.health < u.maxHP && posts.some((p) => dist(p, u.pos) < 11))
            u.health = Math.min(u.maxHP, u.health + 5);
    }
    if (!a) return;
    if (job) {
      const { p } = job;
      if (
        g.dead ||
        g.transfer ||
        g.attack ||
        g.duel?.state ||
        dist(g.p, p) > 3.4 ||
        (a.type === 'escort' && peers(p) < 3)
      ) {
        job = h.work = null;
        notify('行动中断 · 靠近后按 E 重试');
        return;
      }
      job.elapsed += dt;
      h.work.progress = Math.min(1, job.elapsed / p.seconds);
      if (h.work.progress >= 1) {
        job = h.work = null;
        finish(p);
      }
      return;
    }
    if (g.dead || g.transfer) return;
    if (bc === 99 && steps === 1 && f.road < 1 && !waiting(f)) {
      const prior = walking;
      walking = dist(g.p, position(1, f.road)) < 13;
      if (walking) f.road = Math.min(f.dressed ? 1 : 0.5, f.road + dt / 16);
      if (waiting(f) || f.road === 1) {
        update();
        notify(h.objective.line, 4);
      } else if (prior !== walking || walking) {
        escort();
        if (prior && !walking) notify('归卒停步等候 · 请返回队伍身边');
      }
    } else if (bc === 101 && g.ride && g.speed > 3 && dist(a.point, g.p) < 2.5) {
      finish(a.point);
    } else if (!nearby && a.point && dist(a.point, g.p) < 15) {
      nearby = true;
      notify(a.line, 3.4);
    }
  }
  // World changes are reconstructed from the ledger rather than spawned on load.
  function traces() {
    const out = [];
    for (const e of h.record) {
      if (!e.field || e.closed) continue;
      const { bc, field: f } = e;
      if (bc === 99) {
        if (e.done && f.choice === 2) continue;
        for (let i = 0; i < 3; i++) {
          const down = !(f.mask & (1 << i)) || (!i && waiting(f));
          out.push({
            ...position(i, f.road),
            model: down ? 'hurt' : 'soldier',
            walk: walking && !e.done,
            phase: f.road * 105 + i,
            aid: e.done,
          });
        }
        if (f.road === 1) out.push(doctor);
      } else if (bc === 91 && (e.steps || e.done)) {
        out.push({ ...routes[91][0][0], model: e.done ? 'clerk' : 'patient' });
      } else if (
        bc === 110 ||
        bc === 129 ||
        bc === 107 ||
        bc === 119 ||
        bc === 127 ||
        bc === 100 ||
        bc === 104
      ) {
        for (const p of routes[bc].flat()) {
          if (p.model === 'fire' && (e.done || (bc === 110 && f.phase && p === routes[bc][0][0])))
            out.push({ ...p, model: 'lit', aid: true });
          if (e.done && (p === depot || p.model === 'flag')) out.push({ ...p, aid: true });
          if (e.done && p.model === 'board') out.push({ ...p, model: 'calendar' });
        }
      }
    }
    return out;
  }
  function display() {
    const out = traces();
    const { bc, steps, field: f } = entry();
    if (!h.objective) return out;
    if (bc === 99 && steps && f.road < 1) out.push(doctor);
    if (bc === 99 && !steps) out.push({ x: -244, z: -180, model: 'remains' });
    for (const p of targets()) {
      if (p.model !== 'hurt' && !(p === doctor || (bc === 91 && steps))) out.push(p);
    }
    return out;
  }
  return {
    begin,
    contact,
    targets,
    tick,
    update,
    water,
    display,
    reset() {
      lastAid = 0;
      update();
    },
  };
}
