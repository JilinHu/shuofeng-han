import { V } from './land.js';

// A theatre is an encounter area, not a claim about the precise location of a battle.
export const columns=[
  {id:1,bc:129,outcome:'告捷',record:'卫青出上谷，龙城告捷，斩获七百人',leader:'卫青',source:'上谷',start:[292,-267],route:[[272,-337],[232,-432],[214,-534]],field:'龙城',foe:18,size:11},
  {id:2,bc:121,outcome:'告捷',record:'霍去病出陇西，过焉支山，鏖战皋兰，河西春战告捷',leader:'霍去病',source:'陇西',start:[-79,-48],route:[[-94,-104],[-118,-159]],field:'焉支山',foe:1,size:14},
  {id:3,bc:119,outcome:'告捷',record:'霍去病击破左贤王部，封狼居胥',leader:'霍去病',source:'代郡',start:[216,-168],route:[[216,-223],[267,-311],[298,-393],[315,-459]],field:'漠北东路 · 左贤王部',foe:8,size:18},
  {id:4,bc:119,outcome:'告捷',record:'卫青击退单于本部，单于突围逃走',leader:'卫青',source:'定襄',start:[39,-226],route:[[31,-317],[4,-405],[-25,-522]],field:'漠北西路 · 单于本部',foe:6,size:16},
];
// The map simulates a detachment. Its casualties never decide the historical outcome.
function dispatch(p,remaining){
  return '史实 · '+p.record+'。演练 · '+(remaining==null?'沿途未遇敌军':'随征小队余 '+remaining+' 人');
}
function settled(phase){
  return !['行军','交战','攻城'].includes(phase);
}
export function restoreDispatch(message){
  for(const p of columns){
    const prefix=p.leader+'部 · '+p.field+' · ';
    if(!message.startsWith(prefix))continue;
    const match=/^(告捷|失利|两败俱伤|撤军)，汉军余 (\d+) 人$/.exec(message.slice(prefix.length));
    if(match)return dispatch(p,Number(match[2]));
  }
  return message;
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const members=(team,id)=>team.filter(u=>u.health&&u.campaign===id);
const point=([x,z])=>({x,z});
export function createCampaigns(g,r,report){
  const army=g.army, states=new Map();
  function launch(p){
    const field=point(p.route.at(-1));
    const foes=r.list.filter(t=>!t.owned).sort((a,b)=>
      (a.id===p.foe?-1:distance(field,a.site))-(b.id===p.foe?-1:distance(field,b.site)));
    const pool=t=>g.enemies.filter(u=>u.camp===t.id&&u.health&&!u.march&&!u.watch&&!u.campaign&&!u.patrol&&!u.raid&&!u.dueling&&u.kind!=='boss');
    const src=foes.find(t=>pool(t).length>=3) || foes.find(t=>t.id===p.foe);
    const state={id:p.id,start:g.time,phase:src?'行军':p.outcome};
    states.set(p.id,state);
    if(!src){report(dispatch(p,null),5);return;}
    const team=pool(src).slice(0,p.size-1);
    const enemyTo=src.id===6?8:6;
    const dx=field.x-src.site.x,dz=field.z-src.site.z;
    const eastWest=Math.abs(dx)>Math.abs(dz);
    // Marshal on the central aisle and pass through a real gate before turning.
    function exit(i){
      if(src.id<6)return [];
      const side=(i%3-1)*1.9;
      return [6,24].map(d=>({
        x:src.site.x+(eastWest?Math.sign(dx)*d:side),
        z:src.site.z+(eastWest?side:Math.sign(dz)*d)
      }));
    }
    team.forEach((u,i)=>{
      u.campaign=p.id;
      u.march={from:src.id,to:enemyTo,mission:'迎战',when:g.time,index:0,
        points:[...exit(i),{x:field.x+(i%4-1.5)*2,z:field.z-2-Math.floor(i/4)*1.6}]};
      u.wake=u.nextThink=0;
    });
    const posted=r.patient(p.leader);
    if(posted?.courtGeneral&&posted.health)army.retire(posted);
    const hired=r.patient(p.leader);
    for(let i=0;i<p.size;i++){
      const dx=(i%4-1.5)*2,dz=Math.floor(i/4)*2.35;
      const kind=i%6===5?'bow':i%6===4?'spear':'horse';
      const role = {campaign:p.id};
      if(!i)role.commander=hired?p.leader+'部':p.leader;
      const u=army.enlist(kind,V(p.start[0]+dx,0,p.start[1]-5+dz),role);
      if(!u)break;
      u.march={from:'capital',to:src.id,mission:'北征',when:g.time,index:0,
        points:p.route.map(([x,z])=>({x:x+dx,z:z+dz}))};
    }
    report('天子诏令 · '+p.leader+'率军出'+p.source+'，进击'+p.field,5);
  }
  function active(){
    const result=[];
    for(const p of columns){
      const s=states.get(p.id);
      if(!s||settled(s.phase))continue;
      const friendly=members(army.allies,p.id),enemy=members(g.enemies,p.id);
      const lead=friendly.find(u=>u.commander)||friendly[0];
      const site=r.towns[p.foe].site;
      const opposition=s.phase==='攻城'
        ? g.enemies.filter(u=>u.health && (distance(u.pos,site)<=23 || u.camp===p.foe && u.kind==='boss')).length
        : enemy.length;
      result.push({...p,phase:s.phase,friendly,enemy,lead,opposition,objective:site.name});
    }
    return result;
  }
  function advanceOnTown(col,town){
    states.get(col.id).phase='攻城';
    const {x,z}=town.site;
    col.friendly.forEach((u,i)=>{
      const offset=(i%3-1)*1.8;
      const points=[];
      if(town.id>=6 && distance(u.pos,town.site)>22){
        const dx=u.pos.x-x,dz=u.pos.z-z;
        for(const d of [24,13])points.push(Math.abs(dx)>Math.abs(dz)
          ? {x:x+Math.sign(dx)*d,z:z+offset} : {x:x+offset,z:z+Math.sign(dz)*d});
      }
      points.push({x:x+offset,z:z+Math.floor(i/3)-2});
      u.march={mission:'北征',from:'capital',to:town.id,when:g.time,index:0,points};
      u.nextThink=0;
    });
    report(col.leader+'部进攻'+town.site.name+'，肃清守军后占领校场',4);
  }
  function conclude(col,result=''){
    states.get(col.id).phase=col.outcome;
    for(const u of col.enemy){
      delete u.campaign;u.march=null;u.nextThink=0;
      if(r.towns[u.camp].owned){
        const refuge=r.list.find(t=>!t.owned&&r.strength(t).room);
        if(refuge){u.camp=refuge.id;army.equipLocal(u,refuge.training);army.station(u,refuge.site);}
        else {u.health=0;u.mode='dead';u.since=g.time;u.lock=u.target=null;}
      }
    }
    for(const u of col.friendly){
      u.march={mission:'北征',from:'capital',to:col.foe,when:g.time,index:0,
        points:[point(col.start)]};
    }
    report(dispatch(col,col.friendly.length)+result,5);
  }
  function track(id){
    const col=active().find(t=>t.id===id);
    if(!col?.lead||g.waypoint?.column===id){g.waypoint=null;return;}
    const u=col.lead;
    g.waypoint={column:id,anchor:u.pos,name:col.leader+'部',get x(){return u.pos.x;},get z(){return u.pos.z;}};
  }
  function step(){
    for(const p of columns)if(g.history.bc===p.bc&&!states.has(p.id))launch(p);
    if(!states.size)return;
    const live=active();
    if(g.waypoint?.column){
      const id=g.waypoint.column;
      if(!live.some(t=>t.id===id&&t.lead?.pos===g.waypoint.anchor)){g.waypoint=null;track(id);}
    }
    for(const col of live){
      const state=states.get(col.id);
      const town=r.towns[col.foe];
      if(!col.friendly.length || g.time-state.start>210 || col.phase==='攻城' && town.owned){
        const arrived=town.owned && col.friendly.some(u=>distance(u.pos,town.site)<16);
        conclude(col,arrived?'，'+town.site.name+'已归汉':'，结束出征');
        continue;
      }
      if(col.phase==='攻城')continue;
      if(!col.enemy.length){
        if(col.phase==='行军' && !col.friendly.some(u=>distance(u.pos,point(col.route.at(-1)))<25))continue;
        if(town.owned)conclude(col);
        else advanceOnTown(col,town);
        continue;
      }
      if(col.phase==='行军'&&col.friendly.some(u=>col.enemy.some(v=>distance(u.pos,v.pos)<25))){
        state.phase='交战';report(col.leader+'部已在'+col.field+'接战，可在军图中追踪',4);
      }

    }
    for(const u of [...army.allies])if(u.campaign){
      const s=states.get(u.campaign);
      if(settled(s.phase)&&(!u.march||g.time-u.march.when>145)){
        if(!r.courtPost(u))army.retire(u);
      }
    }
  }
  function valid(data=[],a){
    if(!Array.isArray(data)||data.length>columns.length)return false;
    const ids=new Set();
    for(const s of data){
      if(!s||!columns.some(p=>p.id===s.id)||ids.has(s.id)||!Number.isFinite(s.start)||s.start<0||
        !['行军','交战','攻城','无敌军','撤军','失利','告捷','两败俱伤'].includes(s.phase))return false;
      ids.add(s.id);
    }
    return [...a.allies,...(a.enemies||[])].every(u=>u.campaign===undefined||
      (ids.has(u.campaign)&&!u.watch&&!u.officer&&!u.elite&&(u.enemy||u.aux)));
  }
  function restore(data=[]){
    states.clear();
    for(const {id,phase,start} of data)states.set(id,{id,phase:settled(phase)?columns.find(p=>p.id===id).outcome:phase,start});
  }
  return {step,active,track,valid,restore,snapshot:()=>[...states.values()].map(s=>({...s}))};
}
