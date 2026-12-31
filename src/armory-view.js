import { weapons, capacity, reloadTime } from './weapons.js';
const items = [
  ['spear','长锋破阵','左键突刺 · 长按重击','右键 · 步战格挡 / 骑马冲锋','<path d="M15 84 117 15" stroke-width="4"/><path d="m102 23 25-11-17 19Z" fill="#e9e0c6"/><path d="M97 28q-13-2-25 13l28-8" fill="#c54327" stroke="none"/>'],
  ['sword','近身攻守','左键挥剑 · 长按重击','按住右键举盾','<path d="m14 87 85-72-8 15-59 52-6-6 63-53 10-8M19 68l20 20"/><path d="M95 22 121 32v25q0 21-26 33Q69 78 69 57V32Z" fill="#842e20"/><path d="M95 29 114 37v20q0 15-19 25Q76 72 76 57V37Z" fill="#312623"/><circle cx="95" cy="53" r="9" fill="#bd8641"/><path d="M95 39v28m-14-14h28"/>'],
  ['bow','远射强弓','按住左键拉弓','松手放箭 · 右键瞄准','<path d="M78 8C100 23 53 20 48 50 53 80 100 77 78 92" stroke-width="4"/><path d="m78 9 37 41-37 41M115 50H22" stroke-width="1.2"/><path d="M13 50 30 44v12Z" fill="#e9e0c6"/><path d="m100 50 10-6h10l-9 6 9 6h-10Z" fill="#bc4126"/>'],
  ['crossbow','十矢连发','按住左键连射','右键瞄准 · U 换匣','<g transform="rotate(32 70 50)"><path d="M14 32Q70 1 126 32" stroke-width="5"/><path d="M14 32 70 64 126 32" stroke-width="1.2"/><path d="M65 10h10v83H65Z" fill="#a85b2a"/><path d="M58 28h24v41H58Z" fill="#792e1e"/><path d="M58 35h24m-24 25h24M70 4v40"/><path d="M70 1 65 13h10Z" fill="#fff0ca"/></g>'],
];
const $=id=>document.getElementById(id);
export function createArmory(g,open,close,say) {
  const panel=$('armory'), gear=g.gear;
  panel.innerHTML='<div class="armHead"><b>武器架</b>主将专用　·　换装不消耗钱粮</div><div id="weaponList">'+
    items.map(([kind,subtitle,action,alt,art],i)=>'<button data-weapon="'+kind+'"><kbd>'+(i+1)+'</kbd><em>已装备</em><svg viewBox="0 0 140 100" fill="none" stroke="#e6bd78" stroke-width="2" stroke-linejoin="round">'+art+'</svg><strong>'+weapons[kind]+'</strong><small>'+subtitle+'</small><span>'+action+'</span><span>'+alt+'</span></button>').join('')+
    '</div><div class="armFoot"><span>骑马持矛时按住右键冲锋，其他武器仍可按住 K 冲锋。单挑时按 J 或左键出枪。</span><button id="hone">磨砺兵刃</button></div>';
  const buttons=[...panel.querySelectorAll('[data-weapon]')];
  g.onRack=()=>{
    for(const b of buttons) b.classList.toggle('chosen',b.dataset.weapon===gear.kind);
    open('armory');
  };
  for(const b of buttons) b.onclick=()=>{
    const ok=gear.equip(b.dataset.weapon);
    close();
    if(!ok) say('请靠近己方武器架');
  };
  $('hone').onclick=()=>{
    const valid=!!gear.nearest();
    if(valid) g.sharp=5;
    close();
    say(valid?'兵刃已利 · 接下来 5 次近战命中伤害提高':'请靠近己方武器架');
  };
  function locate(){
    const r=gear.nearest(2000);
    if(!r) return;
    g.waypoint={x:r.x,z:r.z,name:'武器架'};
    say('已标记最近的武器架 · 靠近「武」旗按 E');
  }
  $('kit').onclick=()=>{if(gear.nearest())g.onRack();else locate();};
  return { locate, choose(code){
    if (/^(Digit|Numpad)[1-4]$/.test(code)) buttons[Number(code.at(-1))-1].click();
  }};
}

export function createWeaponHud(g) {
  const gear=g.gear, kit=$('kit'), marks=$('bolts'), caption=$('weaponState');
  const ring=$('looseRing'), hit=$('arrowHit'), note=$('shotNote');
  for(let i=0;i<capacity;i++) marks.append(document.createElement('i'));
  let lastKind='', count=-1;
  return () => {
    const kind=gear.kind, rapid=kind==='crossbow';
    if(lastKind!==kind) {
      lastKind=kind;
      $('weaponName').textContent=weapons[kind];
      marks.hidden=!rapid;
      $('aim').classList.toggle('ranged',gear.ranged);
    }
    if(rapid && count!==gear.ammo){
      count=gear.ammo;
      for(let i=0;i<capacity;i++) marks.children[i].classList.toggle('loaded',i<count);
    }
    const value=rapid ? (gear.reload ? '换匣 '+Math.max(0,gear.reload-g.time).toFixed(1)+' 秒' : gear.ammo+' / '+capacity)
      : gear.draw ? '弓力 '+Math.round(gear.draw.power*100)+'%' : 'I 寻武器架';
    if(caption.textContent!==value) caption.textContent=value;
    kit.classList.toggle('loading',!!(rapid && gear.reload));
    if(rapid && gear.reload) kit.style.setProperty('--fill',1-(gear.reload-g.time)/reloadTime);
    $('aim').classList.toggle('zoomed',gear.aim);
    const active=gear.ranged && !g.duel.state && !g.dead && !g.transfer && !g.charging;
    const elapsed=g.time-gear.fired, info=gear.feedback;
    const age=info ? g.time-info.at : Infinity;
    const pulse=active && elapsed>=0 && elapsed<(rapid?.15:.28);
    ring.toggleAttribute('hidden',!pulse);
    if(pulse){
      const u=elapsed/(rapid?.15:.28);
      ring.style.transform='translate(-50%,-50%) scale('+(.58+u*.79)+')';
      ring.style.opacity=1-u*u;
    }
    const visible=active && age>=0 && age<.47 && !gear.draw;
    note.hidden=!visible;
    hit.toggleAttribute('hidden',!visible || !info?.hit || age>.28);
    if(visible){
      note.style.opacity=Math.min(1,(.47-age)*6);
      if(note.textContent!==info.message)note.textContent=info.message;
      note.classList.toggle('confirmed',info.hit);
    }
  };
}
