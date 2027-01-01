import { episodes, secondsPerYear, speeds, yearName } from './chronicle.js';
import { grades, outfits } from './court.js';
import { siteName } from './world.js';

const styles = `
#journal {
  --brass:#cea468; --rule:#d9ad6845; --ivory:#fff0cd; --paper-ink:#412914;
  font-size:14px; color:var(--ivory); text-align:left; line-height:1.4;
}
#journal,#journal * {touch-action:pan-y}
#journal button {color:inherit;font:inherit;cursor:pointer;transition:background-color .14s,color .14s}
#journal button:focus-visible {outline:2px solid #dfa652;outline-offset:-3px}
#journal .roll,#journal .chronology,#journal .timebar {border:1px solid var(--rule);background:#120c0863}
#journal .roll {
  padding:12px 17px;display:flex;align-items:center;gap:15px;
  background:linear-gradient(100deg,#81342169,#3022197d 50%,#17110e89);
}
#journal .seal {
  flex:none;display:grid;place-items:center;
  width:47px;height:47px;border:1px solid #fed998;outline:1px solid #efbd77;
  outline-offset:-5px;background:#902b19;color:#ffe2a6;
  font:700 31px var(--font);transform:rotate(-3deg)
}
#journal .today {white-space:nowrap}
#journal .today strong {display:block;color:var(--gold);font:700 25px var(--font);letter-spacing:.06em}
#journal .today small {display:block;color:#e8d3b5;font-size:13px;margin-top:4px}
#journal .merits {margin-left:auto;display:grid;grid-template-columns:repeat(6,1fr);width:68%}
#journal .merits>div,#journal .merits>button {
  min-width:0;text-align:center;border-left:1px solid var(--rule);
  font-size:13px;color:#dcc09a;padding:2px 0;
}
#journal .merits b {display:block;font:bold 22px Georgia,var(--font);color:#ffebbc;margin-top:3px}
#journal .merits button b {font:bold 20px var(--font)}
#journal .merits button:hover {background-color:#97633038}
#journal .merits button b:after {content:'›';color:#daa362;font:20px Georgia;margin-left:4px}
#journal .leaves {
  display:grid;grid-template-columns:clamp(208px,26%,250px) minmax(0,1fr);
  gap:13px;margin:12px 0;min-height:clamp(294px,39vh,390px)
}
#journal .chronology {position:relative;background:linear-gradient(#30251c,#211712);overflow:hidden}
#journal .wall {position:absolute;width:100%;left:0;bottom:0;pointer-events:none}
#journal .indexhead {
  position:relative;display:flex;align-items:center;justify-content:space-between;
  height:43px;border-bottom:1px solid var(--rule);padding:0 13px;color:var(--gold);
  font:700 18px var(--font);letter-spacing:.08em
}
#journal .indexhead button {font:13px "Microsoft YaHei",sans-serif;color:#d7b786}
#journal .indexhead button:hover {color:#fff3c3}
#journal .records {position:absolute;inset:43px 0 0;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#a77f4a #201510}
#journal .records button {
  position:relative;width:100%;display:grid;grid-template-columns:minmax(0,1fr) auto;
  align-items:center;text-align:left;padding:9px 12px 10px 28px;gap:1px 6px;
  border-bottom:1px solid #d9ad6825;background:#201812d4
}
#journal .records button:hover {background:#4a3222}
#journal .records button[aria-pressed=true] {background:linear-gradient(95deg,#86331e,#502418f5);box-shadow:inset 3px 0 #ffd589}
#journal .records button:before {
  content:'';position:absolute;left:12px;top:calc(50% - 3px);width:6px;height:6px;
  border:1px solid #dbb176;transform:rotate(45deg)
}
#journal .records button[aria-pressed=true]:before {background:#ffdb97}
#journal .records small {grid-column:1 / -1;color:#d4b896;font:12px "Microsoft YaHei",sans-serif}
#journal .records b {font:700 17px var(--font)}
#journal .records span {color:#ffe1a1;font-size:12px}
#journal .records span[data-state=closed] {color:#d6bbab}
#journal .records span[data-state=done] {color:#b1dfbb}
#journal .leaf {
  display:flex;flex-direction:column;position:relative;isolation:isolate;
  border:1px solid #efc17e;color:var(--paper-ink);
  outline:1px solid #9160287d;outline-offset:-6px;
  background:
    radial-gradient(ellipse at 80% 70%,#ffefcd77,transparent 55%),
    repeating-linear-gradient(97deg,#92561209 0 1px,transparent 2px 6px),
    linear-gradient(108deg,#dcb783,#f4dfb7 22%,#ecd3a4 76%,#dfb987);
  box-shadow:inset 0 0 30px #b0723659,0 4px 12px #140a075c;
  padding:18px clamp(18px,3vw,31px);gap:11px
}
#journal .folio {display:flex;align-items:center;gap:12px;border-bottom:1px solid #8d592b61;padding-bottom:9px}
#journal .folio h3 {margin:3px 0 0;font:700 27px var(--font);letter-spacing:.08em;color:#40230e}
#journal .folio small {font-size:13px;letter-spacing:.025em;color:#734123}
#journal .stamp {
  flex:none;margin-left:auto;border:2px solid currentColor;outline:1px solid currentColor;
  outline-offset:-5px;text-align:center;padding:6px 9px;color:#9d2919;
  font:700 18px var(--font);letter-spacing:.08em;transform:rotate(-5deg)
}
#journal .stamp[data-state=done] {color:#225844}
#journal .stamp[data-state=closed] {color:#774d31}
#journal .entry {display:grid;align-items:start;grid-template-columns:auto 1fr;gap:10px}
#journal .entry b {
  margin-top:2px;font:700 15px var(--font);letter-spacing:.08em;color:#862b19;
  padding:2px 4px;border:1px solid #a24c31b8
}
#journal .entry p {color:var(--paper-ink);font:15px/1.72 "Microsoft YaHei",sans-serif}
#journal .entry.voice p {color:#57361d;font:600 17px/1.58 var(--font)}
#journal .entry.voice b {color:#315243;border-color:#4762459e}
#journal .orders {margin-top:auto;border-top:1px solid #8d592b61;padding-top:8px}
#journal .order-head {display:flex;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap}
#journal .order-head strong {font:700 17px var(--font)}
#journal .order-head .bounty:not(:empty) {display:inline-block;margin-left:9px;font-size:14px;padding:2px 8px;color:#fff0bd;background:#7e321e;border:1px solid #a05b32}
#journal .order-head small {font-size:13px;color:#714322;margin-left:9px}
#journal .pin {
  display:inline-flex;align-items:center;gap:6px;background:#852a18;color:#fff1d2;
  border:1px solid #661705;padding:7px 12px;font-weight:bold;box-shadow:inset 0 0 0 2px #f9c27d40
}
#journal .pin:hover {background:#a13d21}
#journal .duty {display:flex;gap:8px;align-items:baseline;margin-top:5px;line-height:1.5}
#journal .duty i {font-style:normal;font-size:12px;color:#714322;flex:none;min-width:14px;text-align:center}
#journal .duty[data-state=active] {font-weight:bold;color:#882513}
#journal .duty[data-state=active] i {color:inherit}
#journal .duty[data-state=done],#journal .duty[data-state=done] i {color:#225744}
#journal .timebar {
  display:flex;justify-content:space-between;align-items:center;
  gap:10px;padding:9px 12px;flex-wrap:wrap
}
#journal .control {display:flex;align-items:center;gap:11px}
#journal .control span {font-size:13px;color:#d6bd98}
#journal .control strong {display:block;color:#ffdd9d;font-weight:600}
#journal .rates {display:flex;border:1px solid #c1965b87}
#journal .rates button {min-height:35px;min-width:44px;padding:0 9px;font-weight:bold}
#journal .rates button+button {border-left:1px solid var(--rule)}
#journal .rates button:hover,#journal .skip:hover {background:#62482c}
#journal .rates button[aria-pressed=true] {color:#352010;background:#e9bf7e}
#journal .skip {border:1px solid #c6995d;color:#ffe9b8;background:#39281e;padding:8px 13px;font-weight:bold}
#journal .control .warn {color:#ffc092}
#journal .summary {font-size:14px;line-height:1.8}
#journal .summary strong {letter-spacing:.12em;color:#7c2919}
#journal .merits button[aria-expanded=true] {background:#823a21;color:#ffdf9d}
#journal .merits button[aria-expanded=true] b:after {content:'⌄'}
#journal .rankBook {flex:1;min-height:0;overflow:auto;margin-top:12px;border:1px solid #bf965c;
  background:linear-gradient(110deg,#f5e6c4,#ebce98);color:#402619;padding:18px 24px;scrollbar-width:thin}
#journal .rankHead {display:flex;align-items:center;flex-wrap:wrap;gap:10px}
#journal .rankHead h2 {font:700 25px var(--font);margin:0;color:#6d251a}
#journal .rankHead button {margin-left:auto;border:1px solid #9d7347;padding:5px 13px}
#journal .rankHead button:hover {background:#e4ba77}
#journal .rankBook progress {display:block;width:100%;height:9px;accent-color:#246654;margin:12px 0}
#journal .outfits {display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-bottom:12px}
#journal .outfits div {text-align:center;padding:6px 0;border:1px solid #ad8756;color:#694627;background:#e5cda45e}
#journal .outfits div[aria-current=true] {background:#782f24;color:#fff1c7;border-color:#782f24}
#journal .outfits strong {display:block;font-size:clamp(14px,1.3vw,18px)}
#journal .outfits small {font-size:clamp(11px,1vw,14px)}
#journal .rankBook table {border-collapse:collapse;width:100%;text-align:center;font-variant-numeric:tabular-nums}
#journal .rankBook :is(th,td) {padding:clamp(4px,.65vh,8px) 4px;border-bottom:1px solid #a9824b80}
#journal .rankBook thead {background:#553723;color:#fff0ce}
#journal .rankBook tbody th {font:700 17px var(--font)}
#journal .rankBook tr[aria-current=true] {background:#235548;color:#fff4cf}
#journal .rankBook p {margin-top:12px;font-size:13px;line-height:1.7;color:#5e3b1c}
@media(max-width:860px){
  #journal .merits {grid-template-columns:repeat(3,1fr);row-gap:8px;width:60%}
  #journal .rankBook {padding:12px 7px;font-size:12px}
  #journal .rankBook tbody th {font-size:15px}
  #journal .rankHead h2 {font-size:20px}
  #journal .rankBook :is(th,td) {padding:6px 2px}
}
@media(max-width:780px){
  #journal .roll {gap:10px;flex-wrap:wrap;padding:12px}
  #journal .merits {flex-grow:1}
  #journal .merits b,#journal .merits button b {font-size:18px}
  #journal .leaves {grid-template-columns:185px minmax(0,1fr)}
  #journal .records button {padding-left:22px;padding-right:8px}
  #journal .records button:before {left:8px}
  #journal .control {flex-grow:1;justify-content:space-between;flex-wrap:wrap}
  #journal .timebar {gap:10px 26px}
}
@media(max-width:640px){
  #journal .merits {width:100%;padding-top:9px;border-top:1px solid var(--rule)}
  #journal .merits>button {border-left:none}
  #journal .leaves {display:flex;flex-direction:column;gap:10px}
  #journal .chronology {max-height:175px}
  #journal .wall {display:none}
  #journal .records {position:relative;inset:auto;max-height:129px}
  #journal .records button {grid-template-columns:65px 1fr auto;min-height:42px;gap:4px;padding-block:8px}
  #journal .records small {grid-column:auto}
  #journal .records b {font-size:15px}
  #journal .leaf {padding:16px}
  #journal .folio h3 {font-size:23px}
  #journal .folio small {font-size:12px}
  #journal .entry {gap:7px}
  #journal .entry p {font-size:14px}
  #journal .control {gap:7px}
  #journal .rates button {min-width:37px;padding:0 6px}
  #journal .pin,#journal .skip {font-size:13px;padding:8px}
}
`;

