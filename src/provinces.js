import {Group} from 'three';
import {group,box,cyl,egg,bake} from './land.js';
import {seats,cities,coast} from './geography.js';

// Reuse baked vertex-coloured districts, including their roofs and timberwork.
function model(type) {
  const root=new Group(), blocks=[];
  const tent=type==='court'||type==='camp', large=type==='court'||type==='seat';
  const wood=0x6e3224, tile=0x344947, mud=0xb88453;
  function hall(x,z,k) {
    const p=group(root,x,0,z); p.scale.setScalar(k);
    blocks.push([x,z,5*k,4*k,4*k]);
    if(tent){
      cyl(p,0xe5c69c,2.4,2,0,1,0,2.65,12);
      cyl(p,0xf6dfb5,.54,1.7,0,2.85,0,2.86,12);
      for(const h of [.4,1.8,3.7])cyl(p,0x923f30,h>3?.58:2.7-h*.12,.15,0,h,0,undefined,12);
      box(p,0x39251e,1.2,1.75,.24,0,.88,2.46);
      return;
    }
    box(p,0x947863,6,.5,5,0,.25,0);
    box(p,0xefe0ba,5,2.8,3.5,0,1.82,0);
    for(const s of [-1,1]){
      for(let i=-2;i<=2;i++)box(p,wood,.17,3,.18,1.27*i,2,s*2);
      box(p,wood,1.6,2.5,.13,0,1.75,s*1.8);
      box(p,0xa6462e,6.4,.32,4.9,0,3.32,0);
      for(let j=0;j<6;j++)box(p,tile,7.45-j*.44,.24,1.04,0,3.5+j*.23,s*(2.44-j*.44));
    }
    box(p,0x1c2929,5.4,.3,.4,0,4.91,0);
  }
  for(const s of [-1,1]){
    for(const v of [-1,1]) hall(s*(large?14:8),v*(large?13:7),large?1.22:.95);
    if(large){
      // Leave the east-west street open all the way to the two side gates.
      hall(s*16.8,s*7,.84);
      for(const v of [-1,1]){
        const x=20*s,z=v*19;
        if (s !== -1 || v !== 1) {
          box(root,mud,3.8,4,3.8,x,2,z);
          box(root,wood,4.2,.48,4.2,x,4.18,z);
          for(const a of [-1,1])for(const b of [-1,1])box(root,wood,.22,2.6,.22,x+a*1.55,5.42,z+b*1.55);
          for(let j=0;j<6;j++)box(root,tent?0x4c3528:tile,5.65-j*.75,.3,5.65-j*.75,x,6.65+j*.27,z);
          blocks.push([x,z,3.8,3.8,8]);
        }
        for(let i=0;i<7;i++){
          const d=v*(6.8+2*i);
          for(const [a,b,w,h] of [[d,s*19,2.02,1],[s*20,d,1,2.02]]){
            box(root,tent?0x734832:mud,w,2.9,h,a,1.45,b);
            box(root,0x986339,w*.74,.55,h*.74,a,3.15,b);
          }
        }
        blocks.push([v*12.8,s*19,14,1,3],[s*20,v*12.8,1,14,3]);
      }
    }
    const x=s*(large?5:4),z=large?18:9;
    cyl(root,wood,.096,6,x,3,z);
    box(root,tent?0x2b4050:0xae3217,1.62,2.28,.12,x+.82,4.76,z);
    box(root,0xeab662,.74,.74,.14,x+.82,4.88,z,Math.PI/4);
  }
  return {mesh:bake(root,false,true),blocks};
}
export function buildProvinces(root,block,pathMask){
  const chunks=[], models=new Map(),sites=[...seats,...cities];
  function place(mesh,x,z,r){
    const obj=mesh.clone();obj.position.set(x,0,z);root.add(obj);
    chunks.push({obj,x,z,r:r*r});
  }
  for(const s of [...seats,...cities]){
    const type=s.boss?'court':s.han?'seat':s.steppe?'camp':'town';
    if(!models.has(type))models.set(type,model(type));
    const {mesh,blocks}=models.get(type);
    place(mesh,s.x,s.z,174);
    for(const [x,z,w,d,h] of blocks)block(s.x+x,s.z+z,w,d,h);
  }
  let seed=111;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const groves=[];
  for(let j=0;j<6;j++){
    const m=new Group();
    for(let i=0;i<7;i++){
      const x=rand()*15-7,z=rand()*14-7,h=2+rand()*3;
      if(j<3){
        cyl(m,0x624026,.12,h,x,h*.5,z,.2,6);
        cyl(m,[0x586d39,0x67743c,0x486438][j],.22,h,x,h,z,1.7,7);
        cyl(m,0x737d42,.08,h*.76,x,h*1.4,z,1.27,7);
      }else egg(m,j===5?0x997458:0x9b8269,h*.62,h*.72,h*.58,x,0,z);
    }
    groves.push(bake(m,false,true));
  }
  for(let z=-812;z<840;z+=42)for(let x=-914;x<910;x+=43){
    const X=x+rand()*41,Z=z+rand()*40;
    if((Math.abs(X)<398&&Z>-560&&Z<185)||pathMask(X,Z)||sites.some(s=>Math.hypot(X-s.x,Z-s.z)<36))continue;
    if(seaAt(X,Z))continue;
    place(groves[(Z<-280||X<-350?3:0)+Math.floor(rand()*3)],X,Z,128);
  }
  let x=Infinity,z=Infinity;
  return camera=>{
    const p=camera.position;
    if((x-p.x)**2+(z-p.z)**2<25)return;
    x=p.x;z=p.z;
    for(const q of chunks)q.obj.visible=(q.x-x)**2+(q.z-z)**2<q.r;
  };
}
export function seaAt(x,z){
  if(x<30||z<-208)return false;
  let sea=false;
  for(let i=0,j=coast.length-1;i<coast.length;j=i++){
    const [a,b]=coast[i],[c,d]=coast[j];
    if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))sea=!sea;
  }
  return sea;
}

export function shoreLimit(p){
  if((p.x<420&&p.z<565)||!seaAt(p.x,p.z))return;
  let best=Infinity,bx=p.x,bz=p.z;
  for(let j=1;j<coast.length-2;j++){
    const [x,z]=coast[j-1],[a,b]=coast[j],dx=a-x,dz=b-z;
    const f=Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz)));
    const px=x+f*dx,pz=z+f*dz,d=(p.x-px)**2+(p.z-pz)**2;
    if(d<best){best=d;bx=px;bz=pz;}
  }
  p.x=bx;p.z=bz;
}
