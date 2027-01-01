import { camps, capital, siteName } from './world.js';

// Court decisions affect the field simulation. The campaign clock can stop independently,
// so an audience, army drill, and the duration of each grant use active play seconds.
export const proposals = [
  {
    id: 'drill',
    title: '整训新军',
    seal: '练',
    cost: 16,
    seconds: 180,
    petition: '请调教官到长安校场，分列诸兵种，日夜轮训。',
    desc: '各兵种训练耗时缩短 35%，当前进度保留。',
    answer: '准奏。调教官入校场，步骑分训，不误军期。',
  },
  {
    id: 'loan',
    title: '借调援军',
    seal: '兵',
    cost: 20,
    seconds: 120,
    petition: '请赐调兵之符，借一支友军随我出征，期满归建。',
    desc: '援军立即入队，另占编制。借兵战死后不补。',
    answer: '准奏。持符点兵，听你节制。期满将余部交还原营。',
  },
  {
    id: 'provisions',
    title: '增拨粮草',
    seal: '粮',
    cost: 40,
    seconds: 180,
    petition: '请发仓粟，随军配给。使戍卒饱食，伤者得养。',
    desc: '全体野战士兵生命上限加 35，并恢复 35 点。新兵与援军同享。',
    answer: '准奏。令仓吏拨粟，随营发放，先给伤卒。',
  },
  {
    id: 'imperial',
    title: '御驾亲征',
    seal: '御',
    cost: 80,
    seconds: 240,
    petition: '请陛下亲临军前，率御林军出征。臣愿以本部策应，共取敌营。',
    desc: '天子率御林军独立进军，金色大纛标示御驾。攻克目标、出征期满或天子遇险时，沿驿道返回长安。',
    answer: '准奏。朕亲督此役，宿卫随行。卿率本部接应，勿失军期。',
  },
];
export const grades = [
  [1200, '大将军', 600],
  [800, '骠骑将军', 460],
  [500, '卫将军', 340],
  [300, '偏将军', 250],
  [180, '中郎将', 180],
  [100, '校尉', 120],
  [60, '军候', 80],
  [30, '屯长', 50],
  [12, '什长', 30],
  [5, '伍长', 20],
  [0, '新卒', 10],
];
export const outfits = [
  ['新卒', '玄铁战甲'],
  ['校尉', '银鳞战甲'],
  ['卫将军', '鎏金战甲'],
].map(([rank, name]) => ({ rank, name, need: grades.find(([, title]) => title === rank)[0] }));

