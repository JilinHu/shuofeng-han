import {ideal,windowSize} from './duel.js';
import {min,max,cos,sin,abs,clamp,hypot} from './land.js';

export function createDuelView(g,level,notice,clearInput) {
  const duel=g.duel, hud=document.getElementById('hud');
  const challenge=document.createElement('button');
  challenge.id='challenge';
  challenge.hidden=true;
  const talks=document.createElement('button'), commands=document.createElement('div');
  commands.id='fieldCommands';
  talks.id='parley';
  talks.hidden=true;
  talks.onclick=()=>{g.parley.request();document.getElementById('world')?.focus();};
  commands.append(talks,challenge);
  document.getElementById('siege').append(commands);
  const view=document.createElement('div');
  view.id='duelView';
  view.hidden=true;
  hud.append(view);
  view.innerHTML=`
    <div id="duelSelect" hidden>
      <small>阵 前 邀 战</small><h2></h2>
      <p>五合三胜。游标进入金区时按 J 或左键出枪，每合只认第一次攻击。</p>
      <p>越接近金线，伤害越高。错过时机将被反击。五合结束赢下至少三合即可斩将，气血耗尽则提前结束。</p>
      <div id="duelRoster"></div>
      <div class="duelFooter"><span>选择出战者，由你操控</span><button id="decline">取消 Esc</button></div>
    </div>
    <div id="duelField" hidden>
      <div id="match">
        <div class="champion"><b></b><div><i></i></div></div>
        <div id="versus"><small></small><strong></strong></div>
        <div class="champion"><b></b><div><i></i></div></div>
      </div>
      <div id="timing">
        <b id="orderCue"></b>
        <div id="duelTrack"><i></i><em></em></div>
        <div id="duelChoices"><button data-move="strike"><kbd>J</kbd> 出枪 <small>左键</small></button>
</div>
      </div>
    </div>`;
  const get=(id)=>view.querySelector('#'+id), select=get('duelSelect'), roster=get('duelRoster'),
    field=get('duelField'), cue=get('orderCue'), track=get('duelTrack'),
    bar=track.querySelector('em'), actions=[...field.querySelectorAll('button')];
  const fighters=[...view.querySelectorAll('.champion')].map(el=>({
    name:el.querySelector('b'), hp:el.querySelector('i')
  }));
  const score=get('versus').querySelector('strong'), round=get('versus').querySelector('small');
  let foe=null, participants=[], cameraSign=-1, lastLane=null, nextCheck=0;
  function set(el,text) { if(el.textContent!==text) el.textContent=text; }
  function hide() {
    foe=null;
    select.hidden=true;
    view.hidden=!duel.state;
    field.hidden=!duel.state;
    nextCheck=0;
  }
  function begin(u) {
    const reason=duel.start(u===g?'player':u?.commander,foe);
    if(reason) { hide(); notice(reason); return; }
    clearInput();
    hide();
    update();
  }
  function show() {
    if(g.parley.active)return;
    const rival=duel.enemy();
    if(!rival) return notice('靠近敌方守将至 48 米内，再按 X 邀战');
    if(duel.cooldown) return notice('整备中，还需 '+Math.ceil(duel.cooldown)+' 秒');
    if(g.dead || g.transfer || g.calling) return notice('请先停稳再邀战');
    participants=duel.choices();
    if(!participants.length) return notice('请先上马，或让一名武将靠近你再邀战');
    clearInput();
    if(document.pointerLockElement) document.exitPointerLock();
    foe=rival;
    view.hidden=select.hidden=false;
    challenge.hidden=field.hidden=true;
    select.querySelector('h2').textContent='迎战 · '+foe.name;
    roster.replaceChildren(...participants.map((u,i)=>{
      const btn=document.createElement('button');
      btn.innerHTML='<kbd>'+(i+1)+'</kbd> '+(u===g?'亲自出战':u.commander);
      btn.onclick=()=>begin(u);
      return btn;
    }));
  }
  challenge.onclick=show;
  get('decline').onclick=hide;
  for(const b of actions) b.onpointerdown=(ev)=>{
    ev.preventDefault();
    duel.input(b.dataset.move);
  };
  view.oncontextmenu=e=>e.preventDefault();
  function key(code) {
    if (foe) {
      if(code==='Escape') hide();
      else if(['KeyX','Enter'].includes(code)) begin(participants[0]);
      else if(/^(Digit|Numpad)[1-6]$/.test(code)) {
        const u=participants[Number(code.at(-1))-1];
        if(u) begin(u);
      }
      return true;
    }
    if(duel.state) {
      if(code==='primary'||code==='KeyJ') duel.input('strike');
      return true;
    }
    if(code!=='KeyX') return false;
    show();
    return true;
  }
  function update() {
    const s=duel.state;
    if(foe && (g.dead || foe!==duel.enemy())) hide();
    if(hud.classList.contains('dueling')!==!!s) hud.classList.toggle('dueling',!!s);
    view.hidden=!s && !foe;
    field.hidden=!s;
    const line=g.parley.active;
    if(line){
      talks.hidden=false;
      challenge.hidden=true;
      talks.disabled=true;
      set(talks,line.formed?'列阵已毕 · 即将开战':'两军停战 · 守军列阵 '+line.ready+' / '+line.orders.size);
      nextCheck=0;
      return;
    }
    if(!s) {
      lastLane=null;
      if(g.time>=nextCheck) {
        nextCheck=g.time+0.14;
        const town=g.parley.candidate();
        talks.disabled=false;
        talks.hidden=!town || !!foe;
        if(town)set(talks,'5　谈判 · '+g.realm.label(town));
        const rival=duel.enemy();
        challenge.hidden=!rival||!!foe||!!g.dead||!!g.transfer;
        if(rival) set(challenge,duel.cooldown ? '整备 '+Math.ceil(duel.cooldown)+' 秒'
          : 'X　邀战 '+rival.name);
      }
      return;
    }
    challenge.hidden=talks.hidden=true;
    fighters.forEach(({name,hp},i)=>{
      const u=s.pair[i];
      set(name,u===g?'我方 · 主将':i?u.name:u.commander);
      hp.style.transform='scaleX('+clamp(u.health/(u.maxHP||100),0,1)+')';
    });
    set(score,s.score.join('  ·  '));
    set(round,s.stage==='finish'?'五合已毕':'第'+['','一','二','三','四','五'][s.round]+'合 / 五合');
    const passing=s.stage==='pass', error=s.t-ideal;
    const live=passing && !s.mine && abs(error)<=windowSize;
    const active=s.mine && abs(s.mine.offset)<=windowSize;
    track.style.visibility=passing && !s.result?'visible':'hidden';
    bar.style.left=clamp(50+50*(s.mine?s.mine.offset:error)/ideal,0,100)+'%';
    track.firstChild.style.width=100*windowSize/ideal+'%';
    track.classList.toggle('ready',live||!!active);
    for(const b of actions) {
      b.disabled=!passing || !!s.result || !!s.mine;
      b.classList.toggle('chosen',s.mine?.action===b.dataset.move);
    }
    const result=s.result;
    let msg;
    if(s.stage==='form') msg='两骑列阵　·　金区内出手，越接近中线越好';
    else if(s.stage==='finish') msg=s.score[0]===s.score[1]?'不分胜负':s.score[0]>s.score[1]?'我方得胜':'敌将得胜';
    else if(s.stage==='turn') msg='回马再战　·　下一合准备';
    else if(result) msg=result.reason+(result.winner?'　·　敌将反击':'');
    else if(s.mine) msg=active ? '已出枪'
      : s.mine.offset<0?'出手过早':'出手过迟';
    else msg=live?'此刻出手！':error>windowSize?'错过时机':'游标进入金区时出手';
    set(cue,msg);
  }
  function camera(cam,focus) {
    const s=duel.state;
    const a=s.pair[0].pos || g.p, b=s.pair[1].pos;
    const midX=(a.x+b.x)/2, midZ=(a.z+b.z)/2;
    const {yaw,x,z}=s.lane, nx=cos(yaw),nz=-sin(yaw);
    if(lastLane!==s.lane) {
      lastLane=s.lane;
      // Choose the open side of the field, avoiding the rear of a gate or tent.
      const clearance=(sign)=>{
        let free=40;
        for(const o of level.obstacles) {
          if(o.disabled||o.h<1.5) continue;
          const dx=o.x-x,dz=o.z-z;
          const d=(dx*nx+dz*nz)*sign;
          if(d>0 && abs(dz*nx-dx*nz)<max(o.w,o.d)+3 && o.h>1.45+d*0.22)
            free=min(free,d-max(o.w,o.d));
        }
        return free;
      };
      cameraSign=clearance(1)>clearance(-1)?1:-1;
    }
    const d=hypot(a.x-b.x,a.z-b.z);
    const r=(5.1+0.77*Math.sqrt(d*d+4))*max(1,1.42/cam.aspect);
    focus.set(midX,1.55,midZ);
    cam.position.set(midX+nx*cameraSign*r+sin(yaw)*r*0.17,
      1.6+r*(s.stage==='form'?0.41:0.255),midZ+nz*cameraSign*r+cos(yaw)*r*0.17);
  }
  return { camera, update, hide, key, get choosing(){return !!foe;} };
}
