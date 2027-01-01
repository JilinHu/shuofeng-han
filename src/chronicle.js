import { camps, capital, landmarks, siteName } from './world.js';

import { createField, newField, validField, outcome } from './missions.js';
// Positive integers count down in BCE. Succession preceded the first Jian-yuan year.
const eras = [
  [141, '景帝后元', 3],
  [140, '建元'],
  [134, '元光'],
  [128, '元朔'],
  [122, '元狩'],
  [116, '元鼎'],
  [110, '元封'],
  [104, '太初'],
  [100, '天汉'],
  [96, '太始'],
  [92, '征和'],
  [88, '后元'],
];
export function yearName(bc) {
  const [start, name, offset = 1] = eras.find(([y], i) => bc <= y && bc > (eras[i + 1]?.[0] ?? 0));
  return name + '〇元二三四五六'[offset + start - bc] + '年';
}
const [longxi, jiuquan, yumen] = landmarks;
const shanggu = landmarks.find(s=>s.name==='上谷');
const [shangjun, qilian, mayi, shuofang, mobei, dunhuang] = camps;
const field = (site, text) => ({ site, text, type: 'field' });
const duty = (site, text, type, range = 30) => ({ site, text, type, range });
// Historical record and fictional duties are deliberately separate. Site positions are compressed.
export const episodes = [
  [
    141, 80,
    '新帝即位',
    '景帝去世，太子刘彻在长安即位。次年改元建元。',
    '十六岁那年，我领到一匹马和一杆长矛。老卒说，离营前先记住同袍的脸。',
    [duty(capital, '靠近一名驻军按 E 让其随行，或按 F 召集全城驻军', 'join'), duty(capital, '到战马旁按 E 上马', 'ride')],
  ],
  [
    138, 120,
    '张骞西行',
    '张骞奉命出使西域，寻求与大月氏联合。他从陇西出发，这一去就是十余年。',
    '我把写满草料数目的木简揣进怀里，赶往陇西给使团送行。',
    [field(longxi, '在陇西查验马印，向使团交还马簿')],
  ],
  [
    133, 180,
    '马邑设伏',
    '汉军在马邑一带设伏。匈奴单于察觉异常后退兵，汉军未能合围。',
    '斥候不可贪功。我只需看清敌阵，活着把消息送回长安。',
    [field(mayi, '在马邑南侧望桩伏察敌情'), field(capital, '返回长安，向军吏呈报敌情')],
  ],
  [
    129, 120,
    '四路出塞',
    '四将各率万骑出塞。卫青出上谷，至龙城斩获七百人，获爵关内侯。公孙贺无功，公孙敖损失七千骑，李广被俘后逃归。',
    '我留在上谷守烽燧，替出塞的骑兵备好烽火。按 M 可追踪卫青的随征小队。',
    [field(shanggu, '在上谷取柴，点燃北台')],
  ],
  [
    127, 180,
    '北取河南地',
    '卫青率军收复黄河以南的河套地区。汉朝在这一带设置朔方郡，经营北边。',
    '军图上的河南地换了名字。我领人去朔方踏勘，替下一批戍卒认路。',
    [duty(shuofang, '在朔方旗旁集结三名随军，按 E 立旗', 'escort', 32)],
  ],
  [
    123, 120,
    '少年初战',
    '卫青两次出定襄。霍去病初次随军出击，以战功封冠军侯。',
    '我在上郡守望。敌人露出侧翼时，便是我们出击的时机。',
    [duty(shangjun, '在上郡破敌，已占领则按 E 验旗', 'fight', 42)],
  ],
  [
    121, 180,
    '河西之战',
    '霍去病春夏两次出击河西，兵至祁连山。秋天，浑邪王率众归汉。',
    '霍去病奉诏自陇西出兵，向焉支山进军。按 M 追踪部队，另可先赴祁连山侦察。',
    [field(qilian, '在祁连山望桩侦察敌情'), field(jiuquan, '把军报送至酒泉')],
  ],
  [
    119, 240,
    '漠北决战',
    '卫青、霍去病各率大军深入漠北。卫青击退单于本部，单于突围。霍去病击破左贤王部，封狼居胥。汉军也付出沉重代价。',
    '天子命霍去病出代郡击左贤王，卫青出定襄迎战单于。按 M 可追踪两路汉军，率部支援。',
    [duty(mobei, '在漠北集结三名随军，按 E 立旗', 'escort', 36)],
  ],
  [
    117, 80,
    '骠骑将军逝世',
    '霍去病去世，陪葬茂陵。朝廷以祁连山的形貌营建其墓冢。',
    '旧部将军旗卷起，寄回长安。校场上还有许多新兵，从未见过他。',
    [field(capital, '在长安向老卒交还军旗'), duty(capital, '在校场靠近战鼓，按 E 击鼓', 'drum')],
  ],
  [
    110, 120,
    '巡边与封禅',
    '汉武帝北巡，经过上郡等地，随后东行，在泰山举行封禅大典。',
    '我接了巡路的差事，先行查看上郡沿途的亭障。',
    [field(shangjun, '依次点燃上郡西燧、东燧')],
  ],
  [
    107, 180,
    '亭燧西延',
    '河西的防线逐步向西延伸，酒泉往玉门方向陆续修筑长城和烽燧。',
    '沿着烽火找路，先在酒泉补水，再把巡防簿送到玉门关。',
    [field(jiuquan, '在酒泉核查粮秣'), field(yumen, '点燃玉门烽火，报平安')],
  ],
  [
    104, 120,
    '改行太初历',
    '朝廷调整历法，以正月为岁首。新的历书要从京师传往各地。',
    '我从长安领了一卷新历书。关外将士想知道的，是下一个年节还有多久。',
    [field(capital, '向长安太史吏领取历书'), field(longxi, '在陇西揭下旧历，张贴新历')],
  ],
  [
    101, 120,
    '大宛马至',
    '李广利远征大宛后回师，将良马带回汉地。',
    '酒泉的马厩多了新马。骑兵成军所需的时间也缩短了。',
    [duty(jiuquan, '骑马依次冲过酒泉三道试马旗', 'mounted', 14)],
  ],
  [
    100, 180,
    '苏武出使',
    '苏武奉命出使匈奴，随后被扣留。使团迟迟没有归来。',
    '我把留给使者的粮食藏进北边的仓中，等下一次驿报。',
    [field(shuofang, '用自备军粮或收集遗粮补充朔方暗仓')],
  ],
  [
    99, 240,
    '李陵兵败',
    '李陵率五千步兵出居延北，与匈奴交战，兵败投降。',
    '河西等着接应的戍卒一天天少下去。我去敦煌一带探查归路。',
    [field(dunhuang, '敦煌南门外，按 E 救治三名散卒'), field(jiuquan, '护送至酒泉，交给军医或编入随军')],
  ],
  [
    91, 120,
    '长安兵变',
    '巫蛊之祸中，太子刘据起兵，与丞相军在长安交战，随后出逃身亡。',
    '长安传来家书。井边仍有人排队，城里的百姓比骑兵更需要水。',
    [field(capital, '赶回长安，询问伤民'), duty(capital, '下马按 E 取水，返回伤民身边送水', 'well')],
  ],
  [
    89, 80,
    '轮台诏下',
    '汉武帝驳回在轮台增设屯田的建议，提出减轻民众负担、重视农事。',
    '我不再催年轻人赶路。清点完名册，便让他们各自回营。',
    [duty(capital, '返回长安后按 3 下令回防', 'recall', 20)],
  ],
  [
    87, 0,
    '解甲归田',
    '汉武帝在五柞宫去世，刘弗陵继位，是为汉昭帝。',
    '从长安校场到大漠深处，转眼已过五十四年。我卸下甲胄，把走过的路写给后来人。',
    [],
  ],
].map(([bc, reward, title, fact, voice, steps]) => ({ bc, reward, title, fact, voice, steps }));
export const secondsPerYear = 432;
export const speeds = [0.5, 1, 4, 12, 0];
// Earlier campaigns stored elapsed seconds against a 24-second year.
const savedYearLength = (d) => (d.secondsPerYear === undefined ? 24 : d.secondsPerYear);
const stages = [
  [60, '暮年'],
  [45, '中年'],
  [30, '壮年'],
  [20, '青年'],
  [16, '少年'],
];
const meritTitles = ['新卒', '伍长', '什长', '屯长', '军候', '校尉'];
const nearby = (p, q, r) => (p.x - q.x) ** 2 + (p.z - q.z) ** 2 <= r * r;
export function createHistory(g, notify = () => {}, things = []) {
  const record = [];
  const h = {
    bc: 141,
    age: 16,
    era: yearName(141),
    progress: 0,
    rate: 1,
    chapter: -1,
    active: -1,
    take,
    get entry() {
      return record[h.active];
    },
    record,
    objective: null,
    merit: 0,
    rank: '新卒',
    stage: '少年',
    ended: false,
    step,
    setRate,
    advanceToEvent,
    pin,
    signal,
    snapshot,
    validateSave,
    restore,
    station: null,
    revision: 0,
  };
  h.field = createField(g, h, things, notify, complete);
  h.outcome = outcome;
  let elapsed = 0,
    probe = 0,
    nextAid = 0,
    stepIndex = 0,
    killsAtStart = 0;
  function updateObjective() {
    const raw = h.event.steps[stepIndex];
    h.objective = raw ? { ...raw, done: false } : null;
    h.field.update();
  }
  function choose() {
    updateObjective();
    if (g.waypoint?.duty) g.waypoint = null;
    killsAtStart = g.kills;
    h.revision++;
  }
  function pin() {
    const obj = h.objective;
    if (!obj) return;
    if (g.waypoint?.duty) {
      g.waypoint = null;
      return;
    }
    const site = obj.site;
    const p = obj.point || site;
    g.waypoint = { x: p.x, z: p.z, name: obj.point?.name || siteName(site, h.bc), site, duty: true };
  }
  function setYear(bc) {
    h.bc = bc;
    h.age = 157 - bc;
    h.era = yearName(bc);
    h.stage = stages.find(([at]) => h.age >= at)[1];
    g.hero?.setAge?.(h.age);
  }
  // A player may return to an unfinished scene without rewinding the world.
  function select(i) {
    if (h.entry && !h.entry.done && h.active < h.chapter) h.entry.closed = true;
    h.active = i;
    h.event = episodes[i];
    const e = h.entry;
    delete e.closed;
    stepIndex = e.steps;
    choose();
  }
  function take(i) {
    const e = record[i];
    if (!e || !episodes[i].steps.length) return;
    if (e.done) {
      if (e.bc !== 99 || e.field) return;
      // The former radius-only mission already awarded its merit.
      e.credit = e.finished;
      delete e.finished;
      e.done = false;
      e.steps = 0;
    }
    if (!e.field) {
      e.field = newField();
      if (e.bc === 99) e.steps = 0;
    }
    select(i);
    pin();
    notify(h.event.title + ' · ' + h.objective.text, 3);
  }
  function enterYear(bc) {
    setYear(bc);
    if (g.waypoint?.site && !g.waypoint.duty) g.waypoint.name = siteName(g.waypoint.site, bc);
    if (episodes[h.chapter + 1]?.bc === bc) {
      h.chapter++;
      if (record.length && !record.at(-1).done) record.at(-1).closed = true;
      stepIndex = 0;
      record.push({ bc, done: false, steps: 0, field: newField() });
      if (bc === 87) {
        h.ended = true;
        h.rate = 0;
        h.summary = { kills: g.kills, recruits: g.army.raised, merit: h.merit };
      }
      select(h.chapter);
      if (bc !== 141) notify(h.era + ' · ' + h.event.title, 3.1);
    }
    h.revision++;
  }
  function complete() {
    const entry = h.entry;
    if (!entry || entry.done || !h.objective) return;
    entry.steps = ++stepIndex;
    entry.field.phase = 0;
    if (stepIndex >= h.event.steps.length) {
      entry.done = true;
      entry.finished = entry.credit ?? h.bc;
      if (!entry.credit) {
        h.merit++;
        entry.paid = h.event.reward;
        g.realm.coins += entry.paid;
      }
      delete entry.credit;
      if (h.summary) h.summary.merit = h.merit;
      h.rank = meritTitles[Math.min(5, Math.floor((h.merit + 2) / 3))];
      g.energy = 100;
      g.health = Math.min(g.maxHP, g.health + 25);
      const result = outcome(entry);
      const bonus = entry.paid ? '赏钱 +' + entry.paid + '　军功 +1　声望 +4' : '重办完成';
      g.realm.report(h.event.title + ' · ' + bonus + (result ? '　' + result : ''), 4);
    } else notify(h.event.steps[stepIndex].text, 2.1);
    const marked = g.waypoint?.duty;
    if (entry.done && h.active !== h.chapter) select(h.chapter);
    else choose();
    if (marked && h.objective) pin();
  }
  function signal(type, point) {
    if (type === 'fight' && (!point || !h.objective || !nearby(point, h.objective.site, h.objective.range)))
      return;
    if (!g.dead && h.objective?.type === type && nearby(g.p, h.objective.site, h.objective.range)) {
      if (type === 'well') h.field.water();
      else complete();
    }
  }
  function checkObjective() {
    const a = h.objective;
    if (!a || g.dead || g.transfer) return;
    if ((a.type === 'join' && g.army.followers > 0) || (a.type === 'ride' && g.ride)) {
      complete();
      return;
    }
    // Victories, orders and props come from their actual game events.
  }
  function visit() {
    h.station = landmarks.find((s) => nearby(g.p, s, 16)) || null;
    const s = h.station;
    if (
      !s ||
      g.dead ||
      g.time < nextAid ||
      (s.id === 'jiuquan' && h.bc > 121) ||
      (s.id === 'yumen' && h.bc > 107)
    )
      return;
    if (g.health < g.maxHP || g.energy < 80) {
      g.health = Math.min(g.maxHP, g.health + 35);
      g.energy = 100;
      nextAid = g.time + 45;
      notify(siteName(s, h.bc) + ' · 驿站补给', 1.8);
    }
  }
  function step(dt) {
    h.field.tick(dt);
    if (!h.ended && h.rate) {
      elapsed += dt * h.rate;
      while (elapsed + 1e-9 >= secondsPerYear && !h.ended) {
        elapsed -= secondsPerYear;
        enterYear(h.bc - 1);
      }
      h.progress = h.ended ? 1 : Math.max(0, elapsed) / secondsPerYear;
    }
    if (g.time >= probe) {
      probe = g.time + 0.1;
      checkObjective();
      visit();
    }
  }
  function setRate(rate) {
    if (h.ended || !speeds.includes(rate)) return;
    h.rate = rate;
    h.revision++;
  }
  function advanceToEvent() {
    if (h.ended) return;
    const target = episodes[h.chapter + 1].bc;
    elapsed = 0;
    h.progress = 0;
    while (h.bc > target) enterYear(h.bc - 1);
    if (h.ended) h.progress = 1;
  }
  // Keep episode text, objectives and the world locations in the game. Only
  // store the player's decisions and timing, never serialized references.
  function snapshot() {
    return {
      bc: h.bc,
      rate: h.rate,
      secondsPerYear,
      elapsed: h.ended ? 0 : Math.max(0, elapsed),
      merit: h.merit,
      active: h.active,
      record: record.map(({ steps, finished, field, credit, paid }) => ({
        steps,
        paid,
        credit,
        finished: finished ?? null,
        field: field && { ...field, intel: field.intel?.slice() ?? null },
      })),
      summary: h.ended ? { kills: h.summary.kills, recruits: h.summary.recruits } : null,
      killsAtStart,
      probe,
      nextAid,
      station: h.station?.id ?? null,
    };
  }
  function validateSave(d) {
    const count = (n) => Number.isSafeInteger(n) && n >= 0;
    const time = (s) => Number.isFinite(s) && s >= 0;
    if (!d || !count(d.bc) || d.bc > 141 || d.bc < 87 || !speeds.includes(d.rate)) return false;
    if (d.secondsPerYear !== undefined && ![72,288,secondsPerYear].includes(d.secondsPerYear)) return false;
    if (!time(d.elapsed) || d.elapsed >= savedYearLength(d) || !time(d.probe) || !time(d.nextAid)) return false;
    if (!count(d.killsAtStart) || !(d.station === null || landmarks.some((s) => s.id === d.station)))
      return false;
    if (d.bc === 87) {
      if (d.rate || d.elapsed || !count(d.summary?.kills) || !count(d.summary?.recruits)) return false;
    } else if (d.summary !== null) return false;
    const chapters = episodes.filter((e) => e.bc >= d.bc).length;
    if (!Array.isArray(d.record) || d.record.length !== chapters) return false;
    if (
      d.active !== undefined &&
      (!count(d.active) ||
        d.active >= chapters ||
        (d.active !== chapters - 1 && d.record[d.active]?.finished !== null))
    )
      return false;
    let merit = 0;
    for (let i = 0; i < chapters; i++) {
      const r = d.record[i],
        e = episodes[i];
      if (!count(r?.steps) || r.steps > e.steps.length) return false;
      if (r.paid !== undefined && (r.finished === null || !count(r.paid) || !r.paid)) return false;
      if (!validField(r.field, e.bc, r.steps, r.finished !== null)) return false;
      if (r.steps && r.steps === e.steps.length) {
        // Older saves did not support returning to a missed chapter.
        if (
          !count(r.finished) ||
          r.finished > e.bc ||
          r.finished < d.bc ||
          (!r.field && r.finished <= episodes[i + 1].bc)
        )
          return false;
        merit++;
      } else if (r.finished !== null) return false;
      if (r.credit !== undefined) {
        if (
          e.bc !== 99 ||
          r.finished !== null ||
          !r.field ||
          !count(r.credit) ||
          r.credit > 99 ||
          r.credit <= 91 ||
          r.credit < d.bc
        )
          return false;
        merit++;
      }
    }
    return merit === d.merit;
  }
  function restore(d) {
    if (!validateSave(d)) throw new Error('生涯记录不完整');
    // Avoid enterYear(), complete() and visit(): they award merit or health,
    // clear navigation, and issue notifications during normal play.
    setYear(d.bc);
    h.rate = d.rate;
    elapsed = d.elapsed * (secondsPerYear / savedYearLength(d));
    h.ended = d.bc === 87;
    h.progress = h.ended ? 1 : elapsed / secondsPerYear;
    h.chapter = d.record.length - 1;
    h.active = d.active ?? h.chapter;
    h.event = episodes[h.active];
    h.merit = d.merit;
    h.rank = meritTitles[Math.min(5, Math.floor((h.merit + 2) / 3))];
    record.length = 0;
    for (const [i, { steps, finished }] of d.record.entries()) {
      const entry = { bc: episodes[i].bc, steps, done: finished !== null };
      const f = d.record[i].field;
      if (d.record[i].credit !== undefined) entry.credit = d.record[i].credit;
      if (f) entry.field = { ...f, intel: f.intel?.slice() ?? null };
      else if ((i === h.active || i === h.chapter) && !entry.done) {
        entry.field = newField();
        if (entry.bc === 99) entry.steps = 0;
      }
      if (entry.done) {
        entry.finished = finished;
        if (d.record[i].paid) entry.paid = d.record[i].paid;
      }
      else if (i < h.chapter && i !== h.active) entry.closed = true;
      record.push(entry);
    }
    if (h.ended) h.summary = { kills: d.summary.kills, recruits: d.summary.recruits, merit: h.merit };
    else delete h.summary;
    stepIndex = h.entry.steps;
    updateObjective();
    h.field.reset();
    killsAtStart = d.killsAtStart;
    probe = d.probe;
    nextAid = d.nextAid;
    h.station = landmarks.find((s) => s.id === d.station) ?? null;
    h.revision++;
  }
  enterYear(141);
  return h;
}