// A woodcut behind the early, sparsely filled leaves of the register.
const wall = `
<svg class="wall" viewBox="0 0 250 195" aria-hidden="true">
  <circle cx="77" cy="62" r="39" fill="#a5532e" opacity=".48"/>
  <g fill="none" stroke="#b7854b" stroke-linecap="round" opacity=".7">
    <path d="M13 49h63m-39 4h62m6 17h80m-60 4h45M31 78h36m-50 4h19"/>
    <path d="M153 27q7-1 10 4 2-7 10-6m-35 15q4 0 7 4 3-6 8-5m31 9q6-2 9 2 3-5 9-5" stroke-width="1.4"/>
  </g>
  <path fill="#604226" d="M0 82l26-17 13 14 18-9 15 11 16-6 26 17 21-9 29 14 29-17 17 5 24-18 16 9v119H0Z"/>
  <path fill="#3e2d1d" d="M0 98l34-14 37 16 17-5 23 12 33 3 38-16 29 4 39-15v112H0Z"/>
  <g fill="#201712" stroke="#956337" stroke-linejoin="round">
    <path d="M0 145l40-13 22 5 27-17 36 9 25-14 29-6 71 26v60H0Z"/>
    <path d="M29 149l35-15 39 10 18-7 14 3v-10l20-7 3-30h34l3 25 55 24v36l-59-43-36 15-38 3-16 8-29-17-27 11Z"/>
    <path d="M151 94h48l-9-7-7-5h-14l-8 6Z"/>
    <path d="M165 93v-5h21v5m-12-12V58m0 2q11-7 22-1l-8 6 8 5q-12-4-22 0" fill="#a44525"/>
    <path d="M158 101h34m-36 13h38m-31-10v5m8-5v5m8-5v5m8-5v5"/>
  </g>
  <path fill="#18110e" d="M0 170l41-10 39 11 57-18 16 1 16-11 25-3 56 34v21H0Z"/>
</svg>`;

