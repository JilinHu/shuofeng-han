import { Group } from 'three';
import { V, box, cyl, rod, group, bake, pi } from './land.js';
import { floorHeight as deck } from './towers.js';

const dark = 0x40251c, timber = 0x753823, brass = 0xd6a456, slate = 0x364449;
function frame() {
  const root = new Group();
  box(root,0x9b7854,4,3.96,4,0,1.98,0);
  for (let i=0;i<5;i++) box(root,i===0?0x685545:0xb38c61,4.06,.11,4.06,0,.25+.84*i,0);
  for (const h of [4,5,7.95,deck-.15]) {
    const w = h > 7 ? 4.85 : 4.31;
    box(root,dark,w,.3,w,0,h,0);
    box(root,h>7?brass:timber,w+.03,.07,w+.03,0,h-.085,0);
  }
  for (let k=0;k<4;k++) {
    const side=group(root);
    side.rotation.y=k*pi/2;
    for(const x of [-1.71,1.71]) {
      box(side,timber,.26,4.4,.26,x,6,1.71);
      rod(side,dark,.095,V(x,5.04,1.75),V(-x,7.95,1.75),6);
      rod(side,timber,.12,V(x,6.93,1.71),V(x,8.05,2.3),6);
      for(const h of [5.23,7.71]) box(side,brass,.29,.12,.29,x,h,1.71);
    }
    for(let j=0;j<3;j++) {
      const eave=box(side,slate,5.44-j*.48,.15,.49,0,4.17+j*.19,2.58-j*.34);
      eave.rotation.x=.45;
    }
    for (let j=-3;j<=3;j++) box(side,timber,.115,.93,.12,j*.72,deck+.46,2.16);
    for (const y of [.24,.84]) box(side,dark,4.57,.12,.14,0,deck+y,2.16);
    for(const x of [-2.16,2.16]) cyl(side,brass,.102,.16,x,deck+.98,2.16,.125,6);
  }
  cyl(root,dark,.058,4.9,-1.64,deck+2.35,-1.64,.076,8);
  cyl(root,brass,.008,.45,-1.64,deck+5,-1.64,.14,6);
  return bake(root,false,true);
}
function colors(dye) {
  const g = new Group();
  for(let i=0;i<8;i++){
    const h=1.46-Math.max(0,i-4)*.29;
    const x=-1.72-i*.31,z=-1.64+.17*Math.sin(i*.94);
    box(g,dye,.34,h,.12,x,deck+3.82,z);
    for(const d of [-1,1]) box(g,brass,.34,.065,.14,x,deck+3.82+d*h*.46,z);
  }
  for(let i=0;i<4;i++){
    const s=group(g);s.rotation.y=i*pi/2;
    box(s,dye,1.13,2.02,.08,0,7.05,2.45);
    for(const x of [-.5,.5])box(s,brass,.055,1.96,.09,x,7.05,2.45);
    for(const k of [-1,1])rod(s,brass,.055,V(0,6.62,2.52),V(.38*k,7.38,2.52),5);
    rod(s,0xffe2a5,.04,V(0,6.4,2.52),V(0,7.59,2.52),5);
    cyl(s,brass,.01,.26,0,7.52,2.52,.12,5);
  }
  return bake(g,false,true);
}
function sentry(dye, drawn) {
  const g = new Group();
  for (const s of [-1,1]) {
    rod(g,dark,.12,V(s*.19,0,.12*s),V(s*.10,.91,0),7);
    box(g,0x271e1a,.2,.13,.38,s*.19,.065,.12*s+.04);
  }
  cyl(g,dye,.22,.39,0,.84,0,.32,10);
  cyl(g,slate,.31,.58,0,1.21,0,.23,10);
  for (let i=0;i<5;i++) cyl(g,i===0?brass:0x546268,.25+.016*i,.035,0,.98+i*.11,0,undefined,10);
  cyl(g,0xd3a075,.15,.27,0,1.68,0,.12,9);
  cyl(g,slate,.10,.25,0,1.87,0,.213,10);
  cyl(g,brass,.21,.05,0,1.76,0,undefined,10);
  cyl(g,dye,.05,.29,0,2,0,.094,7);
  const hand=V(.03,1.5,drawn?.72:.51),pull=V(-.1,1.5,drawn?-.08:.34);
  rod(g,dye,.094,V(.19,1.4,0),hand,7);
  rod(g,dye,.091,V(-.21,1.4,0),V(-.46,1.45,pull.z-.13),7);
  rod(g,dark,.075,V(-.46,1.45,pull.z-.13),pull,7);
  for(const s of [-1,1]){
    const a=hand.clone().add(V(0,s*.46,-.09)),b=hand.clone().add(V(0,s*.74,-.28));
    rod(g,brass,.038,hand,a,6);
    rod(g,dark,.032,a,b,6);
    rod(g,0xffedbe,.01,b,pull,4);
  }
  if(drawn)rod(g,0xfff0bf,.022,pull,V(.03,1.5,1.03),5);
  return bake(g,false,true);
}
export function createTowerView(scene,g) {
  const base=frame();
  const kits=[0x293e5c,0xac2820].map(dye=>[colors(dye),sentry(dye,false),sentry(dye,true)]);
  const views = g.army.towers.posts.map(p=>{
    const root=group(scene,p.x,0,p.z);
    root.name='Arrow tower '+p.id;
    root.add(base.clone());
    root.visible=false;
    const archer=group(root,0,deck,0),banner=group(root);
    return {root,archer,banner,p};
  });
  let next=-1;
  return () => {
    if (g.time < next && next-g.time <= .09) return;
    next=g.time+.08;
    for (const v of views) {
      const {p,root,archer,banner}=v;
      root.visible=(p.x-g.p.x)**2+(p.z-g.p.z)**2<190**2;
      if (!root.visible) continue;
      const owned=g.realm.towns[p.id]?.owned,drawn=!!p.victim;
      if (owned!==v.owned || drawn!==v.drawn) {
        archer.clear();
        if(owned!==v.owned) banner.clear();
        if(owned!==undefined) {
          const kit=kits[Number(owned)];
          if(owned!==v.owned) banner.add(kit[0].clone());
          archer.add(kit[drawn?2:1].clone());
        }
        v.owned=owned; v.drawn=drawn;
      }
      archer.rotation.y=p.yaw;
      const x=Math.sin(p.yaw), z=Math.cos(p.yaw);
      const approach=drawn ? (g.time-p.drew)/.38 : (p.last+.75-g.time)/.48;
      const step=1.47*Math.max(0,Math.min(1,approach))/Math.max(Math.abs(x),Math.abs(z));
      archer.position.set(step*x,deck,step*z);
    }
  };
}
