import { detour } from './detour.js';
import { inside } from './cities.js';

const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const defender = (u,id) => u.health && u.camp===id && !u.raid && !u.patrol && !u.march && !u.campaign && !u.dueling;
const halt = u => {
  u.lock=u.target=null;
  u.active=u.alert=false;
  u.speed=u.nextThink=u.retreat=0;
  u.velocity.set(0,0,0);
  u.vel.set(0,0,0);
  u.mode='idle';
};

// Only the local field observes the truce. Unrelated campaigns keep running.
export function createParley(g,collide,say) {
  let line=null, battle=null, retry=new Map();
  const gateFor=id=>g.siege.gates.find(c=>c.id===id);
  function candidate() {
    if(line || g.dead || g.transfer || g.duel.state) return null;
    let best=null, nearest=Infinity;
    for(const t of g.realm.list) {
      if(t.owned || retry.get(t.id)>g.time) continue;
      const gate=gateFor(t.id), d=distance(t.site,g.p);
      if(d>=nearest || (gate ? gate.mode==='breach'||inside(gate,g.p)||!inside(gate,g.p,35) : d>53||d<14)) continue;
      if(!g.enemies.some(u=>defender(u,t.id))) continue;
      best=t;nearest=d;
    }
    return best;
  }
  function assign(t,team) {
    const gate=gateFor(t.id), x=t.site.x, front=gate?.front ?? t.site.z+18;
    const slots=[];
    // Reserve wide lanes for horses, and leave rocks, towers and roadsides clear.
    for(let row=0;row<14 && slots.length<team.length;row++) {
      for(const col of [0,-1,1,-2,2,-3,3,-4,4]) {
        const dest={x:x+col*2.4,y:0,z:front+5+row*2.65};
        if(collide(dest,1,true)||distance(dest,g.p)<1.8)continue;
        slots.push(dest);
      }
    }
    if(slots.length<team.length)return null;
    const orders=new Map();
    for(const u of team) {
      const radius = (u.kind==='horse' || u.kind==='boss') ? .69 : .43;
      const dest=slots.shift();
      const path=detour(u.pos,dest,radius,collide,true);
      if(!path.length)return null;
      orders.set(u,{dest,path,depart:g.time+orders.size*.1});
    }
    return orders;
  }
  function begin(t,restoring=false) {
    const team=g.enemies.filter(u=>defender(u,t.id));
    if(!team.length)return;
    team.sort((a,b)=>Number(b.kind==='boss')-Number(a.kind==='boss') || Number(a.kind==='bow')-Number(b.kind==='bow'));
    const gate=gateFor(t.id), before=gate?.mode;
    if(gate)g.siege.answer(gate,true);
    const orders=assign(t,team);
    if(!orders) {
      if(gate)g.siege.answer(gate,before==='sortie');
      say('城外道路受阻，守军留城');
      return;
    }
    line={town:t,orders,ready:0,until:g.time+40,formed:0};
    battle=null;
    g.attack=null;
    g.cancelSweep();g.gear.cancel();
    g.gear.shots.length=0;
    for(const u of [...g.army.allies,...g.enemies]) if(held(u))halt(u);
    if(!restoring)g.realm.report(g.realm.label(t)+'应战 · 两军停手，待守军列阵',3);
  }
  function request() {
    const t=candidate();
    if(!t)return;
    const count=g.enemies.filter(u=>defender(u,t.id)).length;
    const nearby=g.army.allies.filter(u=>u.health&&distance(u.pos,t.site)<75).length;
    retry.set(t.id,g.time+60);
    const chance=count>=nearby+1 ? .78 : .4;
    if(Math.random()>=chance) {
      const gate=gateFor(t.id);
      if(gate)g.siege.answer(gate,false);
      g.realm.report(g.realm.label(t)+'拒绝出战 · 守军留城',3);
      return;
    }
    begin(t);
  }
  function held(u) {
    return !!line && u?.health && (line.orders.has(u) || u.following || distance(u.pos,line.town.site)<72);
  }
  function step(dt) {
    if(!line)return;
    const {town,orders}=line;
    if(town.owned || g.dead || distance(g.p,town.site)>95 || g.time>=line.until) {
      line=null;
      say('列阵中止 · 各部恢复原令');
      return;
    }
    let ready=0;
    for(const [u,{path,depart}] of orders) {
      if(!defender(u,town.id)){orders.delete(u);continue;}
      if(g.time<depart)continue;
      if(!path.length) {ready++;continue;}
      const p=path.at(-1), d=distance(u.pos,p), speed=u.kind==='horse'||u.kind==='boss'?7:4.5;
      const k=d ? Math.min(1,dt*speed/d) : 1;
      const dx=(p.x-u.pos.x)*k, dz=(p.z-u.pos.z)*k;
      u.yaw=Math.atan2(dx,dz);
      u.pos.x+=dx;u.pos.z+=dz;
      u.speed=Math.hypot(dx,dz)/dt;
      u.velocity.set(dx/dt,0,dz/dt);
      u.phase+=u.speed*dt*2;
      if(u.mode!=='walk'){u.mode='walk';u.since=g.time;}
      if(k===1)path.pop();
      if(!path.length){halt(u);u.yaw=0;ready++;}
    }
    line.ready=ready;
    if(ready!==orders.size)return;
    if(!line.formed)line.formed=g.time;
    if(g.time-line.formed<1.5)return;
    battle={orders,until:g.time+22};
    line=null;
    g.realm.report(g.realm.label(town)+'守军列阵完毕 · 开战',2.5);
  }
  function snapshot(){
    return {active:line?.town.id??null,retry:[...retry].filter(([,end])=>end>g.time)};
  }
  function valid(d){
    const site=id=>Number.isInteger(id)&&!!g.realm.towns[id];
    return d===undefined || !!(d && (d.active===null||site(d.active)) && Array.isArray(d.retry) &&
      d.retry.length<=g.realm.list.length && d.retry.every(pair=>Array.isArray(pair)&&site(pair[0])&&Number.isFinite(pair[1])));
  }
  function restore(d){
    line=battle=null;retry=new Map(d?.retry);
    const t=g.realm.towns[d?.active];
    if(t&&!t.owned)begin(t,true);
  }
  return {candidate,request,held,step,snapshot,valid,restore,
    engaging:u=>battle && g.time<battle.until && battle.orders.has(u),
    get active(){return line;}};
}
