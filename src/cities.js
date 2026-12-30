import * as T from 'three';
import { group, box, cyl, shape, bake, canvas, pi } from './land.js';
import { camps, capital } from './world.js';

// Preserve the coordinates of the original inner citadel and the campaign's saved positions.
export const plans = [
  [capital,64,26,68,6.4], [camps[0],22,24,18,3.7],
  [camps[2],26,25,21,4.2], [camps[3],29,26,23,4.8], [camps[5],40,34,33,5.5],
].map(([site,w,n,s,h])=>({site,id:site.id,x:site.x,w,back:(site===capital?0:site.z)-n,
  front:(site===capital?0:site.z)+s,h}));
export const inside = (c,p,pad=0)=>Math.abs(p.x-c.x)<c.w+pad && p.z<c.front+pad && p.z>c.back-pad;
export const hamlets = [[-370,-274],[-378,-82],[-208,48],[-132,115],[97,126],[232,38],[354,-105],
 [370,-328],[270,-475],[123,-548],[-54,-468],[-230,-510],[-336,-390],[-103,-289],[115,-248],[42,-104],[-89,-57],[82,4]];
export function buildCities(root,block,finishes,casts) {
  const timber=0x5d3021, vermilion=0x983920, gold=0xe9b157, tile=0x454950, ink=0x332b29;
  const patches=[];
  // Share the inner fort's textures. UVs are in metres so a long curtain
  // wall keeps the same grain and stone size as a small gateway.
  const finish=(maps,color)=>new T.MeshStandardMaterial({...maps,color,roughness:.91});
  const east=finish(finishes.clay,0xc7996e), west=finish(finishes.clay,0xe3a968);
  const stone=finish(finishes.rock,0x93816f), plaster=finish(finishes.clay,0xffdfa3);
  const slate=finish({map:finishes.roofTex},0x6c737a);
  function faced(node,material,w,h,d,x,y,z,repeat=8.6){
    const m=box(node,material,w,h,d,x,y,z);
    const geo=m.geometry=m.geometry.clone(),uv=geo.attributes.uv,normal=geo.attributes.normal;
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,uv.getX(i)*(normal.getX(i)?d:w)/repeat,
        uv.getY(i)*(normal.getY(i)?d:h)/(material===stone?repeat:repeat*.5));
    }
  }
  function tree(g,x,z,s){
    const n=group(g,x,0,z);
    cyl(n,timber,.12,3.45,0,1.72,0,.21,8);
    for(let j=0;j<3;j++)cyl(n,j===2?0x919145:j===1?0x757838:0x525c36,.32,2.34,0,3.1+j*1.15,0,1.52-j*.27,8);
    n.scale.setScalar(s);
    block(g.position.x+x,g.position.z+z,.32,.32,3.2);
  }
  function roof(node,x,y,z,w,d,colour=tile) {
    for(let i=0;i<4;i++){
      const f=i/4;
      if(colour===tile)faced(node,slate,w*(1-.31*f),.26,d*(1-.87*f),x,y+i*.225,z,3.6);
      else box(node,colour,w*(1-.31*f),.26,d*(1-.87*f),x,y+i*.225,z);
    }
    box(node,ink,w*.8,.19,.29,x,y+.94,z);
    box(node,timber,w*.92,.16,d*.95,x,y-.22,z);
    for(const a of [-1,1]) {
      box(node,colour,.54,.23,.3,x+a*w*.41,y+1.02,z).rotation.z=a*.31;
      for(const b of [-1,1]) box(node,colour,.66,.23,.49,x+a*w*.485,y+.09,z+b*d*.451).rotation.z=a*.33;
    }
  }
  function house(g,x,z,w,angle=0,grand=false,dry=false) {
    const a=group(g,x,0,z,angle),h=grand?4.4:2.94,d=grand?6:4.55;
    faced(a,stone,w+.5,.48,d+.48,0,.24,0,1.63);
    faced(a,dry?west:plaster,w,h-.45,d,0,h/2+.2,0);
    box(a,grand?vermilion:timber,w+.1,.24,d+.15,0,h-.27,0);
    for(const s of [-1,1]){
      for(const k of [-1,1]) {
        box(a,timber,.17,h,.18,w*.49*k,h*.5,s*d*.5);
        box(a,0x4b332b,1.12,1.06,.12,k*w*.303,1.79,s*d*.5);
        for(let i=-1;i<=1;i++) box(a,0xab6b37,.045,1.04,.15,k*w*.303+i*.28,1.79,s*d*.5);
      }
      box(a,timber,1.4,2.1,.12,0,1.33,s*d*.5);
      box(a,gold,.065,1.97,.14,0,1.33,s*d*.5);
    }
    roof(a,0,h+.15,0,w+1.58,d+1.55,dry?0x65493b:tile);
    if(grand) {
      box(a,vermilion,w*.56,1.56,d*.59,0,h+1.63,0);
      for(let i=-2;i<=2;i++)box(a,gold,.143,1.57,d*.62,w*.129*i,h+1.63,0);
      roof(a,0,h+2.52,0,w*.8,d*.93);
    }
    block(g.position.x+x,g.position.z+z,w+.5,d+.48,h+(grand?3.6:1.24));
  }
  function tower(g,x,z,h,w,d,royal) {
    const a=group(g,x,h,z);
    box(a,0x674633,w,.22,d,0,0,0);
    for(const s of [-1,1]){
      for(let i=-2;i<=2;i++)box(a,vermilion,.23,2.68,.23,i*w*.22,1.29,s*d*.414);
      box(a,timber,w,.17,.21,0,.89,s*d*.443);
      box(a,gold,w,.086,.16,0,2.37,s*d*.43);
    }
    box(a,0x753624,w*.68,2.42,d*.56,0,1.21,0);
    roof(a,0,2.69,0,w+1.77,d+1.63);
    if(royal) {
      box(a,vermilion,w*.55,1.89,d*.64,0,4.28,0);
      box(a,gold,w*.63,.17,d*.7,0,5.07,0);
      roof(a,0,5.24,0,w*.78,d*.98);
    }
  }
  function wall(g,x,z,len,h,side,western) {
    if(len<1)return;
    const a=group(g,x,0,z,side?pi/2:0);
    faced(a,western?west:east,len,h,2.22,0,h/2,0);
    faced(a,stone,len,.78,2.48,0,.39,0,1.63);
    for(let i=1;i<=Math.floor(len/1.58);i++)
      box(a,0x57473c,.031,.775,2.50,i*1.58-len/2,.39,0);
    for(let i=0;i<len-1;i+=2.84){
      box(a,0x653a26,.3,.24,2.49,i-len/2+1.1,h-.8,0);
      box(a,0x714127,.13,h-1,2.26,i-len/2+1.1,h/2+.34,0);
    }
    box(a,0x77533a,len,.27,2.52,0,h-.11,0);
    const n=Math.round(len/2.48);
    for(let i=0;i<n;i++){
      const xx=(i+.5)*len/n-len/2;
      faced(a,western?west:east,1.54,.83,2.11,xx,h+.39,0);
      box(a,0x775842,1.62,.11,2.22,xx,h+.82,0);
    }
    block(g.position.x+x,g.position.z+z,side?2.22:len,side?len:2.22,h+.9);
  }
  function sign(g,c,z,s) {
    const tex=canvas(384,128,(ctx,w,h)=>{
      ctx.fillStyle='#452519';ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='#dfac60';ctx.lineWidth=7;ctx.strokeRect(7,7,w-14,h-14);
      ctx.fillStyle='#ffde8e';ctx.font='bold 91px KaiTi,serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(c.id===3?'北  塞':c.site.name.split('').join('  '),w/2,h*.52);
    },false);
    shape(g,new T.PlaneGeometry(4.1,1.34),new T.MeshBasicMaterial({map:tex}),0,c.h+.97,z+s*1.96,s>0?0:pi);
  }
  for(const c of plans) {
    const cap=c.id==='capital',dry=c.id===5, {w,h,front,back}=c;
    const g=group(root,c.x,0,0), depth=front-back, mid=(front+back)/2;
    for(const z of [front,back]){
      const entry=cap||z===front;
      if(entry){
        for(const side of [-1,1])wall(g,side*(w+4)/2,z,w-4,h,false,dry);
        box(g,0x795038,8.1,.72,2.8,0,h-.36,z);
        for(const k of [-1,1]){
          box(g,timber,.38,h,2.87,k*4,h/2,z);
          box(g,vermilion,.27,h,2.92,k*4.43,h/2,z);
        }
        tower(g,0,z,h,11,4.18,cap||dry);
        sign(g,c,z,z===front?1:-1);
      } else wall(g,0,z,w*2,h,false,dry);
      for(const k of [-1,1]) {
        if (!cap && k === -1 && z === front) continue; // active archery tower
        faced(g,dry?west:east,4.1,h+.4,4.1,k*w,h/2,z);
        tower(g,k*w,z,h+.15,4.58,4.57,false);
      }
    }
    for(const k of [-1,1]) {
      if(cap){
        for(const s of [-1,1])wall(g,k*w,mid+s*(depth/2+4)/2,depth/2-4,h,true,false);
        box(g,timber,2.76,.6,8.2,k*w,h-.3,mid);
        tower(g,k*w,mid,h,4.5,9.6,false);
        for(const x of [32,48])for(const z of [-7,6,34,49]) house(g,k*x,z,9,z>25?pi:0,z===34);
        house(g,k*15,52,15,pi,true);
        for(const x of [27,42,54])for(const z of [-10,10,31,53])tree(g,k*x,z,.88+.16*Math.sin(x+z));
        for(const z of [28,37,46,55,63])tree(g,k*6,z,1.18);
        for(const x of [8,17,29,41.5,52])for(const z of [-18,16,42,59]){
          if(z===16 && x<=22)continue;
          const stall=group(g,k*x,0,z);
          for(const a of [-1,1])cyl(stall,timber,.067,2.38,a*1.47,1.19,0);
          box(stall,timber,3,.81,.96,0,.41,0);
          for(let i=-3;i<=3;i++)box(stall,i%2?0xe3b879:x%2?vermilion:0x265555,.49,.11,2.27,.49*i,2.42,0).rotation.x=.16;
          for(let i=-3;i<=3;i++)cyl(stall,i%2?gold:0x894124,.17,.36,.39*i,.92,0,.13,7);
          block(k*x,z,3,.94,1.14);
        }
      } else {
        wall(g,k*w,mid,depth,h,true,dry);
        if(dry){
          for(const z of [-239,-226,-211,-196])house(g,k*30,z,9,0,z===-226,true);
          house(g,k*13,-195,8,pi,false,true);
          for(const z of [-246,-232,-219,-204,-192])tree(g,k*26,z,.86);
        }
      }
    }
    patches.push({obj:bake(g,false),x:c.x,z:mid,range:cap?255:207});
  }
  // A few houses, tree groves and cultivated plots on each long route.
  for(const [x,z] of hamlets){
    const g=group(root,x,0,z);
    for(const k of [-1,1]) {
      house(g,k*9,-9,7,0,false,x< -180);
      for(let j=0;j<5;j++){
        const a=group(g,k*(12+j*2),0,3+Math.sin(j*3.5)*4);
        cyl(a,timber,.11,3,0,1.5,0,.17,6);
        cyl(a,j%2?0x747537:0x656834,.38,3.65,0,3.63,0,1.34,7);
        cyl(a,0x888944,.09,2.12,0,5.06,0,.89,7);
      }
      box(g,0x866135,12,.07,8,k*10,.02,11);
      for(let j=0;j<12;j++)box(g,j%2?0xb6a04d:0x999142,.55,.37,7.76,k*(4.6+j),.17,11);
    }
    patches.push({obj:bake(g,false),x,z,range:163});
  }
  for(const p of patches)casts.push(p.obj);
  return camera=>{
    const p=camera.position;
    for(const a of patches)a.obj.visible=(a.x-p.x)**2+(a.z-p.z)**2<a.range**2;
  };
}
