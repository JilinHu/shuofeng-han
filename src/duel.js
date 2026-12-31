import { V, pi, tau, sin, cos, atan2, hypot, abs, clamp, min, max } from './land.js';
import { detour } from './detour.js';
import { scaledDamage } from './army.js';
import { bounds } from './terrain.js';

// One continuous pass, then a half-circle at each end to bring both spear arms
// back to the inside of the lane. Distances are in metres and times in seconds.
export const run = 4.15, turnTime = 1.16, half = 12.6, side = 0.825;
const cross = run * Math.acos(1.55 / half) / pi;
export const ideal = cross - 0.54, windowSize = 0.25, tie = 0.045;
const point = (u) => u.pos || u.p;
const gap = (a,b) => hypot(a.x - b.x, a.z - b.z);
const facing = (a,b) => atan2(b.x-a.x,b.z-a.z);
const validHit = (v) => v && abs(v.offset) <= windowSize + 1e-8;
const opposite = (i) => 1 - i;
const phaseNames = ['form','pass','turn','finish'];

// Judge both inputs at the same instant, never by event delivery order.
export function decide(mine, theirs) {
  const pair = [mine, theirs].map((v) => validHit(v) ? v.action : null);
  const strikes = pair.map((v) => v === 'strike');
  if (strikes[0] && strikes[1]) {
    const diff = abs(mine.offset) - abs(theirs.offset);
    if (abs(diff) <= tie + 1e-8) return { winner: -1, reason: '同时出枪', factor: 0 };
    return { winner: Number(diff > 0), reason: '抢得先机', factor: 2 };
  }
  if (!strikes[0] && !strikes[1])
    return { winner: -1, reason: pair.every(Boolean) ? '双方守势' : '交错而过', factor: 0 };
  const i = Number(strikes[1]);
  return pair[1-i] === 'guard' ? {winner: 1-i, reason:'格挡反震', factor: 0.5}
    : {winner: i, reason:'突刺命中', factor: 2};
}