export function createCourt(g, notify = () => {}) {
  const ends = { drill: 0, loan: 0, provisions: 0, imperial: 0 };
  const c = {
    prestige: 0,
    earned: 0,
    rank: '新卒',
    promotions: { 新卒: 141 },
    cooldown: 0,
    pending: null,
    distance: () => Math.round(Math.hypot(g.p.x - capital.x, g.p.z - capital.z)),
    delay: () => canAttend() ? 0 : Math.max(1, Math.ceil(c.distance() / 20)),
    eta: () => c.pending ? Math.max(0, Math.ceil(c.pending.due - g.time)) : 0,
    log: [],
    commander: '',
    step,
    canAttend,
    request,
    cost,
    remaining,
    denial,
    officers,
    refresh,
    snapshot,
    validateSave,
    restore,
    threshold: 5,
  };
  let spent = 0,
    applied = '',
    observed = -1;
  function refresh(restoring = false) {
    const direct = g.playerKills || 0;
    c.earned = direct * 5 + Math.max(0, g.kills - direct) + g.history.merit * 4;
    c.prestige = Math.max(0, c.earned - spent);
    for (const [threshold, rank] of grades) {
      if (c.earned >= threshold && !Object.hasOwn(c.promotions, rank)) {
        // Earlier saves know the rank but not when its threshold was crossed.
        c.promotions[rank] = restoring ? null : g.history.bc;
      }
    }
    [, c.rank, c.salary] = grades.find(([n]) => c.earned >= n);
    const tier = outfits.findLastIndex(({ need }) => c.earned >= need);
    if (tier !== c.tier) {
      const previous = c.tier;
      c.tier = tier;
      g.regalia?.equip(tier);
      if (!restoring && tier > previous) notify('晋升' + c.rank + ' · 换上' + outfits[tier].name, 4);
    }
    c.threshold = grades.filter(([n]) => c.earned < n).at(-1)?.[0] || 0;
  }
  function canAttend() {
    return Math.abs(g.p.x) < 20.3 && g.p.z > -11.5 && g.p.z < 23.7 && !g.dead && !g.transfer;
  }
  function remaining(id) {
    if (id === 'imperial' && (!g.realm?.expedition || g.realm.expedition.returning)) return 0;
    return Math.max(0, Math.ceil(ends[id] - g.time));
  }
  // Named historical officers only appear in the part of their careers represented here.
  // The three fallback officers and all detachments are fictional.
  function officers(bc = g.history.bc) {
    return [
      {
        commander: bc <= 129 && bc >= 120 ? '李广' : '梁骁',
        name: '弓手队',
        cost: 20,
        kinds: ['bow', 'bow', 'bow', 'bow'],
      },
      {
        commander: bc <= 129 && bc >= 107 ? '卫青' : '冯川',
        name: '盾矛队',
        cost: 48,
        kinds: ['shield', 'spear', 'shield', 'spear', 'shield', 'spear'],
      },
      {
        commander: bc <= 123 && bc >= 118 ? '霍去病' : '苏衡',
        name: '轻骑队',
        cost: 120,
        kinds: ['horse', 'horse', 'horse', 'horse', 'horse', 'horse', 'horse', 'horse'],
      },
    ];
  }
  function apply() {
    const remount = g.history.bc <= 101,
      drill = remaining('drill') > 0,
      provisions = remaining('provisions') > 0;
    const signature = Number(drill) + Number(provisions) * 2 + Number(remount) * 4;
    if (signature === applied) return;
    applied = signature;
    g.army.setPolicy({ drill, provisions, remount });
  }
  function cost(id, group = 0) {
    return id === 'loan' ? officers()[group]?.cost : proposals.find((p) => p.id === id)?.cost;
  }
  function denial(id, group = 0) {
    const item = proposals.find((p) => p.id === id);
    if (!item || (id === 'loan' && (!Number.isInteger(group) || !officers()[group]))) return '请先择定军务';
    if (g.dead || g.transfer) return '此时无法上奏';
    if (c.pending) return '奏章递送中 · 余 ' + c.eta() + ' 秒';
    if (id === 'imperial' && g.history.ended) return '武帝在位时期已结束';
    if (id === 'imperial' && g.realm?.expedition)
      return g.realm.expedition.returning ? '御驾正在回銮' : '御驾已出征';
    if (id === 'imperial' && !remaining(id) && !g.realm?.chooseTarget()) return '各地均已归汉';
    if (remaining(id)) return '此诏尚在执行';
    const need = cost(id, group);
    if (need > c.prestige) return '尚缺 ' + (need - c.prestige) + ' 点声望';
    if (g.time < c.cooldown) return '距下次上奏 ' + Math.ceil(c.cooldown - g.time) + ' 秒';
    return '';
  }
  // Rebuild display text from the original grant year and approved contingent.
  // The emperor's answer and all names come from the game, not the save file.
  function grant(bc, id, group, size, paid = 0) {
    const item = proposals.find((p) => p.id === id);
    let title = item.title;
    if (id === 'loan') title += ' · ' + officers(bc)[group].commander + '部 ' + size + ' 人';
    if (id === 'imperial') title += ' · ' + siteName(camps[group], bc);
    return { bc, id, group, size, cost: paid, title, answer: item.answer };
  }
  function request(id, group = 0) {
    refresh();
    const reason = denial(id, group);
    if (reason) return { ok: false, reason };
    const target = id === 'imperial' && g.realm.towns[group];
    const selected = id === 'imperial'
      ? (target && !target.owned ? target : g.realm.chooseTarget()).id
      : id === 'loan' ? group : null;
    const delay = c.delay();
    const size = id === 'loan' ? officers()[group].kinds.length : 0;
    const entry = grant(g.history.bc, id, selected, size, cost(id, group));
    if (!delay) {
      const failure = enact(entry);
      if (failure) return { ok: false, reason: failure };
    }
    // One ledger entry per accepted request. Delivery never charges a second time.
    spent += entry.cost;
    c.log.push(entry);
    c.cooldown = g.time + 24;
    if (delay) {
      ends[id] = 0;
      c.pending = { due: g.time + delay };
    }
    refresh();
    notify((delay ? '奏章已发 · ' : '诏令已下 · ') + entry.title + '　声望 −' + entry.cost, 2.7);
    return { ok: true, entry };
  }
  function enact(entry, delivered = false) {
    const { id, group, bc } = entry;
    if (id === 'loan') {
      const unit = officers(bc)[group];
      const size = g.army.borrow(unit.kinds, unit.commander);
      if (!size) return '已有援军在外';
      entry.size = size;
      c.commander = unit.commander;
    }
    if (id === 'imperial' && !g.realm.launch(group, delivered)) return '亲征条件已变，未出兵';
    ends[id] = g.time + proposals.find(p => p.id === id).seconds;
    apply();
    return '';
  }
  function snapshot() {
    refresh();
    return {
      promotions: { ...c.promotions },
      ends: { ...ends },
      cooldown: c.cooldown,
      pending: c.pending && { due: c.pending.due },
      applied,
      log: c.log.map(({ bc, id, group, size, cost }) => ({ bc, id, group, size, cost })),
    };
  }
  function validateSave(d) {
    const time = (s) => Number.isFinite(s) && s >= 0;
    if (!d || !time(d.cooldown) || !Array.isArray(d.log)) return false;
    if (d.promotions !== undefined) {
      if (!d.promotions || typeof d.promotions !== 'object' || Array.isArray(d.promotions)) return false;
      let previous = 141;
      for (const [, rank] of [...grades].reverse()) {
        const bc = d.promotions[rank];
        if (bc == null) continue;
        if (!Number.isInteger(bc) || bc > previous || bc < 87) return false;
        previous = bc;
      }
    }
    if (d.applied !== '' && (!Number.isInteger(d.applied) || d.applied < 0 || d.applied > 7)) return false;
    let year = 141;
    const grants = new Set();
    for (const e of d.log) {
      if (!Number.isInteger(e?.bc) || e.bc > year || e.bc < 87 || !proposals.some((p) => p.id === e.id))
        return false;
      year = e.bc;
      grants.add(e.id);
      if (!Number.isInteger(e.size)) return false;
      // Preserve both free legacy grants and the prices paid before the fourfold increase.
      const fee = cost(e.id, e.group);
      if (![undefined, 0, fee, fee / 4].includes(e.cost)) return false;
      if (e.id === 'loan') {
        const unit = Number.isInteger(e.group) && officers(e.bc)[e.group];
        if (!unit || e.size < 1 || e.size > unit.kinds.length) return false;
      } else {
        if (e.size !== 0) return false;
        if (e.id === 'imperial') {
          if (e.bc === 87 || !Number.isInteger(e.group) || !camps[e.group]) return false;
        } else if (e.group !== null) return false;
      }
    }
    if (d.pending != null) {
      const last = d.log.at(-1);
      if (!time(d.pending.due) || !last?.cost || d.ends?.[last.id] ||
          d.pending.due < d.cooldown - 24 || d.pending.due > d.cooldown + 60) return false;
    }
    return proposals.every(({ id }) => time(d.ends?.[id]) && (!d.ends[id] || grants.has(id)));
  }
  function restore(d) {
    if (!validateSave(d)) throw new Error('朝廷诏令记录不完整');
    for (const { id } of proposals) ends[id] = d.ends[id];
    c.cooldown = d.cooldown;
    c.pending = d.pending ? { due: d.pending.due } : null;
    c.log.length = 0;
    c.commander = '';
    spent = 0;
    for (const { bc, id, group, size, cost = 0 } of d.log) {
      c.log.push(grant(bc, id, group, size, cost));
      spent += cost;
      if (id === 'loan' && ends.loan) c.commander = officers(bc)[group].commander;
    }
    // The army snapshot includes the already applied policy. Preserve its
    // signature so the next tick only changes it if the calendar has advanced.
    applied = g.army.legacyDrill?'':d.applied;
    if(g.army.legacyDrill)apply();
    observed = g.kills + g.history.merit;
    c.promotions = { 新卒: 141 };
    refresh(true);
    for (const [, rank] of grades) {
      if (rank !== '新卒' && Object.hasOwn(c.promotions, rank) && d.promotions?.[rank] != null)
        c.promotions[rank] = d.promotions[rank];
    }
  }
  function step() {
    if (observed !== g.kills + g.history.merit) {
      observed = g.kills + g.history.merit;
      refresh();
    }
    if (c.pending && g.time >= c.pending.due) {
      const entry = c.log.at(-1);
      c.pending = null;
      const failure = enact(entry, true);
      notify(failure || '诏令已下 · ' + entry.title, 3);
    }
    if (ends.imperial) {
      const ex = g.realm?.expedition;
      if (!ex) ends.imperial = 0;
      else if (!ex.returning && (g.history.ended || g.time >= ends.imperial)) g.realm.returnToCapital();
    }
    for (const id of ['loan', 'drill', 'provisions']) {
      if (!ends[id] || g.time < ends[id]) continue;
      ends[id] = 0;
      if (id === 'loan') {
        const n = g.army.returnBorrowed();
        notify(c.commander + '部归建 · ' + n + ' 人', 2.2);
        c.commander = '';
      } else notify((id === 'drill' ? '整训' : '增粮') + '期满', 2);
    }
    apply();
  }
  refresh();
  return c;
}
