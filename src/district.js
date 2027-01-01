import { prices, medicine } from './realm.js';
import { cycleSeconds, grainPrice, rationPeriod, callRates, wageRates } from './muster.js';
import { kindName } from './world.js';
const paySchedule = `<strong>随行费（每次召集现有兵将）</strong>　步卒 ${callRates.infantry} 钱、骑兵 ${callRates.cavalry} 钱、武将 ${callRates.officer} 钱<br>
  <strong>新募士兵（含首次随行）</strong>　步卒 ${prices.spear} 钱、骑兵 ${prices.horse} 钱<br>
  <strong>军饷（每 ${cycleSeconds / 60} 分钟扣一次）</strong>　步卒 ${wageRates.infantry} 钱、骑兵 ${wageRates.cavalry} 钱、武将 ${wageRates.officer} 钱`;
export function createDistrict(g, openPage, resume) {
  const r = g.realm,
    A = g.army,
    root = document.getElementById('district');
  let current = 'capital',
    dest = 0,
    general = '',
    post = null,
    n = 3,
    dialogue = null,
    office = null,
    reply = '';
  const label = r.label;
  const title = label;
  const name = (t) => (t.owned ? '汉' : '敌');
  const kinds = Object.keys(prices);
  const troops = (t, enemy) => (enemy ? g.enemies : A.allies).filter((u) => u.health && !u.campaign && u.march?.to === t.id);
  const button = (id, text, off = false, red = false, price) =>
    `<button data-do="${id}" ${price === undefined ? '' : 'data-price="' + price + '"'} ${off ? 'disabled' : ''} class="${red ? 'vermillion' : ''}">${text}</button>`;
  function march(t) {
    const choices = r.list.filter(u => u !== t && (!u.owned || r.canReinforce(t,u)));
    if (!choices.includes(r.towns[dest])) dest = choices.find(u => u.owned)?.id ?? choices[0].id;
    const target = r.towns[dest];
    const free = r.available(t,target).length;
    const room = target.owned ? r.strength(target).room : 24;
    const limit = Math.min(24, free, room);
    n = Math.max(1, Math.min(n, limit));
    const places = [true,false].map(owned => {
      const options = choices.filter(u => u.owned === owned)
        .map(u => `<option value="${u.id}" ${dest === u.id ? 'selected' : ''}>${title(u)} · ${!owned ? '敌' : u.id==='capital' ? '中转' : kindName[u.training]}</option>`).join('');
      return options ? `<optgroup label="${owned ? '驰援汉城' : '进攻敌城'}">${options}</optgroup>` : '';
    }).join('');
    const nums = Array.from(
      { length: limit },
      (_, i) => `<option value="${i + 1}" ${n === i + 1 ? 'selected' : ''}>${i + 1} 人</option>`,
    ).join('');
    const kind = target.owned && target.id !== 'capital' ? target.training : t.id !== 'capital' ? t.training : null;
    const hint = (kind ? kindName[kind] : '驻军') + '可调 ' + free + ' 人' +
      (target.owned ? ' · 可进驻 ' + room + ' 人' : ' · 攻城');
    return `<div class="division"><b>调兵 · ${title(t)}出发</b><span>${hint}</span></div>
    <div class="line marchOrder">
      <select id="toSite" aria-label="调兵目的地">${places}</select>
      <select id="toCount" aria-label="调兵人数" ${!limit ? 'disabled' : ''}>${nums||'<option>0 人</option>'}</select>
      ${button('dispatch', target.owned ? '发兵驰援' : '发兵攻城', !limit, true)}</div>`;
  }
  function transfers(t) {
    const live = [...r.hired.values()].filter((u) => u.health);
    if (!live.length)
      return `<div class="division"><b>调将</b><span>${r.hired.size?'伤愈后可调遣，无需重新延请':'暂无在役武将，可到我方城中找军吏延请'}</span></div>`;
    const here = live.filter((u) => u.base === t.id && !u.march && !u.fieldPost && !u.following);
    const inbound = live.filter((u) => u.march?.to === t.id);
    const status = [
      here.length && '驻将 ' + here.map((u) => u.commander).join('、'),
      inbound.length && '在途 ' + inbound.map((u) => u.commander).join('、'),
    ]
      .filter(Boolean)
      .join('　');
    const onDuty = (u, id) =>
      u.march?.to === id || (u.base === id && !u.march && !u.fieldPost && !u.following && r.towns[id].owned);
    const selected = live.find((u) => u.commander === general) || live.find((u) => !onDuty(u, t.id)) || live[0];
    general = selected.commander;
    const target = r.towns[post] || t;
    const active = onDuty(selected, target.id);
    const action = active ? (selected.march ? '已出发' : '已驻守') : target.owned ? '调将驻守' : '派将攻城';
    const people = live
      .map(
        (u) =>
          `<option ${u === selected ? 'selected' : ''} value="${u.commander}">${u.commander} · ${r.duty(u)}</option>`,
      )
      .join('');
    const places = r.list
      .map(
        (place) =>
          `<option ${place === target ? 'selected' : ''} value="${place.id}">${title(place)} · ${name(place)}</option>`,
      )
      .join('');
    return `<div class="division"><b>调将</b><span>${status || '按 M 可在军图上指定驻守地点'}</span></div>
      <div class="line transfer"><select id="officerName" aria-label="选择武将">${people}</select>
      <span aria-hidden="true">至</span><select id="officerTown" aria-label="调将目的地">${places}</select>
      ${button('transfer', action, active, true)}</div>`;
  }
  function drill(t) {
    const s = r.school(t);
    if(!s.mixed)return `<div class="localDrill">
      <strong>本城专训　${kindName[t.training]}</strong>
      <span>${s.count+s.waiting} / ${s.limit} 编制${s.waiting?' · 含援军 '+s.waiting:''}</span>
      <b>${s.full||s.paused?s.status:s.left+' 秒后成军'}</b>
      <div class="school"><i style="width:${s.full ? 100 : t.drill * 100}%"></i></div>
      <small>本城只招募${kindName[t.training]}。随军不占名额，回防可超编，低于上限后恢复训练。只与长安或同兵种城池互调。</small>
    </div>`;
    return `<div class="division"><b>校场轮训　${s.count + s.waiting} / ${s.limit}</b><span>${s.waiting ? '含援军 ' + s.waiting + '　' : ''}${s.status}</span></div>
      <div class="line units">${kinds.map((k) => button('train-' + k, kindName[k] + ' ' + s.qty[k] + '/' + s.quota[k] + '<small>' + (s.qty[k] >= s.quota[k] ? '满额' : Math.ceil(r.drillSeconds({ ...t, training: k })) + ' 秒') + '</small>', s.full || s.qty[k] >= s.quota[k], !s.full && k === t.training)).join('')}</div>
      <div class="school"><i style="width:${s.full ? 100 : t.drill * 100}%"></i></div>
      <p class="note">按编制轮训，手动改训会重置本轮。随军不占名额，回防可超编，低于上限后恢复训练。</p>`;
  }
  function hospital(){
    const patients=r.medicalRoll();
    if(!patients.length)return '';
    return '<div class="infirmary"><b>长安医帐</b><span>'+patients.map(u=>u.commander+'　'+r.careTime(u)).join('　·　')+'</span></div>';
  }
  function estate(t) {
    const slots = r.strength(t), fee = t.owned ? r.followCost(t) : 0;
    const han = troops(t, false),
      enemy = troops(t, true),
      guards = r.garrison(t);
    const incoming = [han.length ? '汉军 ' + han.length : '', enemy.length ? '敌军 ' + enemy.length : '']
      .filter(Boolean)
      .join('、');
    const soldiers = r.soldiers(t);
    const comp =
      kinds
        .map((k) => [k, soldiers.filter(u => u.kind === k).length])
        .filter(([k, c]) => c)
        .map(([k, c]) => kindName[k] + ' ' + c)
        .join('　') || (t.owned ? '驻军 0 人' : '暂无驻军');
    const other = r.otherTroops(t,soldiers);
    return `<div class="division seat"><h2>${title(t)} <small>${t.owned ? '汉军驻地' : t.site.focus + ' · 在编 ' + slots.count + '/' + slots.limit}</small></h2>${button('mark', '标记前往')}</div>
    <p>${comp}${t.owned ? '' : '　·　'+ (guards.some(u=>u.kind==='boss') ? '守将 '+t.site.boss : '无守将')}</p>
    ${other.details ? '<p>城内另有　'+other.details+'</p>' : ''}
    ${incoming ? `<div class="line incoming">来军　${incoming}${han.some((a) => !a.elite) ? button('recall', '撤回赴此的部队') : ''}</div>` : ''}
    ${hospital()}<div id="transfers">${transfers(t)}</div>
    ${
      t.owned
        ? drill(t) +
          march(t) +
          `
     <div class="division"><b>城内事务</b><span>直接办理 · ${label(t)}</span></div>
     <div class="line">${button('merchant', '市 · 购粮')}${button('recruiter', '募 · 招贤')}${button('doctor', '医 · 疗伤')}${button('follow', '本地驻军随行 · '+fee+' 钱',false,false,fee)}</div>
     <p class="note" id="clinicReport">${clinicReport(t)}</p>`
        : `<div class="division"><b>夺取营地</b><span>占领 ${Math.round(t.progress * 100)}%</span></div>
    <p>清除守军后守住城心 5 秒，获 120 钱。占领后另派 4 名巡哨。</p>
    <div class="division"><b>敌方校场</b><span>${'专训'+kindName[t.training]}　${r.school(t).status}</span></div>
    <div class="division"><b>敌城守军</b><span>不可调遣。请在汉军城池选择出兵攻城。</span></div>
    <div class="line">${button('petition', '上奏亲征')}</div>
    <p class="note">占领后可练兵、买粮和招募。城中交战时校场停训。</p>`
    }`;
  }
  function report() {
    const t = r.towns[current];
    const count = r.list.filter((x) => x.owned).length;
    return `<div class="district-layout">
      <div><div class="division muster"><b>疆域</b><span>汉地 ${count} / ${r.list.length}　　驻军</span></div>
      <div class="places">${r.list
        .map((x) => {
          const state =
            x.progress > 0
              ? Math.ceil(x.progress * 100) + '%'
              : x.underAttack
                ? '交战'
                : troops(x, true).length || troops(x, false).length
                  ? '行军'
                  : x.id === 'capital' ? '都城'
                  : kindName[x.training];
          return `<button class="${x === t ? 'chosen' : ''}" data-do="site-${x.id}"><i class="${x.owned ? 'jade' : ''}">${name(x)}</i><b>${title(x)}</b><small>${state}</small><strong>${r.soldiers(x).length}</strong></button>`;
        })
        .join('')}</div></div>
      <div class="parchment">${estate(t)}</div>
      </div>
      <div class="payNote">${paySchedule}<br>随军及回防途中共 ${r.wages().men} 人计饷，抵达招募地后停饷。</div><div class="dispatches"><b>军报</b><div>${(r.news.length ? r.news : [{ bc: g.history.bc, message: '上郡扼守北道。可先从长安调兵，或亲率部曲出城。' }]).map((x) => `<p><small>前${x.bc}年</small>${x.message}</p>`).join('')}</div></div>`;
  }
  // Local characters and their stories are fictional.
  const inhabitants = {
    capital: [
      '田伯',
      '王安',
      '北门外有游哨。昨日出发的驮队，走到天黑才敢过关。',
      '北门前的盾兵已经列好阵。要是打算远征，记得留几个人守城。',
    ],
    0: [
      '韩良',
      '石敢',
      '前几日连草料都运不进来，今日总算盼到汉旗了。',
      '此处扼住长安北道。将军一走，敌骑怕会趁虚折返。',
    ],
    1: [
      '段石',
      '齐顺',
      '山里的风一刮，马就挑食。我给你挑些新粟。',
      '山路窄，盾卒可以并肩列阵，护住后排的弓手。',
    ],
    2: [
      '冯生',
      '魏信',
      '我跟马队走这条路十年了。骑兵要赶路，干粮得带足。',
      '马邑以东尽是旷野，骑兵从两翼包抄最合适。',
    ],
    3: [
      '周仲',
      '郭茂',
      '河边的渡口又开了。将军要往漠北去，可别忘了带粮。',
      '从这里北进漠北路远。先调一队兵来此集结，再一起出发。',
    ],
    4: [
      '许宁',
      '郑平',
      '塞外风寒，弟兄们吃口热饭才好上路。',
      '此地离长安最远。与其久等援军，不如让这座校场早些开训。',
    ],
    5: [
      '苏越',
      '杨建',
      '西行的驼队清早就动身了。剩下这些粟米，够你们赶一程。',
      '东边还有祁连山。回师之前，先在此地留下一队守兵。',
    ],
  };
  function clinicReport(t) {
    const { injured, patients, seconds, paused } = r.clinic(t);
    const state = paused
      ? '交战中，暂缓救治'
      : injured
        ? '伤兵 ' + injured + ' 人，救治中 ' + patients + ' 人'
        : '暂无伤兵';
    return '医帐 · ' + state + (seconds ? '　加急余 ' + seconds + ' 秒' : '　脱战后自动疗伤');
  }
  function medical(t) {
    const { injured, patients, seconds, paused, followers, cost } = r.clinic(t);
    const who = ['许安', '王朔', '陈和', '赵济', '田适', '周慎', '冯寿'][r.list.indexOf(t)] || '随军医官';
    const disabled = seconds || paused || !injured || r.coins < cost || !r.ready('doctor', office);
    const action = seconds
      ? '已添药 · 剩余 ' + seconds + ' 秒'
      : paused
        ? '暂缓救治'
        : !injured
          ? '暂无伤兵'
          : r.coins < cost
            ? '钱不足 · 需 ' + cost + ' 钱'
            : '加快医疗 · ' + cost + ' 钱';
    return `<div class="district-layout talk">
      <div class="speaker"><span class="stamp">医</span><h2>${who}</h2><small>${label(t)} · 军医</small>
      <p id="speech">随军入城后便可与驻军一起疗伤，无需先下令回防。</p>
      ${button('other', office ? '市 · 购粮' : '去找行商')}${button('leave', office ? '返回军府' : '告辞')}</div>
      <div class="parchment">
        <div class="division seat"><h2>${label(t)}医帐</h2><span>${paused ? '战时停诊' : seconds ? '加急救治' : '日常诊治'}</span></div>
        <div class="line units"><span>驻军伤兵<small>${injured-followers} 人</small></span><span>随军伤兵<small>${followers} 人</small></span><span>正在救治<small>${patients} 人</small></span>
        <span>疗伤速度<small>${paused ? '暂停' : seconds ? '四倍' : '常速'}</small></span></div>
        <p class="note">城墙内及城门附近的友军脱战后自动疗伤，每 2 秒恢复 1 点生命。途经本城的部队也可受治，城池遇袭时停诊。</p>
        <div class="division"><b>加急救治</b><span>本城全体伤兵 · ${medicine.duration} 秒</span></div>
        <p>首名伤兵 ${medicine.cost} 钱，每多一人加 ${medicine.extra} 钱。添药后全城疗伤速度提高至四倍，期间不再收费。</p>
        <div class="line" style="margin-top:14px">${button('medicine', action, disabled, true, cost)}</div>
        ${seconds ? `<div class="school"><i style="width:${(100 * seconds) / medicine.duration}%"></i></div>` : ''}
      </div></div>`;
  }
  function shop() {
    const npc = dialogue,
      market = npc.kind === 'merchant',
      town = r.towns[npc.site.id];
    if (npc.kind === 'doctor') return medical(town);
    const people = inhabitants[town.id] || ['行商','军候','沿途驿站可补给，备足军粮再上路。','本城只募'+kindName[town.training]+'，校场也会持续训练到满编。'],
      who = people[market ? 0 : 1],
      words = people[market ? 2 : 3];
    return `<div class="district-layout talk">
      <div class="speaker"><span class="stamp">${market ? '市' : '募'}</span><h2>${who}</h2><small>${label(town)} · ${npc.name}</small>
      <p id="speech">${words}</p>${button('ask', market ? '打听附近军情' : '请教如何用兵')}${button('other', office ? (market ? '募 · 招贤' : '市 · 购粮') : (market ? '去找军吏' : '去找行商'))}${button('leave', office ? '返回军府' : '告辞')}</div>
      <div class="parchment">${
        market
          ? `
      <div class="division seat"><h2>军粮</h2><span>行囊 ${r.food} / 12 份</span></div>
      <p>带兵时每 ${rationPeriod} 秒自动消耗一份，独行暂停。按 Z 可提前分粮，附近 26 米内的友军也能受益。生命上限和攻击力提高 10%，持续 ${rationPeriod} 秒，不能叠加。</p>
      <div class="grain">${[1, 3].map((q) => button('buy-' + q, `${q === 1 ? '一' : '三'}份军粮 <small>${grainPrice * q} 钱</small>`, r.food + q > 12 || r.coins < grainPrice * q)).join('')}</div>
      <div class="division"><b>战场赏钱</b></div>
      <p>亲自击败步卒得 20 钱，骑兵 30 钱，守将 95 钱。部下破敌得一半赏钱，零头舍去。</p>`
          : `
      <div class="division seat"><h2>招募士卒</h2><span>本城余 ${r.strength(town).room} / ${r.strength(town).limit} 名</span></div>
      <div class="line units">${(town.id==='capital'?kinds:[town.training]).map((k) => button('recruit-' + k, kindName[k] + `<small>${prices[k]} 钱</small>`, r.coins < prices[k] || !r.strength(town).room)).join('')}</div>
      <p class="note">招募后立即在${label(town)}新增一名驻军，留城免饷。<br>${paySchedule}</p>
      <div class="division"><b>延请武将</b><span>已登场 ${r.roster().length} 位${g.history.bc>129?' · 卫青于前129年登场':''}</span></div>
      ${r
        .roster()
        .map(
          (o) =>
            `<div class="commander"><div><b>${o.name}</b>　${o.art} · ${o.unit}<p>${o.bio}</p></div>${button('hire-' + o.name, r.patient(o.name)?.health===0?'休养中':r.hired.has(o.name) ? '已入军' : o.cost + ' 钱', !r.eligible(o) || r.coins < o.cost, true)}</div>`,
        )
        .join('')}
      <p class="note">兵种克制：弓手对盾兵 −50%，矛兵对骑兵 +50%。</p>
      <p class="note">按 E 随行，按 3 回防，抵达招募地后停饷。武将部曲随行，周围 24 米内对应兵种伤害提高 22%，同类效果不叠加。</p>`
      }</div></div>`;
  }
  let lastMarkup = '';
  function refresh(live = false, keepDetail = false) {
    const pay = r.wages();
    const countdown = Math.floor(pay.remaining / 60) + ' 分 ' + String(pay.remaining % 60).padStart(2, '0') + ' 秒';
    const html =
      `<div class="district-top"><b>${office ? '城内事务' : dialogue ? '城中访谈' : '郡国军府'}</b><span>${g.history.era} · 前${g.history.bc}年</span><span id="wages" class="${r.coins + g.court.salary < pay.amount ? 'short' : ''}">俸禄 +${g.court.salary}　军饷 ${pay.amount?'−'+pay.amount:0} 钱 · ${countdown}后结算</span><strong>${r.coins} 钱</strong><span>军粮 ${r.food} 份</span></div>
    <div role="status" id="reply" ${reply ? '' : 'hidden'}>${reply}</div>` + (dialogue ? shop() : report());
    if (live && html === lastMarkup) return;
    const focused = root.contains(document.activeElement) && document.activeElement;
    const speech = live && root.querySelector('#speech')?.textContent;
    const detailScroll = root.querySelector('.parchment')?.scrollTop;
    const placeScroll = root.querySelector('.places')?.scrollTop;
    const scroll = root.querySelector('.dispatches div')?.scrollTop;
    lastMarkup = html;
    root.innerHTML = html;
    if (detailScroll && (live || keepDetail)) root.querySelector('.parchment').scrollTop = detailScroll;
    if (speech && root.querySelector('#speech')) root.querySelector('#speech').textContent = speech;
    if(!dialogue){
      const places=root.querySelector('.places'),chosen=places?.querySelector('.chosen');
      if(places&&placeScroll)places.scrollTop=placeScroll;
      if(!live&&chosen){
        const box=places.getBoundingClientRect(),item=chosen.getBoundingClientRect();
        if(item.top<box.top||item.bottom>box.bottom)places.scrollTop += (item.top - box.top - (box.height-item.height)/2) * places.offsetHeight / box.height;
      }
    }
    if (live && scroll && !dialogue) root.querySelector('.dispatches div').scrollTop = scroll;
    if (live && focused) {
      const next = focused.id
        ? document.getElementById(focused.id)
        : root.querySelector('[data-do="' + focused.dataset.do + '"]');
      next?.focus({ preventScroll: true });
    }
  }
  function available() {
    if (!dialogue || (r.ready(dialogue.kind, office) && (office || dialogue === r.npc))) return true;
    reply = office ? (office.owned ? '此时无法办理城内事务' : '城池已失守，无法继续办理') : '已离开交谈地点';
    office = dialogue = null;
    return false;
  }
  function transact(t, kind) {
    office = t;
    dialogue = r.npcs.find(n => n.site.id === t.id && n.kind === kind);
    if (!dialogue) {
      office = null;
      reply = '该城暂无此项事务';
    }
    available();
    root.closest('.panel').scrollTop = 0;
    refresh();
  }
  function live() {
    available();
    if (CSS.supports('selector(select:open)') && root.querySelector('select:open')) return;
    refresh(true);
  }
  function render(talk) {
    office = null;
    dialogue = talk && r.npc && r.ready(r.npc.kind) ? r.npc : null;
    if (!dialogue && r.location()) current = r.location().id;
    post = null;
    general = '';
    reply = '';
    refresh();
  }
  function mark(t, kind) {
    const site = t.site,
      p = kind ? r.npcs.find((n) => n.site === site && n.kind === kind) : site;
    if (p)
      g.waypoint = {
        ...(kind ? {} : { site }),
        name: label(t) + (kind ? ' · ' + p.name : ''),
        x: p.x,
        z: p.z,
      };
    resume();
  }
  const parseId = (s) => (s === 'capital' ? s : Number(s));
  root.onchange = (e) => {
    if (e.target.id === 'officerName' || e.target.id === 'officerTown') {
      if (e.target.id === 'officerName') general = e.target.value;
      else post = parseId(e.target.value);
      root.querySelector('#transfers').innerHTML = transfers(r.towns[current]);
      root.querySelector('#' + e.target.id).focus({ preventScroll: true });
      return;
    }
    if (e.target.id === 'toCount') {
      n = +e.target.value;
      return;
    }
    if (e.target.id === 'toSite') {
      dest = parseId(e.target.value);
      refresh(true);
    }
  };
  root.onclick = (e) => {
    const b = e.target.closest('[data-do]');
    if (!b || b.disabled) return;
    const [id, arg] = b.dataset.do.split('-'),
      t = r.towns[current];
    reply = '';
    if (!available()) return refresh();
    switch (id) {
      case 'site':
        current = parseId(arg);
        post = null;
        break;
      case 'petition':
        g.waypoint = { ...t.site, site: t.site, name: label(t) };
        return openPage('imperial');
      case 'dispatch':
        reply = r.dispatch(t.id, dest, n) || r.news[0].message;
        break;
      case 'transfer':
        reply = r.orderOfficer(general, { town: post ?? current }) || r.news[0].message;
        break;
      case 'recall':
        reply = '已下令 ' + r.recall(t) + ' 人返回原驻地';
        break;
      case 'follow':
        {
          const cash=r.coins;
          reply = r.issue(t,Number(b.dataset.price)) || label(t) + '驻军奉命随行 · 已付 '+(cash-r.coins)+' 钱';
        }
        break;
      case 'train':
        if (r.train(t.id, arg)) reply = '校场正在训练' + kindName[arg];
        break;
      case 'mark':
        return mark(t);
      case 'merchant':
      case 'recruiter':
      case 'doctor':
        return transact(t, id);
      case 'medicine': {
        const before = r.coins;
        reply = r.boostClinic(office, Number(b.dataset.price)) || '已花 ' + (before-r.coins) + ' 钱，驻军与随军疗伤速度提升至四倍';
        break;
      }
      case 'other':
        if (office) return transact(office, dialogue.kind === 'merchant' ? 'recruiter' : 'merchant');
        return mark(r.towns[dialogue.site.id], dialogue.kind === 'merchant' ? 'recruiter' : 'merchant');
      case 'leave':
        if (!office) return resume();
        office = dialogue = null;
        break;
      case 'ask': {
        const origin = office?.site || g.p;
        const enemy = r.list
          .filter((x) => !x.owned)
          .sort(
            (a, b) =>
              Math.hypot(a.site.x - origin.x, a.site.z - origin.z) - Math.hypot(b.site.x - origin.x, b.site.z - origin.z),
          )[0];
        root.querySelector('#speech').textContent =
          dialogue.kind === 'merchant'
            ? enemy
              ? '最近的敌军在' + label(enemy) + '，尚有 ' + r.garrison(enemy).length + ' 名守军。沿途小心游骑。'
              : '各地俱已归汉，商路畅通。'
            : '盾兵列前挡箭，弓手射盾兵时伤害减半。敌骑冲阵时，让矛兵迎击，对骑兵伤害提高五成。';
        return;
      }
      case 'buy':
        reply = r.buy(+arg, office) || '购得军粮 ' + arg + ' 份，带兵时自动分发';
        break;
      case 'recruit':
        reply =
          r.recruit(arg, office) ||
          '已付 ' +
            prices[arg] +
            ' 钱 · ' +
            kindName[arg] +
            '已驻守' +
            label(r.towns[dialogue.site.id]) +
            (dialogue.site.id === 'capital' ? '北门' : '营内');
        break;
      case 'hire':
        reply = r.hire(arg, office) || arg + '部已加入，随军出征';
        break;
    }
    refresh(false, id !== 'site' && id !== 'leave');
  };
  return { render, live };
}
