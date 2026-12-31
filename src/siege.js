import { Group as DoorGroup } from 'three';
import { box, egg, bake, clamp } from './land.js';
import { plans, inside } from './cities.js';
import { siteName } from './world.js';
const distance=(p,c)=>Math.hypot(p.x-c.x,p.z-c.front);
const modes=['quiet','sortie','sealed','breach'];
function door(side){
  const node=new DoorGroup();
  for(let i=0;i<8;i++)box(node,i%2?0x7d2b1b:0x882f1e,.493,5.5,.46,-side*(i+.5)*.5,2.75,0);
  for(let j=0;j<5;j++){
    box(node,0x382926,4,.152,.53,-side*2,.48+j*1.1,0);
    for(let i=0;i<6;i++)egg(node,0xb88134,.065,.068,.047,-side*(i+.5)*.666,.48+j*1.1,.28);
  }
  box(node,0x432721,.13,5.6,.53,-side*3.904,2.8,0);
  egg(node,0xac7934,.255,.27,.14,-side*3.5,1.99,.28);
  return bake(node,false);
}

// Install dynamic door colliders before the world builds its spatial grid.
export function createSiege(scene,level,g,burst,say,audio) {
  const gates=[];
  if(level.fortified)for(const plan of plans.slice(1)){
    const c={...plan,mode:'quiet',hp:0,max:plan.id===5?560:plan.id===0?265:390,last:0,owned:false,angle:1};
    c.hp=c.max;
    c.block={x:c.x,z:c.front,w:4.04,d:.37,h:-1,disabled:true,gate:c.id};
    level.obstacles.push(c.block);
    c.leaves=[-1,1].map(s=>{
      const m=door(s);
      m.position.set(c.x+4*s,0,c.front);
      m.scale.y=(c.h-.74)/5.5;
      scene.add(m);
      return m;
    });
    gates.push(c);
  }
  let next=0, local=null, chargeAt=-2;
  function set(c,mode) {
    c.mode=mode;
    c.block.h=mode==='sealed'?c.h:-1;
    c.block.disabled=mode!=='sealed';
    for(const leaf of c.leaves)leaf.visible=mode!=='breach';
  }
  const name=c=>siteName(c.site,g.history.bc);
  function step(dt) {
    if(!gates.length)return;
    for(const c of gates) {
      const target=c.mode==='sealed'?0:1;
      if(c.angle!==target || !c.posed) {
        c.angle+=clamp(target-c.angle,-dt*2,dt*2);
        for(let i=0;i<2;i++)c.leaves[i].rotation.y=(i?1:-1)*(-1.55*c.angle);
        c.posed=true;
      }
    }
    if(g.time<next)return;
    next=g.time+.18;
    local=null;
    for(const c of gates){
      const town=g.realm.towns[c.id];
      if(c.owned!==town.owned){
        c.owned=town.owned;c.hp=c.max;set(c,'quiet');
      }
      if(c.owned)continue;
      const near=inside(c,g.p,24)&&!g.dead;
      if(near)local=c;
      const inTown=near && inside(c,g.p,-.45);
      let present=0,invaded=inTown,defenders=0;
      for(const a of g.army.allies){
        if(!a.health || a.march?.mission==='回銮' || !inside(c,a.pos,19))continue;
        if(a.march && a.march.to!==c.id && !inside(c,a.pos))continue;
        if(!a.march && !a.following && !a.officer && !near)continue;
        present++;
        if(inside(c,a.pos,-.6))invaded=true;
      }
      if(!near&&!present) {
        if(c.mode!=='quiet' && g.time-c.last>55){set(c,'quiet');c.hp=c.max;}
        continue;
      }
      c.last=g.time;
      if(c.mode!=='quiet'||g.duel.state)continue;
      for(const e of g.enemies)if(e.health&&!e.march&&e.camp===c.id&&!e.patrol&&!e.raid&&inside(c,e.pos))defenders++;
      // A garrison with a comfortable numerical advantage may risk a sortie.
      // The two larger strongholds are more conservative than border posts.
      const sortie=invaded || !defenders || (defenders>present+3 &&
        (c.id===0 || c.id===2 || (Math.floor(g.time/70)+c.id)%3===0));
      set(c,sortie?'sortie':'sealed');
      if(near)say(name(c)+(sortie?' · 守军开门迎战':' · 守军闭门，攻破南门'),2.4);
    }
  }
  function damage(c,amount) {
    if(g.parley?.active || !c || c.mode!=='sealed')return false;
    c.hp=Math.max(0,c.hp-amount);c.last=g.time;
    if(distance(g.p,c)<48){
      burst({x:c.x+(Math.random()-.5)*4,z:c.front+.46},c.hp?9:34,'spark');
      audio.play('block');
      if(!c.hp)say(name(c)+' · 城门已破，入城清剿守军',3);
    }
    if(!c.hp)set(c,'breach');
    return true;
  }
  function hit(a,reach,amount,wide=false) {
    for(const c of gates){
      if(c.mode!=='sealed')continue;
      const dx=clamp(g.p.x,c.x-3.94,c.x+3.94)-g.p.x, dz=c.front-g.p.z;
      if(Math.hypot(dx,dz)>reach+.39 || Math.cos(Math.atan2(dx,dz)-a)<(wide?.1:.5))continue;
      if(Math.abs(g.p.x-c.x)>4.45)continue;
      return damage(c,amount);
    }
    return false;
  }
  function charge() {
    if(g.time>chargeAt+1.45 && hit(g.facing,3.24,73))chargeAt=g.time;
  }
  function obstacle(o){if(o.gate!==undefined)damage(gates.find(c=>c.id===o.gate),g.gear.kind==='bow'?12:4);}
  function barred(a,b){
    return gates.some(c=>c.mode==='sealed' && inside(c,a)!==inside(c,b));
  }
  function tactics(a,dt,steer,change) {
    if(!gates.length || a.dueling || a.lock)return false;
    const q=a.pos;
    for(const c of gates){
      if(c.owned||!inside(c,q,25))continue;
      const within=inside(c,q);
      if(a.enemy){
        if(a.camp!==c.id||a.patrol||a.raid||a.march)continue;
        if(c.mode==='sealed' && within && !inside(c,g.p) &&
            !g.army.allies.some(s=>s.health&&inside(c,s.pos))) {
          a.target=null;a.active=false;
          const z=c.front-4.3-2.2*Math.floor((a.i%12)/4);
          const x=c.x+((a.i%4)-1.5)*2.18;
          if(Math.hypot(q.x-x,q.z-z)>.25)steer(a,{x,z},3.5,.2,dt);
          else {a.speed=0;a.yaw=0;change(a,'idle');}
          return true;
        }
        if(c.mode==='sortie'&&within&&!inside(c,g.p)&&inside(c,g.p,26)&&!a.target&&!a.watch&&a.kind!=='boss') {
          steer(a,{x:c.x,z:c.front+4},4,.7,dt);
          return true;
        }
        continue;
      }
      if(within || c.mode!=='sealed')continue;
      if(!(a.march?.to===c.id || (a.following && c===local && (g.army.charging(a) || distance(g.p,c)<5))))continue;
      a.target=null;
      const dest={x:c.x+((a.i%5)-2)*1.22,z:c.front+1.95};
      if(Math.abs(q.x-c.x)<3.84 && q.z>=c.front && q.z<c.front+3.35){
        a.speed=0;a.yaw=Math.PI;
        if(g.time>a.cool) {
          change(a,'thrust');a.since=g.time;a.cool=g.time+1.36;
          const rush = g.army.charging(a);
          damage(c,Math.round((a.officer?19:10)*g.army.generalPower(a)*(rush?3:1)));
          if (rush) a.lanceReady = false;
        } else if(g.time-a.since>.56)change(a,'idle');
      } else steer(a,dest,g.army.charging(a)?15.5:4,.23,dt);
      return true;
    }
    return false;
  }
  // Route units approaching from the back around the curtain wall and then
  // through its opening. Following columns use separate lanes at the threshold.
  function route(p,x,z,i) {
    for(const c of gates){
      if(!inside(c,p,27))continue;
      const from=inside(c,p), to=inside(c,{x,z});
      const side=p.x<c.x?-1:1, lane=c.x+(i%3-1)*1.45;
      if(!from && (to || (Math.abs(x-c.x)<4 && Math.abs(z-c.front)<4))) {
        if(p.z<c.front-1 && Math.abs(p.x-c.x)>c.w-.5)
          return {x:c.x+side*(c.w+4),z:c.front+6};
        if(p.z<c.back+1)return {x:c.x+side*(c.w+5),z:c.back-4};
        if(Math.abs(p.x-c.x)>3)return {x:lane,z:c.front+5};
        if(to)return {x:lane,z:c.front-4};
      }
      if(from&&!to) {
        if(Math.abs(p.x-c.x)>3 || p.z<c.front-3.8)return {x:lane,z:c.front-3};
        return {x:lane,z:c.front+5};
      }
    }
    return null;
  }
  function snapshot(){return gates.map(c=>({id:c.id,mode:c.mode,hp:c.hp,last:c.last,owned:c.owned}));}
  function valid(s){
    return s===undefined || Array.isArray(s)&&s.length===gates.length&&s.every((v,i)=>v?.id===gates[i].id &&
      modes.includes(v.mode)&&Number.isFinite(v.hp)&&v.hp>=0&&v.hp<=gates[i].max&&
      (v.hp===0)===(v.mode==='breach')&&Number.isFinite(v.last)&&typeof v.owned==='boolean');
  }
  function restore(s){
    next=0;local=null;chargeAt=-2;
    gates.forEach((c,i)=>{
      const v=s?.[i];
      c.hp=v?.hp??c.max;c.last=v?.last??0;c.owned=v?.owned??false;
      set(c,v?.mode??'quiet');c.angle=c.mode==='sealed'?0:1;c.posed=false;
    });
  }
  function answer(c,open){
    if(c.mode!=='breach'){set(c,open?'sortie':'sealed');c.last=g.time;}
  }
  return {gates,answer,step,hit,charge,obstacle,barred,tactics,route,snapshot,valid,restore,get local(){return local;}};
}