function mark(lane, along, across) {
  const { x,z,yaw } = lane;
  return V(x + along*sin(yaw) + across*cos(yaw), 0, z + along*cos(yaw) - across*sin(yaw));
}
const post = (lane, sign) => mark(lane, -half*sign, side*sign);
const wrap = (x) => atan2(sin(x), cos(x));
export function createDuel(g, { collide, wound, audio, burst, say }) {
  const A = g.army;
  let s = null, cooldown = 0, dustAt = 0;
  const enemy = () => {
    let nearest = null, d = 48;
    for (const u of g.enemies) if (u.kind === 'boss' && u.health && gap(g.p,u.pos) < d && !g.siege.barred(g.p,u.pos)) {
      nearest = u;
      d = gap(g.p,u.pos);
    }
    return nearest;
  };
  const ready = (u) => u === g ? g.ride : u?.health && u.officer && gap(u.pos,g.p) <= 48;
  function choices() {
    return [g, ...g.realm.hired.values()].filter(ready);
  }
  function laneFree(lane) {
    // The whole strip including both turns must be free of tents, stalls and walls.
    for (let k = -14; k <= 14; k++)
      for (const f of [-side, side]) if (collide(mark(lane,k,f), 1.35, true)) return false;
    return true;
  }
  function route(u, end) {
    const from = point(u);
    let path = detour(from, end, 0.68, collide, true);
    if (!path.length) {
      const rev = detour(end, from, 0.68, collide, true);
      if (rev.length) path = [end, ...rev.slice(1).reverse()];
    }
    return path;
  }
  function arena(a,b) {
    const p = point(a), q = point(b), angle = facing(p,q);
    let best, score = Infinity;
    for (const radius of [0, 7, 14, 21, 29]) {
      const count = radius ? 12 : 1;
      for (let k=0;k<count;k++) {
        const x = (p.x+q.x)*0.5 + radius*sin(k*tau/count),
          z = (p.z+q.z)*0.5 + radius*cos(k*tau/count);
        for (const offset of [0, 1, -1, 2, -2, 3, -3, 4]) {
          const lane = { x, z, yaw: angle + offset*pi/8 };
          const dist = gap(p,post(lane,1)) + gap(q,post(lane,-1));
          if (dist >= score || !laneFree(lane)) continue;
          let cost = dist;
          for (const team of [A.allies,g.enemies]) for (const u of team) {
            if (!u.health || u===a || u===b) continue;
            const dx=u.pos.x-x, dz=u.pos.z-z;
            if (abs(dx*sin(lane.yaw)+dz*cos(lane.yaw))<16 &&
                abs(dx*cos(lane.yaw)-dz*sin(lane.yaw))<4) cost += 4;
          }
          if (a !== g && gap(g.p,lane)<14) cost+=12;
          if (cost < score) { best=lane; score=cost; }
        }
      }
      if (best && score < radius*2 + 13) break;
    }
    return best;
  }
  function pose(u, mode, since=g.time) {
    if (u===g) {
      if (u.duelPose !== mode) { u.duelPose=mode; u.duelSince=since; }
    } else if (u.mode !== mode) { u.mode=mode; u.since=since; }
  }
  function lock(pair) {
    g.portrait = g.tactical = false;
    g.guard = g.charging = false;
    g.attack = A.selected = null;
    for (const u of pair) {
      u.dueling=true;
      u.speed=0;
      if (u !== g) {
        u.vel.set(0,0,0);
        u.alert = u.active = false;
        u.target=u.lock=null;
        u.retreat=u.stun=0;
      }
      pose(u,'idle');
    }
    for (const team of [A.allies,g.enemies]) for (const u of team) {
      if (u.target?.dueling || u.target===g) u.target=null;
      if (u.lock?.dueling || u.lock===g) {
        u.lock=null;
        u.alert=false;
        if (u.health) pose(u,'idle');
      }
    }
  }
  function start(name = 'player', foe = enemy()) {
    if (s || g.transfer || g.dead || g.p.y > 0.01 || g.calling) return '请先停稳再邀战';
    if (cooldown > g.time) return '整备中，还需 ' + Math.ceil(cooldown - g.time) + ' 秒';
    const a = name === 'player' ? g : g.realm.hired.get(name);
    if (!foe?.health || foe !== enemy()) return '请靠近一名敌将再邀战';
    if (!ready(a)) return a===g ? '请先上马，或选择随军武将' : '此将未在附近';
    const lane=arena(a,foe);
    if (!lane) return '场地过窄，请引敌将到开阔处';
    const routes=[route(a,post(lane,1)), route(foe,post(lane,-1))];
    if (!routes.every((p)=>p.length)) return '通道受阻，请在空地邀战';
    s = { pair:[a,foe], who:name, lane, routes, stage:'form', round:1, t:0, score:[0,0],
      mine:null, theirs:null, result:null };
    lock(s.pair);
    audio.play('neigh');
    return '';
  }
  function end(silent = false) {
    if (!s) return;
    const {pair, score} = s;
    for (const u of pair) {
      u.dueling=false;
      u.speed=0;
      u.velocity?.set(0,0,0);
      if (u === g) g.duelPose = null;
      else if (u.health) {
        u.wake=u.nextThink=0;
        u.cool=max(u.cool,g.time+0.55);
        pose(u,'idle');
      }
    }
    const hero = pair[0] === g ? '我方' : pair[0].commander;
    const result = pair[0].health <= 0 ? pair[1].name + '胜' : pair[1].health <= 0 ? hero + '胜'
      : score[0]===score[1] ? '平局' : (score[0]>score[1] ? hero : pair[1].name)+'胜';
    if (!silent) g.realm.report('决斗 · '+hero+' 对 '+pair[1].name+'　'+score.join(' 比 ')+'　'+result, 3.6);
    s=null;
    cooldown=g.time+10;
  }
  function input(action) {
    if (s?.stage !== 'pass' || s.mine || !['strike','guard'].includes(action) || s.result) return false;
    s.mine={action, offset:s.t-ideal};
    return true;
  }
  function beginPass() {
    s.stage='pass';
    s.result=s.mine=null;
    s.t=0;
    // Decide before the player commits. The rival never reads the player's button.
    s.theirs={action:Math.random()<0.7?'strike':'guard', offset:(Math.random()-0.5)*0.61};
    audio.play('charge');
  }
  function normal(u, victim) {
    if (u===g) return scaledDamage(63 + (g.buff>g.time?24:0) + (g.sharp>0?25:0), 'front', true);
    if (victim===g) return scaledDamage(28*A.weapon(u)*0.78,'front');
    const raw={boss:44, horse:37, shield:26, spear:33, bow:29}[u.kind];
    return scaledDamage(raw*A.weapon(u)*(victim.officer?0.86:1),'front');
  }
  function settle() {
    const result=s.result=decide(s.mine,s.theirs);
    if (!result.factor) return;
    const winner=s.pair[result.winner], loser=s.pair[opposite(result.winner)];
    const blocked=result.factor===0.5, attacker=blocked?loser:winner;
    const amount=max(1,Math.round(result.factor*normal(attacker,blocked?winner:loser)));
    if (attacker===g && g.sharp) g.sharp--;
    if (loser===g) wound(winner, amount, false, 0, true);
    else A.damage(loser, amount, facing(point(winner),point(loser)), 0, false,
      winner===g?'player':'melee', true);
    s.score[result.winner]++;
    if (blocked) { A.blocks++; audio.play('block'); }
    burst(s.lane,blocked ? 20 : 13,'clash');
  }
  function moveRider(u,x,z,yaw,dt) {
    const q=point(u);
    const dx=x-q.x, dz=z-q.z;
    u.speed=hypot(dx,dz)/dt;
    q.set(x,0,z);
    if (u===g) g.facing=yaw;
    else {
      u.yaw=yaw;
      u.velocity.set(dx/dt,0,dz/dt);
      u.phase+=tau*dt*u.speed/(u.speed<2.8?1.6:u.speed<6.3?2.55:4.85);
    }
    pose(u,u.speed>0.02?'walk':'idle');
  }
  function form(u,i,dt) {
    const path=s.routes[i], q=point(u);
    const yaw=u===g?g.facing:u.yaw;
    while(path.length && gap(q,path.at(-1))<0.025) path.pop();
    if (!path.length) {
      const angle=s.lane.yaw+pi*i;
      moveRider(u,q.x,q.z,yaw+wrap(angle-yaw)*min(1,dt*9),dt);
      return abs(wrap(angle-yaw))<0.045;
    }
    const goal=path.at(-1), angle=facing(q,goal);
    const heading=yaw+clamp(wrap(angle-yaw),-5*dt,5*dt);
    const speed=min(10,2.6+gap(q,path[0])*1.7)*max(0,cos(angle-heading));
    const d=min(speed*dt,gap(q,goal));
    moveRider(u,q.x+sin(angle)*d,q.z+cos(angle)*d,heading,dt);
    return false;
  }
  function ride(u,i,dt) {
    const sign=(i ? -1:1)*(s.round%2 ? 1:-1);
    const arc=s.stage==='turn'?pi*min(1,s.t/turnTime):0;
    const x=s.stage==='pass' ? -half*cos(pi*min(1,s.t/run)) : half + side*sin(arc);
    const q=mark(s.lane,sign*x,sign*side*cos(arc));
    const yaw=s.lane.yaw+(sign===1?0:pi)-arc;
    const previous=u.mode || u.duelPose, priorSince=u===g?g.duelSince:u.since;
    moveRider(u,q.x,q.z,yaw,dt);
    if(s.stage!=='pass') return;
    const move=i?s.theirs:s.mine;
    if (validHit(move) && s.t>=cross-0.29 && s.t<cross+0.32) {
      const mode=move.action==='strike'?'thrust':'guard';
      pose(u,mode,previous===mode ? priorSince : g.time-(s.t-cross+0.29));
    }
    if(u.speed>5 && g.time>=dustAt) burst(q,2,'dust');
  }
  function step(dt) {
    if (!s) return;
    if (!s.pair.every((u)=>u.health>0)) return end();
    s.t+=dt;
    if(s.stage==='form') {
      const left=form(s.pair[0],0,dt), right=form(s.pair[1],1,dt);
      if (left && right) beginPass();
      else if(s.t>22) { end(true); say('未能列阵，请移至空地再邀战'); }
      return;
    }
    if (s.stage==='finish') {
      if (s.t>1.2) end();
      return;
    }
    ride(s.pair[0],0,dt);
    ride(s.pair[1],1,dt);
    if (g.time>=dustAt) dustAt=g.time+0.09;
    if (s.stage==='pass') {
      if (s.t>=cross-0.26 && s.t-dt<cross-0.26 &&
          [s.mine,s.theirs].some((v)=>validHit(v) && v.action==='strike')) audio.play('swing');
      if(s.t>=cross && !s.result) settle();
      if(s.t>=run) {
        s.t=0;
        s.stage=s.round>=3 ? 'finish':'turn';
      }
    } else if(s.t>=turnTime) {
      s.round++;
      beginPass();
    }
  }
  // Nearby ranks give the riders room. Distant troops and other battles
  // continue normally, with no army-wide pathfinding or AI resets.
  function clearLane(u,dt) {
    if(!s) return false;
    const {x,z,yaw}=s.lane, q=u.pos;
    const dx=q.x-x, dz=q.z-z;
    if(abs(dx)>19 || abs(dz)>19 || abs(dx*sin(yaw)+dz*cos(yaw))>15.4) return false;
    const d=dx*cos(yaw)-dz*sin(yaw);
    if(abs(d)>3.6) return false;
    u.target=u.lock=null;
    u.active=u.alert=false;
    if (abs(d)<3.05) {
      const k=(d<0?-1:1)*dt*3.9;
      q.x+=cos(yaw)*k;
      q.z-=sin(yaw)*k;
      collide(q,u.kind==='horse'||u.officer||u.kind==='boss'?0.58:0.35);
      u.yaw=yaw+(k<0?-pi/2:pi/2);
      u.speed=3.9;
      u.phase+=dt*9;
      pose(u,'walk');
    } else { u.speed=0; pose(u,'idle'); }
    return true;
  }
  function snapshot() {
    if (!s || !s.pair.every((u)=>u.health>0)) return null;
    const {who, lane, stage, round, t, score, mine, theirs}=s;
    return {who, camp:s.pair[1].camp, lane:{...lane}, stage,round,t,score:score.slice(),
      mine:mine&&{...mine}, theirs:theirs&&{...theirs}};
  }
  function valid(d, save) {
    if (d==null) return true;
    const order=(v)=>v===null || (v && ['strike','guard'].includes(v.action) &&
      Number.isFinite(v.offset) && abs(v.offset)<2);
    const lane=d.lane;
    return !!(lane && [lane.x,lane.z,lane.yaw,d.t].every(Number.isFinite) &&
      abs(lane.x)<bounds.x && lane.z>bounds.north && lane.z<bounds.south && abs(lane.yaw)<10 &&
      phaseNames.includes(d.stage) && d.t>=0 && d.t<=({form:22,pass:run,turn:turnTime,finish:1.2})[d.stage] &&
      Number.isInteger(d.round) && d.round>=1 && d.round<=3 &&
      Array.isArray(d.score) && d.score.length===2 && d.score.every((n)=>Number.isInteger(n)&&n>=0&&n<=3) &&
      d.score[0]+d.score[1] <= d.round - Number(d.stage==='form'||(d.stage==='pass' && d.t<cross)) &&
      (d.stage!=='form' || (d.round===1 && d.mine===null)) &&
      (d.stage!=='turn' || d.round<3) && (d.stage!=='finish' || d.round===3) &&
      order(d.mine) && order(d.theirs) && ((d.stage==='form')===(d.theirs===null)) &&
      save.army.enemies.some((u)=>u.camp===d.camp && u.kind==='boss' && u.health) &&
      (d.who==='player' ? save.player.ride && save.player.health && !save.player.transfer
        : save.army.allies.some((u)=>u.health && u.officer && u.commander===d.who)));
  }
  function restore(d, rest = 0) {
    end(true);
    cooldown=g.time+rest;
    dustAt=0;
    if(!d) return;
    const a=d.who==='player'?g:g.realm.hired.get(d.who);
    const b=g.enemies.find((e)=>e.kind==='boss'&&e.camp===d.camp);
    const {x,z,yaw}=d.lane, lane={x,z,yaw};
    const copy=(v)=>v&&{action:v.action,offset:v.offset};
    if (!a?.health || !b?.health || !laneFree(lane)) return;
    const routes=d.stage==='form' ? [route(a,post(lane,1)),route(b,post(lane,-1))] : [];
    if(routes.some((p)=>!p.length)) return;
    const settled=d.stage==='turn'||d.stage==='finish'||(d.stage==='pass'&&d.t>=cross);
    s={who:d.who,pair:[a,b],lane,routes,stage:d.stage,t:d.t,round:d.round,score:d.score.slice(),
       mine:copy(d.mine),theirs:copy(d.theirs),result:settled?decide(d.mine,d.theirs):null};
    lock(s.pair);
  }
  return {start, end, input, step, enemy, choices, clearLane, snapshot, valid, restore,
    get state(){return s;}, get cooldown(){return max(0,cooldown-g.time);} };
}
