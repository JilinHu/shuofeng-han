import { V, sin, cos, clamp } from './land.js';

export const weapons = { spear:'长矛', sword:'剑盾', bow:'弓', crossbow:'连弩' };
export const capacity = 10, reloadTime = 2.4, interval = 0.18, bowTime = 0.86;
const mounted = e => e.kind === 'horse' || e.kind === 'boss';

// Projectiles are owned by the player, independent of the field archers and their volley orders.
export function createWeapons(g, level, audio, say, burst, blockedPath) {
  const shots = [], traces = [];
  const state = {
    kind:'spear', ammo:capacity, reload:0, next:0, fired:-10, aim:false, draw:null,
    get ranged(){ return this.kind === 'bow' || this.kind === 'crossbow'; },
    get raised(){ return this.ranged && (this.aim || this.draw || g.time < this.fired + 0.36); },
    shots, traces, feedback:null, lastPower:0,
    equip, step, trigger, cancel, updateShots, snapshot, valid, restore, nearest, requestReload:reload,
  };
  function nearest(range = 0) {
    if (g.transfer || g.dead || g.duel?.state) return null;
    let best = Infinity, near = null;
    for (const rack of g.racks) {
      if (rack.site && !g.realm.towns[rack.site.id]?.owned) continue;
      const d = (rack.x-g.p.x)**2 + (rack.z-g.p.z)**2;
      if (d < best && d <= (range || rack.reach)**2 && (range || !blockedPath(g.p,rack))) {
        best = d; near = rack;
      }
    }
    return near;
  }
  function equip(kind) {
    if (!nearest() || g.attack || g.windup || !Object.hasOwn(weapons,kind)) return false;
    state.kind = kind;
    state.fired=-10;
    state.feedback=null;
    if (g.waypoint?.name === '武器架') g.waypoint = null;
    cancel();
    g.guard = false;
    say('已装备 · ' + weapons[kind]);
    return true;
  }
  function cancel() {
    state.draw = null;
    state.aim = false;
  }
  function reload() {
    if (state.kind !== 'crossbow' || state.ammo === capacity || state.reload || g.duel.state || g.dead) return;
    state.reload = g.time + reloadTime;
  }
  function trigger() {
    if (!state.ranged || g.dead || g.transfer || g.charging || g.duel.state || g.time < g.stun ||
        g.time + 1e-8 < state.next || state.reload) return;
    if (state.kind === 'bow') {
      state.draw ??= { at:g.time, power:0 };
    } else if (state.ammo > 0) {
      fire(1);
      if (--state.ammo === 0) reload();
    }
  }
  function step(k, busy) {
    if (state.reload && g.time + 1e-8 >= state.reload) {
      state.ammo = capacity;
      state.reload = 0;
    }
    if (!state.ranged || busy || g.transfer || g.dead || g.duel.state || (g.ride && k.KeyK)) {
      cancel();
      return;
    }
    state.aim = !!k.alt;
    if (k.primary || k.KeyJ) trigger();
    if (state.draw) {
      state.draw.power = clamp((g.time - state.draw.at) / bowTime, 0, 1);
      if (!k.primary && !k.KeyJ) {
        fire(state.draw.power);
        state.draw = null;
      }
    }
  }
  function fire(power) {
    const bow = state.kind === 'bow', speed = bow ? 28 + power*29 : 49;
    const range = bow ? 26 + power*47 : 51;
    const start = g.p.clone();
    start.y += g.ride ? 2.32 : 1.43;
    const ca = cos(g.angle), sa = sin(g.angle);
    start.x += ca*0.17;
    start.z += sa*0.17;
    const origin = g.sight?.origin || start;
    const aim = g.sight?.dir || V(sa*cos(g.pitch),-sin(g.pitch),-ca*cos(g.pitch));
    // A narrow aim assist around the reticle. Resolve the arrow's actual
    // path below, so a sidestep, a closer unit or a wall can still stop it.
    const end = origin.clone().addScaledVector(aim,range);
    let best = Infinity, target = null;
    for (const e of g.enemies) {
      if (!e.health || e.dueling || e.pos.distanceToSquared(start) > range*range) continue;
      const x=e.pos.x-origin.x, z=e.pos.z-origin.z, y=(mounted(e)?1.88:1.12)-origin.y;
      const depth = x*aim.x + y*aim.y + z*aim.z;
      if (depth <= 0) continue;
      const offset = Math.sqrt(Math.max(0,x*x+y*y+z*z-depth*depth));
      const score = offset/(0.78+depth*0.048);
      if (score < 1 && score < best && !blockedPath(start,e.pos)) {
        best=score; target=e;
      }
    }
    if (target) {
      end.copy(target.pos);
      end.y += mounted(target)?1.88:1.12;
    }
    const velocity = end.sub(start).normalize().multiplyScalar(speed);
    if (target) velocity.y += 4.88*start.distanceTo(target.pos)/speed;
    const shot = {pos:start, velocity, life:range/speed, damage:(bow ? 32+power*58 : 31)+(g.buff>g.time?10:0),
      age:0, stopped:null, lodged:false, bow, kind:state.kind};
    shots.push(shot);
    traces.push(shot);
    state.lastPower=power;
    state.feedback={at:g.time, message:'已发射', hit:false};
    state.fired=g.time;
    state.next=g.time+(bow?0.32:interval);
    audio.play('swing');
  }
  function updateShots(dt) {
    for(let i=traces.length-1;i>=0;i--){
      const s=traces[i];
      if(s.stopped!==null && (g.time-s.stopped>(s.lodged?4:.26) || s.wall?.disabled))traces.splice(i,1);
    }
    for (let i=shots.length-1;i>=0;i--) {
      const shot=shots[i], a=shot.pos, v=shot.velocity;
      const dx=v.x*dt, dy=(v.y-4.88*dt)*dt, dz=v.z*dt;
      let stop=1.001, hit=null, obstacle=null;
      // Segment versus solid scenery. All distances are fractions of this tick.
      for (const o of level.obstacles) {
        if (o.h<=0 || Math.abs(o.x-a.x)>o.w+Math.abs(dx) || Math.abs(o.z-a.z)>o.d+Math.abs(dz)) continue;
        const x1=(o.x-o.w-a.x)/(dx||1e-9), x2=(o.x+o.w-a.x)/(dx||1e-9);
        const z1=(o.z-o.d-a.z)/(dz||1e-9), z2=(o.z+o.d-a.z)/(dz||1e-9);
        const t=Math.max(0,Math.min(x1,x2),Math.min(z1,z2));
        if (t<stop && t<=Math.min(1,Math.max(x1,x2),Math.max(z1,z2)) && a.y+dy*t<=o.h) {stop=t;obstacle=o;}
      }
      for (const e of g.enemies) {
        if (!e.health || e.dueling) continue;
        const x=e.pos.x-a.x, z=e.pos.z-a.z;
        if (Math.abs(x)>2+Math.abs(dx) || Math.abs(z)>2+Math.abs(dz)) continue;
        const t=clamp((x*dx+z*dz)/(dx*dx+dz*dz||1),0,1);
        if (t>=stop || a.y+t*dy>(mounted(e)?3.06:1.94) || a.y+t*dy<0.06) continue;
        if ((x-t*dx)**2+(z-t*dz)**2 < (mounted(e)?0.72:0.48)**2) { stop=t; hit=e; }
      }
      for(const u of g.civilians) {
        const x=u.pos.x-a.x,z=u.pos.z-a.z;
        if(Math.abs(x)>2+Math.abs(dx)||Math.abs(z)>2+Math.abs(dz)||g.realm.towns[u.town].owned)continue;
        const t=clamp((x*dx+z*dz)/(dx*dx+dz*dz||1),0,1);
        if(t<stop&&a.y+t*dy>.08&&a.y+t*dy<1.8&&(x-t*dx)**2+(z-t*dz)**2<.38**2){hit=u;stop=t;}
      }
      // Trim the last segment at the first contact, including ground strikes.
      if(dy<0 && a.y+dy<=0 && -a.y/dy<stop){stop=-a.y/dy; hit=obstacle=null;}
      const fraction=Math.min(stop,1);
      a.x+=dx*fraction; a.y+=dy*fraction; a.z+=dz*fraction;
      v.y-=9.76*dt*fraction;
      shot.age+=dt*fraction;
      shot.life-=dt;
      let message='';
      if(hit?.outside)g.woundCivilian(hit,shot.damage*.55);
      else if (hit) {
        const blocks=g.army.blocks;
        g.army.damage(hit,shot.damage,Math.atan2(v.x,v.z),1.35);
        message=g.army.blocks>blocks?'被格挡':'命中';
      } else if (obstacle) {
        g.siege.obstacle(obstacle);
        if(obstacle.gate!==undefined)message='击中城门';
        for (const it of level.things) if (it.kind==='dummy' && Math.hypot(a.x-it.x,a.z-it.z)<1) {
          message=g.flash='中靶'; g.hit=g.time;
        }
      }
      if (stop<=1 || a.y<=0 || shot.life<=0) {
        shot.stopped=g.time;
        shot.lodged=!hit && (!!obstacle || a.y<=.001);
        shot.wall=obstacle;
        if(shot.lodged) burst(a,8,obstacle?'arrow':'dust');
        if(message && state.kind===shot.kind)state.feedback={at:g.time,message,hit:true};
        shots.splice(i,1);
      }
    }
  }
  function snapshot() {
    const {kind,ammo,reload,next}=state;
    return {kind,ammo,reload,next};
  }
  function valid(s) {
    return s===undefined || !!s && typeof s.kind==='string' && Object.hasOwn(weapons,s.kind) &&
      Number.isInteger(s.ammo) && s.ammo>=0 && s.ammo<=capacity && Number.isFinite(s.reload) &&
      s.reload>=0 && (s.ammo>0 || s.reload>0) && Number.isFinite(s.next);
  }
  function restore(s) {
    cancel();
    shots.length=0;
    traces.length=0;
    state.feedback=null;
    state.lastPower=0;
    state.fired=-10;
    state.kind=s?.kind ?? 'spear';
    state.ammo=s?.ammo ?? capacity;
    state.reload=s?.reload ?? 0;
    state.next=s?.next ?? 0;
  }
  return state;
}
