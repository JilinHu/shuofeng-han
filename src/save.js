import { capital, camps, landmarks } from './world.js';
import { yearName } from './chronicle.js';
import { legacyPins } from './geography.js';
export function createSaveData(g) {
  const sites = [capital, ...camps, ...landmarks];
  function savedWaypoint(wp) {
    if (!wp) return null;
    if(wp.column)return {column:wp.column};
    if (wp.officer) return g.realm.hired.get(wp.officer)?.health ? { officer: wp.officer } : null;
    return { x: wp.x, z: wp.z, name: wp.name, site: wp.site?.id ?? null, duty: !!wp.duty };
  }
  function snapshot() {
    return {
      format: 'shuofeng-campaign',
      version: 1,
      player: g.playerSave.snapshot(),
      history: g.history.snapshot(),
      army: g.army.snapshot(),
      realm: g.realm.snapshot(),
      court: g.court.snapshot(),
      waypoint: savedWaypoint(g.waypoint),
      parley: g.parley?.snapshot(),
      duel: g.duel?.snapshot() ?? null,
      duelRest: g.duel?.cooldown ?? 0,
    };
  }
  function valid(d) {
    if (!d || d.format !== 'shuofeng-campaign' || d.version !== 1) return false;
    const w = d.waypoint;
    if(w?.column!==undefined){
      if(!Number.isInteger(w.column)||w.column<1||w.column>4||Object.keys(w).length!==1)return false;
    }else if (w?.officer !== undefined) {
      if (typeof w.officer !== 'string' || Object.keys(w).length !== 1) return false;
    } else if (
      w !== null &&
      (!w ||
        !Number.isFinite(w.x) ||
        !Number.isFinite(w.z) ||
        Math.abs(w.x) > 2000 ||
        Math.abs(w.z) > 2000 ||
        typeof w.name !== 'string' ||
        w.name.length > 60 ||
        typeof w.duty !== 'boolean' ||
        (w.site !== null && !legacyPins.has(w.site) && !sites.some((s) => s.id === w.site)))
    )
      return false;
    return (
      g.playerSave.validateSave(d.player,d.army?.enemies?.length) &&
      g.history.validateSave(d.history) &&
      g.army.validateSave(d.army) &&
      g.realm.validateSave(d.realm, d.army) &&
      (!g.parley || g.parley.valid(d.parley)) &&
      !(d.duel && d.parley?.active != null) &&
      (d.duel == null || !!g.duel?.valid(d.duel, d)) &&
      (d.duelRest === undefined || (Number.isFinite(d.duelRest) && d.duelRest >= 0 && d.duelRest <= 10.0001)) &&
      (w?.officer === undefined ||
        d.realm.hired.some((i) => {
          const u = d.army.allies[i];
          return u.health > 0 && u.commander === w.officer;
        })) &&
      g.court.validateSave(d.court)
    );
  }
  // Keep saves as data only. Check the entire record before changing live objects.
  function decode(raw) {
    if (!raw || raw.length > 2000000) return null;
    try {
      const d = JSON.parse(raw);
      if (!Number.isSafeInteger(d.savedAt) || d.savedAt < 1 || d.savedAt > 8640000000000000 || !valid(d))
        return null;
      return d;
    } catch {
      return null;
    }
  }
  function encode() {
    const d = snapshot();
    if (!valid(d)) throw Error('状态不完整');
    return JSON.stringify(d);
  }
  function pack(text, stamp = Date.now()) {
    return text.slice(0, -1) + ',"savedAt":' + stamp + '}';
  }
  function restore(d) {
    g.duel?.end(true);
    g.playerSave.restore(d.player,d.army.enemies.length);
    g.history.restore(d.history);
    g.army.restore(d.army);
    g.realm.restore(d.realm);
    g.history.field.reset();
    g.court.restore(d.court);
    g.duel?.restore(d.duel, d.duelRest);
    g.parley?.restore(d.parley);
    const w = d.waypoint;
    g.waypoint = null;
    if(w?.column)g.realm.campaigns.track(w.column);
    else if (w?.officer) g.realm.trackOfficer(w.officer);
    else if (w?.duty) g.history.pin();
    else if (w) {
      const site = sites.find((s) => s.id === w.site) || legacyPins.get(w.site);
      g.waypoint = { x: w.x, z: w.z, name: w.name, duty: w.duty, site };
    }
    g.tactical = g.portrait = false;
  }
  function apply(d) {
    if (!valid(d)) throw Error('无法识别此存档');
    const before = JSON.parse(JSON.stringify(snapshot()));
    try {
      restore(d);
    } catch (err) {
      restore(before);
      throw err;
    }
  }
  return { snapshot, valid, encode, pack, decode, apply };
}

