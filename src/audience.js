import { proposals } from './court.js';
import { yearName } from './chronicle.js';
const $ = (id) => document.getElementById(id);
const hall = `<svg viewBox="0 0 880 142" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs>
<linearGradient id="silk" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#98633b"/><stop offset="1" stop-color="#ffda89"/></linearGradient>
<linearGradient id="vignette"><stop stop-color="#190e08" stop-opacity=".94"/><stop offset=".43" stop-color="#30130a" stop-opacity=".13"/><stop offset=".78" stop-color="#30130a" stop-opacity="0"/><stop offset="1" stop-color="#160c07" stop-opacity=".22"/></linearGradient>
<pattern id="tiles" width="7" height="9" patternUnits="userSpaceOnUse"><rect width="7" height="9" fill="#48271d"/><path d="M1 0v9" stroke="#82513a" stroke-width="1.6"/></pattern>
<g id="tower">
 <path fill="#6b3220" d="M-37 0h74v37h-74z"/>
 <path fill="#251a15" d="M-31 4h62v29h-62z"/>
 <path stroke="#bf7046" stroke-width="3" d="M-25 2v34m10 0V2M0 2v34m15 0V2m10 0v34"/>
 <path fill="url(#tiles)" stroke="#402419" stroke-width="2" d="M-61-6Q-41 2 -25-21L-26-25 -20-22H20L26-25 25-21Q41 2 61-6L54 2H-54Z"/>
 <path d="M-61-6L-53 2H53L61-6 M-26-26L-21-22H21L26-26" stroke="#d89345" stroke-width="1.6" fill="none"/>
 <path fill="#573021" d="M-46 35h92l5 12h-102z"/>
</g></defs>
<path fill="url(#silk)" d="M0 0h880v142H0z"/><circle cx="499" cy="54" r="34" fill="#ffefb4"/>
<path fill="#8b5339" opacity=".5" d="M0 100L290 50l70 30 48-30 48 26 42-15 58 21 190-36 137 31v70H0Z"/>
<path fill="#79503a" d="M0 112l240-25 55 15 98-35 130 31 112-33 61 21 137-44 50 42v64H0Z"/>
<path d="M0 115H881V148H0Z" fill="#47251a"/><path d="M335 106h550l-8 6H335Z" fill="#2c1b15"/>
<use href="#tower" transform="translate(410 91) scale(.66)"/><use href="#tower" transform="translate(789 77) scale(.92)"/>
<use href="#tower" transform="translate(610 80) scale(1.52 1.2)"/><use href="#tower" transform="translate(610 50) scale(1.11 .88)"/>
<path fill="#261610" d="M0 137H880V142H0ZM561 124h98l18 18H543Z"/>
<path d="M552 135h116m-111-6h106m-120 11h134" stroke="#97633a" stroke-width="2"/>
<path stroke="#3c2618" stroke-width="3" d="M475 123V55m236 67V55"/><path fill="#9a271b" d="M476 57h25v39l-12-6-13 6ZM712 57h25v39l-13-6-12 6Z"/>
<path fill="url(#vignette)" d="M0 0h880v142H0z"/>
</svg>`;
export function createAudience(g) {
  const c = g.court,
    h = g.history;
  let picked = 'drill',
    objectiveId = null,
    index = 0;
  const root = $('court');
  root.innerHTML = `<div class="palace">${hall}<div><small id="audienceDate"></small><h2 id="audienceHeading"></h2><p id="renown"></p></div></div>
 <div class="court-layout"><div><div id="petitions"></div><p class="court-guide">亲手破敌 +5　部下破敌 +1　办妥差事 +4</p></div>
 <div class="edict"><div class="edict-head"><b id="courtName"></b><span id="courtSeal">奏</span></div><p id="memorial"></p><div id="officers"></div><div id="decree"></div>
 <div class="signature"><span id="courtCost"></span><button id="submitEdict"></button></div></div></div>
 <div id="courtLog"></div>`;
  let lastReply, nextRefresh = 0;
  function render(reply = null, failure = '') {
    lastReply = reply;
    nextRefresh = g.time + (reply || failure ? 3 : 0.8);
    c.refresh();
    const atCourt = c.canAttend(),
      realm = g.realm,
      ex = realm.expedition;
    $('audienceDate').textContent = '长 安　／　未 央 宫　　' + h.era + ' · 前' + h.bc + '年';
    $('audienceHeading').textContent = !atCourt
      ? '驿传上奏'
      : h.ended
        ? '辅政议事'
        : ex
          ? '呈奏行在'
          : '朝见汉武帝';
    $('renown').textContent =
      c.rank +
      '　俸禄 ' + c.salary + ' 钱 / 5 分钟　可用声望 ' +
      c.prestige +
      '　累计 ' +
      c.earned +
      (c.threshold ? '　距晋升 ' + (c.threshold - c.earned) : '　已至最高军职');
    $('petitions').replaceChildren(
      ...proposals.map((p) => {
        const b = document.createElement('button'),
          time = c.remaining(p.id);
        b.dataset.petition = p.id;
        b.classList.toggle('chosen', picked === p.id);
        b.innerHTML =
          '<span>' +
          p.seal +
          '</span><b>' +
          p.title +
          '</b><small>' +
          (c.pending && c.log.at(-1).id === p.id ? '递送中 · ' + c.eta() + ' 秒' : p.id === 'imperial' && ex?.returning
            ? '回銮途中'
            : time
              ? '余 ' + time + ' 秒'
              : '耗声望 ' + p.cost + (p.id === 'loan' ? ' 起' : '')) +
          '</small>';
        b.onclick = () => {
          picked = p.id;
          render();
        };
        return b;
      }),
    );
    const item = proposals.find((p) => p.id === picked),
      imperial = picked === 'imperial',
      returning = imperial && ex?.returning,
      seconds = c.remaining(picked),
      active = seconds > 0 || (imperial && !!ex),
      loan = picked === 'loan',
      pending = c.pending && c.log.at(-1),
      sending = pending?.id === picked;
    const speaker = h.ended ? '辅政大臣' : '汉武帝';
    $('courtName').textContent = returning
      ? '御驾回銮'
      : reply
        ? speaker + '批复'
        : active
          ? '已准 · ' + item.title
          : '奏请' + item.title;
    $('courtSeal').textContent = reply || active ? '准' : '奏';
    $('memorial').textContent = returning
      ? '诏令班师，宿卫随驾，沿驿道返抵长安。'
      : reply || active
        ? item.answer
        : item.petition;
    if (sending) {
      $('courtName').textContent = pending.title;
      $('courtSeal').textContent = '驿';
      $('memorial').textContent = '奏章已交驿使，约 ' + c.eta() + ' 秒后生效。';
    }
    const people = c.officers();
    $('officers').hidden = (!loan && !imperial) || !!active || !!sending;
    if (imperial && !active && !sending) {
      const sites = realm.list.filter((t) => !t.owned);
      if (!sites.some((t) => t.id === objectiveId)) objectiveId = realm.chooseTarget()?.id;
      $('officers').replaceChildren(
        ...sites.map((t) => {
          const b = document.createElement('button');
          b.dataset.target = t.id;
          b.classList.toggle('picked', t.id === objectiveId);
          b.innerHTML = '<b>' + realm.label(t) + '</b><span>守军 ' + realm.garrison(t).length + ' 人</span>';
          b.onclick = () => {
            objectiveId = t.id;
            render();
          };
          return b;
        }),
      );
    }
    if (loan && !active && !sending)
      $('officers').replaceChildren(
        ...people.map((p, i) => {
          const b = document.createElement('button');
          b.classList.toggle('picked', i === index);
          b.innerHTML =
            '<b>' +
            p.commander +
            ' · ' +
            p.name +
            '</b><span>' +
            p.kinds.length +
            ' 人　耗声望 ' +
            p.cost +
            '</span>';
          b.onclick = () => {
            index = i;
            render();
          };
          return b;
        }),
      );
    let effect = item.desc;
    if (imperial && active && ex) {
      effect =
        (returning ? (ex.secured ? '已克复' : '撤离') : '亲征') +
        realm.label(ex.target) +
        ' · 随驾队伍尚有 ' +
        ex.group.filter((u) => u.health).length +
        ' 人。' +
        (returning
          ? '军图中的金色大纛显示御驾位置，回到长安后可再请亲征。'
          : '可在军图上查看金色大纛，攻克目标后自动班师。');
    } else if (imperial && !active && !sending && realm.towns[objectiveId])
      effect = '所选目标 · ' + realm.label(realm.towns[objectiveId]) + '。' + effect;
    if (loan && active) effect = c.commander + '部 · ' + g.army.borrowedAlive + ' 人在军中。' + effect;
    if (picked === 'drill') effect += ' 矛兵从 60 秒减至 39 秒。';
    $('decree').textContent = effect;
    const reason = failure || c.denial(picked, index);
    const price = c.cost(picked, index);
    const duration = (imperial ? '限时 ' : '维持 ') + item.seconds + ' 秒';
    $('courtCost').textContent = sending
      ? '已扣 ' + pending.cost + ' 声望 · 余 ' + c.prestige + ' 点'
      : returning
      ? '回銮途中 · 目的地长安'
      : active
        ? reply
          ? '已扣 ' + reply.cost + ' 声望 · 余 ' + c.prestige + ' 点'
          : '执行中 · 余 ' + seconds + ' 秒'
        : '消耗 ' + price + ' 声望　' + (reason || duration + ' · 递交后余 ' + (c.prestige - price));
    const btn = $('submitEdict');
    btn.disabled = !!reason || active;
    btn.textContent = returning ? '回銮中' : active ? '已颁诏' : pending ? '递送中'
      : reason ? '暂不可奏' : atCourt ? '呈上奏章' : '驿传上奏';
    const last = c.log.at(-1);
    const route = atCourt ? '长安面奏 · 即刻生效' : '距长安 ' + c.distance() + ' 米 · 约 ' + c.delay() + ' 秒后生效';
    $('courtLog').textContent = (pending
      ? pending.title + ' · 驿使在途，余 ' + c.eta() + ' 秒'
      : route + (last ? '　上次奏请 ' + yearName(last.bc) + ' ' + last.title : '')) +
      '。递交即扣声望，军职按累计声望晋升。两次上奏至少间隔 24 秒。';
  }
  $('submitEdict').onclick = () => {
    const result = c.request(picked, picked === 'imperial' ? objectiveId : index);
    if (result.ok) render(c.pending ? null : result.entry);
    else render(null, result.reason);
  };
  return {
    render,
    live() {
      if (g.time < nextRefresh) return;
      const focus = document.activeElement;
      const row = ['petitions', 'officers'].find((id) => $(id).contains(focus));
      const i = row && Array.from($(row).children).indexOf(focus);
      render(lastReply && c.remaining(picked) ? lastReply : null);
      if (row) $(row).children[i]?.focus({ preventScroll: true });
    },
    target() {
      picked = 'imperial';
      objectiveId = g.realm.chooseTarget()?.id;
    },
  };
}