function status(entry, episode) {
  if (entry.done) return ['done', '已办'];
  if (entry.closed) return ['closed', '未竟'];
  return episode.steps.length ? ['active', '在办'] : ['final', '归田'];
}

export function createJournal(g, openPage, resume) {
  const root = document.getElementById('journal');
  root.innerHTML = `
    <style>${styles}</style>
    <div class="roll"></div>
    <section id="rankBook" class="rankBook" aria-label="军职晋升表" hidden></section>
    <div class="leaves">
      <div class="chronology">
        ${wall}
        <div class="indexhead">行伍年表<button type="button" data-action="now">回到本篇</button></div>
        <div class="records" role="group" aria-label="我的行伍年表"></div>
      </div>
      <div class="leaf" aria-live="polite"></div>
    </div>
    <div class="timebar"></div>`;
  const find = (s) => root.querySelector(s);
  const records = find('.records');
  const leaf = find('.leaf');
  const timebar = find('.timebar');

  function read(i) {
    const h = g.history;
    const entry = h.record[i];
    if (!entry) return;
    const e = episodes[i];
    const [state, badge] =
      i !== h.active && !entry.done && e.steps.length ? ['closed', '暂搁'] : status(entry, e);
    const selected = records.children[i];
    for (const item of records.children) item.setAttribute('aria-pressed', String(item === selected));
    // Only scroll the index. Moving the whole pause panel here hides the time controls on phones.
    if (selected.offsetTop < records.scrollTop) records.scrollTop = selected.offsetTop;
    else if (selected.offsetTop + selected.offsetHeight > records.scrollTop + records.clientHeight)
      records.scrollTop = selected.offsetTop + selected.offsetHeight - records.clientHeight;

    const objective = i === h.active && !h.objective?.done ? h.objective : null;
    const note = entry.done ? `前${entry.finished}年办妥` : entry.closed ? '可续办' : '';
    const bounty = entry.paid ? '已领 ' + entry.paid + ' 钱' :
      entry.credit ? '重办不重复发赏' : entry.done ? '' : '赏钱 ' + e.reward + ' 钱';
    const nav = objective
      ? `
      <button type="button" class="pin" data-action="pin">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d="M1 7 15 1 9 15 7 9Z"/>
        </svg>
        导航至${objective.point?.name || siteName(objective.site, h.bc)}
      </button>`
      : entry.done && e.bc === 99 && !entry.field
        ? '<button type="button" class="pin" data-action="take">重做接应 · 不重复计功</button>'
        : !entry.done && e.steps.length && i !== h.active
          ? '<button type="button" class="pin" data-action="take">续办这件差事</button>'
          : '';
    const tasks = e.steps
      .map((step, j) => {
        const done = j < entry.steps,
          active = objective && j === entry.steps;
        const state = done ? 'done' : active ? 'active' : 'waiting';
        const sign = done ? '✓' : active ? '◆' : entry.closed ? '—' : '◇';
        return `<div class="duty" data-state="${state}"><i>${sign}</i><span>${step.text}</span></div>`;
      })
      .join('');
    const summary = h.summary;
    const end = summary
      ? `
      <div class="summary"><strong>行伍小结</strong>　从军 ${episodes[0].bc - e.bc} 年，办妥差事 ${summary.merit} 件。<br>
        全军破敌 ${summary.kills} 人，校场练成新兵 ${summary.recruits} 人。</div>`
      : '';
    leaf.innerHTML = `
      <div class="folio">
        <div>
          <small>${yearName(e.bc)} · 前${e.bc}年 · ${h.age + h.bc - e.bc}岁</small>
          <h3>${e.title}</h3>
        </div>
        <div class="stamp" data-state="${state}">${badge}</div>
      </div>
      <div class="entry"><b>史实</b><p>${e.fact}</p></div>
      <div class="entry voice"><b>演义</b><p>${e.voice}</p></div>
      <div class="orders">${
        e.steps.length
          ? `
        <div class="order-head">
          <div><strong>差事</strong><b class="bounty">${bounty}</b><small>${entry.steps} / ${e.steps.length}　${note}</small></div>
          ${nav}
        </div>
        ${tasks}
        ${objective?.line ? `<p>◆ ${objective.text}<br>${objective.line}</p>` : entry.done && h.outcome(entry) ? `<p>记事 · ${h.outcome(entry)}</p>` : ''}`
          : end
      }
      </div>`;
  }

  function controls() {
    const h = g.history;
    if (h.ended) {
      timebar.innerHTML = `<span>生涯已录至${h.era}，仍可自由行走。</span>
        <button type="button" class="skip" data-action="atlas">查看军图</button>`;
      return;
    }
    const duration = (rate) => (rate ? `${secondsPerYear / rate} 秒一年` : '年份暂停');
    timebar.innerHTML = `
      <div class="control">
        <span><strong>年月流转</strong>${duration(h.rate)}</span>
        <div class="rates" role="group" aria-label="年月流转速度">
          ${speeds.map((n) => `<button type="button" data-rate="${n}" aria-pressed="${n === h.rate}" title="${duration(n)}">${n ? n + '×' : '暂停'}</button>`).join('')}
        </div>
      </div>
      <div class="control">
        ${h.objective ? '<span class="warn">推进后可从年表续办</span>' : ''}
        <button type="button" class="skip" data-action="advance">推进至下一史事 ›</button>
      </div>`;
  }

  const rankBook = find('#rankBook');
  function displayRanks(expanded) {
    const c = g.court;
    const toggle = find('[data-action="ranks"]');
    toggle.setAttribute('aria-expanded', String(expanded));
    rankBook.hidden = !expanded;
    find('.leaves').hidden = timebar.hidden = expanded;
    if (!expanded) return;
    const [goal, next] = grades.find(([threshold]) => threshold === c.threshold) || grades[0];
    const progress = c.threshold ? '距' + next + '还差 ' + (goal - c.earned) + ' 点' : '已达最高军职';
    rankBook.innerHTML = `
      <div class="rankHead"><h2>军职晋升</h2><span>最高 · ${grades[0][1]}　累计声望 ${c.earned}　${progress}</span>
      <button type="button" data-action="ranks">返回年表</button></div>
      <progress value="${Math.min(c.earned,goal)}" max="${goal}" aria-label="晋升进度"></progress>
      <div class="outfits" aria-label="晋升套装">${outfits.map(({rank,name},i) =>
        `<div aria-current="${c.tier === i}"><strong>${name}</strong><small>${rank} · ${i === c.tier ? '穿戴中' : i < c.tier ? '已解锁' : '待解锁'}</small></div>`
      ).join('')}</div>
      <table aria-label="历任军职"><thead><tr><th>军职</th><th>累计声望</th><th>俸禄</th><th>达成年份</th><th>进度</th></tr></thead>
      <tbody>${[...grades].reverse().map(([need,rank,pay]) => {
        const attained = c.earned >= need, now = c.rank === rank;
        const bc = c.promotions[rank];
        const year = !attained ? '—' : bc ? '前' + bc + '年' : '年份未记';
        return `<tr aria-current="${now}"><th scope="row">${rank}</th><td>${need}</td><td>${pay} 钱</td>
          <td>${year}</td><td>${now ? '现任' : attained ? '已达成' : '差 ' + (need-c.earned) + ' 点'}</td></tr>`;
      }).join('')}</tbody></table>
      <p>亲手破敌 +5　部下破敌 +1　完成差事 +4。上奏只消耗可用声望，军职按累计声望晋升。俸禄每 5 分钟发放。</p>`;
  }
  let stamp = '';
  const current = () =>
    [
      g.history.bc,
      g.history.chapter,
      g.history.merit,
      g.court.prestige,
      g.playerKills,
      g.kills,
      g.history.record.at(-1)?.steps,
      g.history.revision,
      g.history.ended,
    ].join('/');
  function render(keepRanks = false) {
    g.court.refresh();
    stamp = current();
    const h = g.history;
    const court = g.court;
    find('.roll').innerHTML = `
      <div class="seal" aria-hidden="true">漢</div>
      <div class="today"><strong>${h.era}</strong><small>前${h.bc}年 · ${h.age}岁 · ${h.stage}</small></div>
      <div class="merits">
        <button type="button" data-action="ranks" title="查看军职晋升表" aria-controls="rankBook" aria-expanded="false">军职<b>${court?.rank ?? h.rank}</b></button>
        <div>军功<b>${h.merit}</b></div>
        <div>亲手破敌<b>${g.playerKills ?? 0}</b></div>
        <div>部下破敌<b>${Math.max(0,g.kills - g.playerKills)}</b></div>
        <div>全军破敌<b>${g.kills}</b></div>
        <div>可用声望<b>${court?.prestige ?? 0}</b></div>
      </div>`;
    records.innerHTML = h.record
      .map((entry, i) => {
        const e = episodes[i];
        const [state, badge] =
          i !== h.active && !entry.done && e.steps.length ? ['closed', '暂搁'] : status(entry, e);
        return `<button type="button" data-record="${i}">
        <small>前${entry.bc}年</small><b>${e.title}</b><span data-state="${state}">${badge}</span>
      </button>`;
      })
      .join('');
    controls();
    read(h.active);
    displayRanks(keepRanks);
  }

  root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { record, rate, action } = button.dataset;
    const h = g.history;
    if (action === 'ranks') {
      const open = rankBook.hidden;
      displayRanks(open);
      if (!open) {
        find('[data-action="ranks"]').focus({preventScroll:true});
        read(Number(records.querySelector('[aria-pressed=true]')?.dataset.record ?? h.active));
      }
      return;
    }
    if (record !== undefined) return read(Number(record));
    if (action === 'take') {
      const i = records.querySelector('[aria-pressed=true]')?.dataset.record;
      if (i !== undefined) {
        h.take(Number(i));
        resume();
      }
      return;
    }
    if (rate !== undefined) {
      h.setRate(Number(rate));
      controls();
      find(`[data-rate="${rate}"]`)?.focus({ preventScroll: true });
    } else if (action === 'now') read(h.chapter);
    else if (action === 'atlas' || action === 'court') openPage(action);
    else if (action === 'advance') {
      h.advanceToEvent();
      g.court?.step?.();
      render();
    } else if (action === 'pin' && h.objective) {
      // The history shortcut toggles navigation. Reusing an existing route must keep it on.
      if (!g.waypoint?.duty) h.pin();
      resume();
    }
  });

  function live() {
    if (stamp === current()) return;
    const opened = records.querySelector('[aria-pressed=true]')?.dataset.record;
    render(!rankBook.hidden);
    if (opened !== undefined) read(Number(opened));
  }
  return { render, live };
}