export function createArchive(g, { resume, loaded, notice }) {
  const codec = createSaveData(g);
  const root = document.getElementById('archive');
  const key = 'shuofeng.han.';
  const date = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const fresh = JSON.parse(JSON.stringify(codec.snapshot()));
  let store = null,
    base = null,
    lastBody = '',
    fault = '',
    lastWarning = '',
    conflicted = false,
    baseValid = false,
    autoStamp = 0,
    pending = null,
    request = 0;
  const read = (id) => store?.getItem(key + id) ?? null;
  const short = (t) => date.format(t).replaceAll('/', '.');
  function warn(msg) {
    fault = msg;
    if (lastWarning !== msg) {
      notice(msg, 5);
      lastWarning = msg;
    }
    document.getElementById('saveStatus').textContent = '存档异常 · 按 L';
    document.getElementById('saveStatus').classList.add('error');
  }
  const unavailable = '无法写入浏览器，请按 L 导出文件备份';
  function ok(t) {
    fault = lastWarning = '';
    const status = document.getElementById('saveStatus');
    status.textContent = '已存档　' + short(t).slice(-8);
    status.classList.remove('error');
  }
  function boot() {
    try {
      store = window.localStorage;
      base = read('auto');
      const current = codec.decode(base);
      const d = current || codec.decode(read('prior'));
      if (!d) {
        if (base || read('prior')) warn('未能读取原存档，按 L 检查手动存档');
        return;
      }
      baseValid = !!current;
      autoStamp = current?.savedAt ?? 0;
      codec.apply(d);
      loaded();
      ok(d.savedAt);
      notice(
        (current ? '已续玩' : '已从上次备份恢复') +
          ' · ' +
          g.history.era +
          '　汉地 ' +
          g.realm.list.filter((t) => t.owned).length +
          ' 处',
        3.6,
      );
    } catch {
      warn('存档读取失败，按 L 查看备份');
    }
  }
  // One atomic key for the whole campaign. Rotate only a known good copy into the backup.
  function save() {
    if (!store) {
      warn(unavailable);
      return false;
    }
    try {
      if (read('auto') !== base) {
        conflicted = true;
        warn('另一页面已更新存档。本页暂停自动保存，按 L 处理');
        return false;
      }
      let body;
      try {
        body = codec.encode();
      } catch {
        warn('进度校验未通过，原有存档已保留');
        return false;
      }
      if (body === lastBody && !fault) return true;
      const stamp = Date.now(),
        raw = codec.pack(body, stamp);
      if (baseValid && base) store.setItem(key + 'prior', base);
      store.setItem(key + 'auto', raw);
      base = raw;
      autoStamp = stamp;
      baseValid = true;
      lastBody = body;
      ok(stamp);
      return true;
    } catch {
      warn(unavailable);
      return false;
    }
  }
  function start() {
    boot();
    setInterval(() => {
      if (!document.hidden) save();
    }, 10000);
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) save();
    });
    window.addEventListener('storage', (e) => {
      if (e.key === key + 'auto' && e.newValue !== base) {
        conflicted = true;
        warn('另一页面已更新存档。本页暂停自动保存，按 L 处理');
        if (!root.hidden) render();
      }
    });
  }
  function info(d) {
    const owned = d.realm.towns.filter((t) => t.owned).length;
    const generals = d.realm.hired.map((i) => d.army.allies[i].commander);
    return `<h3>${yearName(d.history.bc)}<small>前${d.history.bc}年</small></h3>
       <p>汉地 ${owned}/${d.realm.towns.length}　兵力 ${d.army.allies.filter((a) => a.health && !a.watch && !a.campaign && !a.courtGeneral).length}</p>
       <p>${d.realm.coins} 钱　军粮 ${d.realm.food} 份</p>
       <p>武将 ${generals.length ? generals.map((name) => escapeText(name)).join('、') : '尚未延请'}</p>`;
  }
  function escapeText(s) {
    const node = document.createElement('span');
    node.textContent = s;
    return node.innerHTML;
  }
  function button(action, title, disabled = false) {
    return `<button data-save="${action}" ${disabled ? 'disabled' : ''}>${title}</button>`;
  }
  function render(msg = '') {
    pending = null;
    request++;
    let rows = {};
    try {
      for (const id of ['auto', 'prior', '1', '2', '3']) {
        const raw = read(id);
        rows[id] = { raw, d: codec.decode(raw) };
      }
    } catch {
      store = null;
      warn(unavailable);
    }
    const auto = rows.auto?.d,
      prev = rows.prior?.d;
    const feedback = typeof msg === 'string' ? msg : '';
    root.innerHTML = `<div class="archiveHead"><div><small>大 汉　／　行 军 簿</small><h2>军中存档</h2></div>
     <div><strong>当前 · ${g.history.era}　前${g.history.bc}年</strong>
     <p>${g.realm.coins} 钱　军粮 ${g.realm.food} 份　汉地 ${g.realm.list.filter((t) => t.owned).length}/${g.realm.list.length}</p></div>
     ${button('now', '立即保存')}</div>
     <div class="autoLine"><div><b>自动存档</b><small>${auto ? short(auto.savedAt) : '尚未保存'}</small>
       <p>每 10 秒保存，重新打开自动续玩。离线期间时间暂停。</p></div>
       ${conflicted ? button('sync', '读取最新进度', !auto) : button('prior', '读上一次备份', !prev)}</div>
     <div id="saveSlots">${['1', '2', '3']
       .map((id, i) => {
         const d = rows[id]?.d,
           exists = !!rows[id]?.raw;
         return `<article><div class="archiveName"><i>${'壹贰叁'[i]}</i><b>手动存档 ${id}</b></div>
        <div class="archiveSummary">${d ? info(d) : `<div class="unused">${exists ? '此存档无法读取' : '空档位'}</div>`}</div>
        <time>${d ? short(d.savedAt) : '　'}</time><div>${button('write' + id, exists ? '覆盖' : '存入', !store)}${button('read' + id, '读取', !d)}</div></article>`;
       })
       .join('')}</div>
     <div class="archiveFile">${button('export', '导出当前进度')}${button('import', '导入存档文件')}
     <input type="file" id="openCampaign" hidden accept=".json,application/json">${button('restart', '重新开局')}</div>
     <p class="archiveTip">存档保存在当前浏览器中。更换设备、移动游戏或清理浏览数据前，请先导出备份。</p>
     <div id="archiveNote" role="status"></div><div id="archiveConfirm" hidden></div>`;
    const note = root.querySelector('#archiveNote');
    note.textContent = [fault, feedback].filter(Boolean).join('　');
    note.hidden = !note.textContent;
    if (fault) note.classList.add('issue');
    root.querySelector('#openCampaign').onchange = async (e) => {
      const file = e.target.files[0],
        token = request;
      if (!file) return;
      try {
        if (file.size > 2000000) throw Error();
        const raw = await file.text();
        if (token === request && !root.hidden) load(raw, '导入文件');
      } catch {
        if (token === request) render('文件过大或无法读取，当前进度未变。');
      }
    };
  }
  function ask(message, action, fn) {
    const box = root.querySelector('#archiveConfirm');
    box.hidden = false;
    box.innerHTML = `<b></b><div>${button('cancel', '取消')}${button('confirm', action)}</div>`;
    box.querySelector('b').textContent = message;
    pending = fn;
    box.querySelector('button').focus();
    box.scrollIntoView({ block: 'nearest' });
  }
  function load(raw, label) {
    const d = codec.decode(raw);
    if (!d) {
      render('无法识别此存档。当前进度与原存档均未改变。');
      return;
    }
    ask(
      `${label} · ${short(d.savedAt)} · 前${d.history.bc}年，汉地 ${d.realm.towns.filter((t) => t.owned).length} 处。将替换当前进度，保留手动存档。`,
      '确认读取',
      () => replace(d, label === '读取最新进度'),
    );
  }
  function replace(d, sync = false) {
    if (sync) {
      base = read('auto');
      const updated = codec.decode(base);
      if (!updated) {
        render('最新进度不可用');
        return;
      }
      d = updated;
      baseValid = true;
      conflicted = false;
    }
    try {
      codec.apply(d);
    } catch {
      render('此存档不完整，未替换当前进度。');
      return;
    }
    lastBody = '';
    loaded();
    const saved = save();
    resume();
    notice(
      saved ? (d === fresh ? '新生涯 · 长安校场' : '已读档 · ' + g.history.era) : '进度已载入。' + fault,
      4,
    );
  }
  function write(id) {
    if (!store) return;
    const raw = codec.pack(codec.encode());
    store.setItem(key + id, raw);
    save();
    render('已写入手动存档 ' + id + '，自动保存不会覆盖此档。');
  }
  function download() {
    const raw = codec.pack(codec.encode());
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
    link.download = '从军行-前' + g.history.bc + '年-' + short(Date.now()).replace(/[^0-9]/g, '') + '.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    render('已请求下载存档文件，请妥善保管。');
  }
  root.onclick = (e) => {
    const b = e.target.closest('[data-save]');
    if (!b || b.disabled) return;
    const a = b.dataset.save,
      id = a.slice(-1);
    try {
      if (a === 'confirm') {
        const fn = pending;
        pending = null;
        fn?.();
        return;
      }
      if (a === 'cancel') {
        render();
        return;
      }
      if (a === 'now') {
        render(save() ? '已保存当前进度。' : '');
        return;
      }
      if (a === 'export') {
        download();
        return;
      }
      if (a === 'import') {
        root.querySelector('#openCampaign').click();
        return;
      }
      if (a === 'restart') {
        ask('将从公元前 141 年重新开始，自动存档将被替换。保留三个手动存档。', '确认新开局', () =>
          replace(fresh),
        );
        return;
      }
      if (a === 'prior') {
        load(read('prior'), '恢复上一次备份');
        return;
      }
      if (a === 'sync') {
        load(read('auto'), '读取最新进度');
        return;
      }
      if (a.startsWith('read')) {
        load(read(id), '读取手动存档 ' + id);
        return;
      }
      if (a.startsWith('write')) {
        if (!read(id)) write(id);
        else ask('将用当前进度覆盖手动存档 ' + id + '。', '确认覆盖', () => write(id));
      }
    } catch {
      render('操作没有完成，请检查浏览器的存储权限与可用空间。');
    }
  };
  function live() {
    const header = root.querySelector('.archiveHead');
    if (!header) return;
    header.querySelector('strong').textContent = '当前 · ' + g.history.era + '　前' + g.history.bc + '年';
    header.querySelector('p').textContent = g.realm.coins + ' 钱　军粮 ' + g.realm.food +
      ' 份　汉地 ' + g.realm.list.filter((t) => t.owned).length + '/' + g.realm.list.length;
    if (autoStamp && !conflicted && !fault) root.querySelector('.autoLine small').textContent = short(autoStamp);
  }
  return { start, render, save, codec, live };
}
