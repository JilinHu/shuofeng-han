import { createAtlas } from './atlas.js';
import { plans,inside } from './cities.js';
import { createNameplates } from './nameplates.js';
import { createWeaponHud } from './armory-view.js';
import { kindName, siteName } from './world.js';
import { actions, dist } from './battle.js';
import { V, clamp, sin, cos, pi, tau, abs, min, max } from './land.js';
const $ = (id) => document.getElementById(id);
const help = [
  ['方向键 / WASD', '步行和骑马都按视角移动，A/D 侧移'],
  ['移动鼠标', '直接环视，无需按键或拖动'],
  ['Home · C', '镜头回正 / 锁定或释放鼠标'],
  ['对准将士 · E', '步行、骑马均可命其随行或回防，左键可选中'],
  ['F · P', '召集本城驻军 / 人物近景'],
  ['1 · 2 · 3', '骑兵冲锋（三倍首击，15秒） / 弓手齐射（三箭，30秒） / 回防'],
  ['T · 滚轮', '战场俯瞰 / 拉近拉远'],
  ['5 · X · J', '城前谈判 / 邀战 / 金区出枪，五合三胜斩将'],
  ['I · E', '标记最近武器架 / 靠近换装'],
  ['左键 · J', '突刺、挥剑、拉弓或连射'],
  ['长按左键', '近战蓄力横扫，1.2 秒满力，松手出招'],
  ['按住右键', '持矛步战格挡、骑马冲锋，剑盾举盾，弓弩瞄准'],
  ['K · U', '按住 K 步战格挡或骑枪冲锋 / U 连弩换匣'],
  ['E · Q', 'E 交互或上马，Q 步行唤马、骑乘下马'],
  ['Shift · 空格', '疾跑 / 跳跃或勒马'],
  ['M · H · G', '军图派将 / 生涯 / 朝堂'],
  ['B · Z', '军府调兵、调将 / 分发军粮'],
  ['L', '存档、读档与导出备份'],
  ['O', '操作说明与镜头设置'],
  ['Y · N', '调整年速 / 标记当前差事'],
  ['V', '开关声音'],
];
function text(id, str) {
  const el = $(id);
  if (el.textContent !== str) el.textContent = str;
}
export function createHud(g, level, town) {
  const army = g.army;
  const sweepMeter = $('sweepMeter');
  const updateWeapon = createWeaponHud(g);
  let last = -1,
    until = -1,
    oldGuide = -1,
    hp = -1,
    sta = -1,
    oldPrompt = '',
    lastBars = -1,
    lastHit = -1;
  const point = V(),
    maps = createAtlas(g, level, town);
  const timeLeft = (t) =>
    Math.floor(max(0, t) / 60) + ':' + String(Math.max(0, Math.floor(t) % 60)).padStart(2, '0');
  const sections=[
    ['行军与视角',[0,1,2,6,13,14]],
    ['战斗与兵器',[7,8,9,10,11,12]],
    ['统兵与补给',[3,4,5,16]],
    ['政务与系统',[15,17,18,19,20]],
  ];
  $('keys').innerHTML = sections.map(([name,rows]) =>
    '<section><h2>'+name+'</h2>'+rows.map(i=>{
      const [key,desc]=help[i];
      return '<div class="row"><kbd>'+key+'</kbd><span>'+desc+'</span></div>';
    }).join('')+'</section>').join('');
  const updatePlates = createNameplates(g, level, $('hud'));
  function say(msg, s = 2.1) {
    text('toast', msg);
    $('toast').style.opacity = 1;
    until = g.time + s;
  }
  function project(el, q, y, camera) {
    point.set(q.x, y, q.z).project(camera);
    el.hidden = point.z < 0 || point.z > 1 || abs(point.x) > 0.99 || abs(point.y) > 0.97;
    if (!el.hidden) {
      el.style.left = 50 + 50 * point.x + '%';
      el.style.top = 50 - 50 * point.y + '%';
    }
  }
  function trainingRows(t){
    const s=g.realm.school(t);
    return army.training.map(({kind})=>{
      const state=s.full?'满编':s.qty[kind]>=s.quota[kind]?'满额':kind!==t.training?'待训':s.paused?'停训':timeLeft(s.left);
      return kindName[kind]+' '+s.qty[kind]+'/'+s.quota[kind]+' · '+state;
    });
  }
  function update(cam) {
    updateWeapon();
    const t = g.time,
      a = g.target,
      r = Number(g.ride);
    if (t > until && until > 0) {
      $('toast').style.opacity = 0;
      until = -1;
    }
    if (t - last > 0.091) {
      last = t;
      const h = g.history,
        c = g.court;
      text('yearLabel', '公元前' + h.bc + '年');
      text('eraMark', h.era);
      text('ageMark', h.age + '岁');
      text('rateMark', h.ended ? '终章' : h.rate ? h.rate + '×' : '停');
      $('annual').style.transform = 'scaleX(' + h.progress + ')';
      text('eventName', (h.active!==h.chapter?'续办 · ':'')+h.event.title);
      text('storyEra', h.objective && !h.entry.credit ? '赏 ' + h.event.reward + ' 钱' : h.stage + ' · 生涯');
      text(
        'duty',
        h.ended&&!h.objective
          ? '生涯已录成，按 H 回望一生'
          : h.objective
            ? h.objective.text + (g.waypoint?.duty ? '　✓' : '')
            : '差事已毕 · 功 ' + h.merit + '　查看行记',
      );
      text('repute', c.rank + '　声望 ' + c.prestige);
      text('gateAccess', c.canAttend() ? '上朝' : '驿奏');
      const realm = g.realm;
      text('landCount', '军府 ' + realm.list.filter((x) => x.owned).length + '/' + realm.list.length);
      text('purse', realm.coins + ' 钱');
      text('food', '粮 ' + realm.food);
      const edicts = [];
      if (army.rationSeconds) edicts.push('军粮 +10% ' + army.rationSeconds + '秒');
      else if (army.followers && realm.food) edicts.push('分粮倒计时 ' + Math.ceil(realm.rationLeft) + '秒');
      if (c.pending) edicts.push('驿奏 ' + c.eta() + '秒');
      if (realm.expedition?.returning) edicts.push('御驾回銮 · 长安');
      else if (c.remaining('imperial')) edicts.push('亲征 ' + c.remaining('imperial') + '秒');
      if (c.remaining('loan')) edicts.push('援军 ' + army.borrowedAlive + '人 ' + c.remaining('loan') + '秒');
      if (c.remaining('drill')) edicts.push('整训 ' + c.remaining('drill') + '秒');
      if (c.remaining('provisions')) edicts.push('粮草 ' + c.remaining('provisions') + '秒');
      $('activeOrders').hidden = !edicts.length;
      text('activeOrders', edicts.join('　'));
      maps.update();
      const city=plans.find(c=>inside(c,g.p));
      const gate=g.siege.local;
      const camp = gate?.site || (city && city.id!=='capital'?city.site:army.nearCamp);
      const place = camp
        ? siteName(camp, g.history.bc)
        : g.history.station
          ? siteName(g.history.station, g.history.bc)
          : null;
      const area = city?.id==='capital' && (Math.abs(g.p.x)>21||g.p.z>24||g.p.z<-12)?'长安外郭':
        place ||
        (g.p.z<-550?'漠北草原':g.p.x<-388?'西域':g.p.x>580&&g.p.z<0?'辽东':g.p.z>530?'岭南':g.p.z>145?(g.p.x<0?'巴蜀':g.p.x>330?'江东':'荆楚'):g.p.x>188?'关东':g.p.z < -12
          ? g.p.x < -100
            ? '河西走廊'
            : g.p.z < -245
              ? '大漠'
              : g.p.x > 80
                ? '北地边塞'
                : '关北原野'
          : abs(g.p.x) > 21 || g.p.z > 24
            ? '关中平原'
            : '长安校场');
      if ($('where').dataset.area !== area) {
        text('zone', area === '长安校场' ? '长安' : area);
        $('where').innerHTML = area + '　<kbd>M</kbd>';
        $('where').dataset.area = area;
      }
      const cd = max(0, army.volleyAt - t);
      text('volleyLabel', cd ? Math.ceil(cd) + ' 秒' : '齐射');
      $('reload').style.transform = 'scaleX(' + (1 - cd / 30) + ')';
      const rush = max(0, army.chargeAt - t);
      text('rushLabel', rush ? Math.ceil(rush) + ' 秒' : '冲锋');
      $('rushReload').style.transform = 'scaleX(' + (1 - rush / 15) + ')';
      $('rush').classList.toggle('active', army.order === 'charge');
      $('defend').classList.toggle('active', army.order === 'hold');
      $('overlook').classList.toggle('active', !!g.tactical);
      text('overviewLabel', g.tactical ? '返回' : '俯瞰');
      $('hud').classList.toggle('overview', !!g.tactical);
      const leader = army.chief;
      const bossShown = !!leader?.health,
        territory = camp && realm.towns[camp.id];
      const progress = territory?.progress || 0;
      $('occupation').hidden = !progress;
      $('occupation').firstChild.style.transform = 'scaleX(' + progress + ')';
      $('siege').classList.toggle('danger', bossShown || army.raid);
      $('hud').classList.toggle('portrait', g.portrait);
      text('alive', String(army.alive));
      text('expedition', String(army.followers));
      const yard=territory?.owned?territory:realm.towns.capital;
      const school=realm.school(yard);
      text('recruit',realm.label(yard)+' '+(school.full||school.paused?school.status:kindName[yard.training]+' '+timeLeft(school.left)));
      text(
        'mission',
        g.dead
          ? '原地复活　' + Math.ceil(g.dead-t) + ' 秒'
          : camp
            ? place +
              '　' +
              (progress
                ? (territory.owned ? '失守 ' : '占领 ') + Math.floor(progress * 100) + '%'
                : territory?.owned
                  ? territory.underAttack
                    ? '汉军迎敌'
                    : '汉军驻守'
                  : bossShown
                    ? '敌将 ' + leader.name
                    : territory?.blocked
                      ? '余敌 ' + territory.blocked + ' 人'
                      : '进营夺旗')
            : army.raid
              ? army.danger
                ? '北门接战　驰援守军'
                : '上郡　敌阵来袭'
              : area === '长安校场'
                ? '长安　校场练兵'
                : g.history.station
                  ? place + '　驿站'
                  : '汉军　自由行军',
      );
      $('bossBar').hidden = !bossShown;
      if (bossShown) $('bossHP').style.transform = 'scaleX(' + leader.health / leader.maxHP + ')';
      if(gate && !progress && !g.dead && !territory.owned) {
        const closed=gate.mode==='sealed';
        const offset=Math.round(Math.hypot(g.p.x-gate.x,g.p.z-gate.front));
        text('mission',place+'　'+(closed?'闭门坚守 · 南门 '+offset+' 米':gate.mode==='breach'?'城门已破 · 入城夺旗':inside(gate,g.p)?'巷战 · 清剿守军':'守军出城迎战'));
        if(closed){
          $('bossBar').hidden=false;
          $('bossHP').style.transform='scaleX('+gate.hp/gate.max+')';
        }
      }
      if(g.parley.active) text('mission',realm.label(g.parley.active.town)+'　守军出城迎战');
      const here = realm.home();
      text('allText', here ? '召集' + realm.label(here) : '本城随行');
      $('gather').title=here ? '召集本城驻军 · 随行费 '+realm.followCost(here)+' 钱' : '仅召集当前所在己方城池的空闲驻军';
      const wp = g.waypoint;
      $('nav').hidden = !wp;
      if (wp) {
        const deviation = Math.atan2(wp.x - g.p.x, g.p.z - wp.z) - g.angle;
        $('bearing').style.transform = 'rotate(' + deviation + 'rad)';
        text(
          'destination',
          (wp.officer ? '追踪 · ' : '') + wp.name + '　' + Math.round(dist(wp, g.p)) + ' 米',
        );
      }
      if ($('troopInfo').dataset.show !== String(g.tactical)) {
        $('troopInfo').hidden = !g.tactical;
        $('troopInfo').dataset.show = String(g.tactical);
      }
      if (g.tactical)
        text(
          'troopInfo',
          trainingRows(yard).join('\n'),
        );
      text(
        'condition',
        g.ride
          ? Math.round(g.speed * 3.6) + ' km/h'
          : t < g.buff
            ? '振军 ' + Math.ceil(g.buff - t) + 's'
            : g.sharp
              ? '利矛 ×' + g.sharp
              : '步战',
      );
      text('kills', String(g.kills));
    }
    if (t - lastBars > 0.027) {
      lastBars = t;
      updatePlates(cam);
    }
    if (hp !== g.health) {
      hp = g.health;
      $('hp').style.transform = 'scaleX(' + hp / g.maxHP + ')';
      text('health', String(hp));
    }
    let n = Math.round(g.energy);
    if (sta !== n) {
      sta = n;
      $('stamina').style.transform = 'scaleX(' + n / 100 + ')';
    }
    if (t - g.hurt < 0.6) $('red').style.opacity = clamp(1 - (t - g.hurt) * 1.88, 0, 1);
    if (t - g.hit < 0.5) {
      let v = (t - g.hit) * 2;
      let el = $('flash');
      el.textContent = g.flash;
      el.style.opacity = 1 - v;
      const swept = g.gear.ranged || g.flash.startsWith('横扫') || g.flash.startsWith('挥剑');
      el.classList.toggle('swept', swept);
      el.style.top = (swept ? 75 - v * 4 : 46 - v * 8) + '%';
      lastHit = t;
    } else if (lastHit > 0) {
      $('flash').style.opacity = 0;
      lastHit = -1;
    }
    let prompt =
      g.transfer || g.dead || g.windup || g.attack?.kind === 'sweep'
        ? ''
        : a?.kind === 'duty'
          ? g.history.work ? '' : a.prompt
        : a?.kind === 'trooper'
          ? a.unit === g.realm.imperialLead
            ? '天子 · ' + (g.realm.expedition?.returning ? '回銮长安' : '御驾亲征')
            : (a.unit.watch
                ? '巡哨 '
                : a.unit.elite
                  ? '御林军 '
                  : a.unit.officer || a.unit.courtGeneral
                    ? a.unit.commander + ' · '
                    : a.unit.borrowed
                      ? a.unit.commander + '部 '
                      : '') +
              kindName[a.unit.kind] +
              ' · ' +
              (a.unit.courtGeneral?'长安待聘':a.unit.watch ? '巡防中' : a.unit.elite ? '护驾中' : a.unit.following ? '回防' : g.realm.followFee(a.unit) ? '随行 '+g.realm.followFee(a.unit)+' 钱' : '随行')
          : a?.kind === 'rack' ? actions.rack
            : a?.kind === 'horse'
              ? '上马'
              : a?.kind === 'fire'
                ? a.active
                  ? '熄灭火盆'
                  : '点燃火盆'
                : a
                  ? a.kind === 'merchant' || a.kind === 'recruiter' || a.kind === 'doctor'
                    ? '与' + a.name + '交谈'
                    : actions[a.kind] || ''
                  : '';
    if (prompt !== oldPrompt) {
      $('prompt').hidden = !prompt;
      $('prompt').innerHTML = prompt ? '<kbd>E</kbd>' + prompt : '';
      text('use', prompt.length === 2 ? prompt : '交互');
      oldPrompt = prompt;
    }
    if (a && prompt && a.kind !== 'trooper' && a.kind !== 'duty') project($('marker'), a, a.h + 0.27, cam);
    else $('marker').hidden = true;
    const guideId = g.gear.kind + r;
    if (guideId !== oldGuide) {
      oldGuide = guideId;
      const [primary,secondary] = {spear:['突刺',r?'骑枪冲锋':'格挡'],sword:['挥剑','举盾'],
        bow:['松手放箭','瞄准'],crossbow:['按住连射','瞄准']}[g.gear.kind];
      text('attack',g.gear.kind==='bow'?'拉弓':g.gear.kind==='crossbow'?'连射':primary);
      $('sweep').hidden = !g.gear.ranged && (!r || g.gear.kind==='spear');
      text('sweep',secondary);
      text('alt', r ? '冲锋' : g.gear.kind==='sword'?'举盾':'格挡');
      text('call', r ? '下马' : '唤马');
    }
    if (g.windup || g.gear.draw) {
      const power = (g.windup || g.gear.draw).power;
      text('releaseLabel',g.gear.draw?'松开放箭':'松开横扫');
      sweepMeter.hidden = false;
      sweepMeter.classList.toggle('ready', power === 1);
      $('sweepFill').style.transform = 'scaleX(' + power + ')';
      text('sweepLabel', power === 1 ? '满力' : '蓄力');
      text('sweepPercent', Math.floor(power * 100) + '%');
    } else if (!sweepMeter.hidden) sweepMeter.hidden = true;
    text('charge', g.windup ? '' : g.charging ? '骑枪冲锋' : g.guard ? '格挡' :
      g.calling && a?.kind !== 'horse' ? '战马赶来中 · ' + Math.ceil(dist(g.p, g.horse.root.position)) + ' 米' : '');
  }
  return {
    say,
    resetClock() {
      last = lastBars = lastHit = until = -1;
      $('red').style.opacity = $('flash').style.opacity = $('toast').style.opacity = 0;
    },
    update,
    atlas: (live = false) => {
      if (live && !maps.live()) return;
      if (!live) maps.atlas();

    },
  };
}
