import * as T from 'three';
import {V,egg,box,rod,bake,clamp} from './land.js';
import {hamlets,plans,inside} from './cities.js';
import {camps} from './world.js';
import {stream} from './terrain.js';


export function createWildlife(scene) {
  const herds=[], meshes=[];
  // Bind one shared mesh per moving part.
  function batch(node,n=220) {
    const {geometry,material}=bake(node,false).children[0];
    const mesh=new T.InstancedMesh(geometry,material,n);
    mesh.count=0;mesh.frustumCulled=false;
    scene.add(mesh);meshes.push(mesh);
    return mesh;
  }
  function parts(stag){
    const b=new T.Group(),h=new T.Group(),l=new T.Group();
    const wool=stag?0xae602e:0xeee1c3, nose=0x3f302a, face=stag?0xc58045:0x684733;
    const height=stag?.86:.59;
    egg(b,wool,.29,stag?.31:.36,.59,0,0,0);
    egg(b,0xe8cf9a,.11,.12,.17,0,.07,-.52).rotation.x=.45;
    if(!stag)for(let j=0;j<3;j++)egg(b,0xe7d9bc,.318,.33,.27,0,.04,j*.29-.29);
    else for(const k of [-1,1])for(let j=0;j<5;j++)egg(b,0xf9dda1,.021,.029,.04,k*.262,.10+.043*(j%2),.11*j-.27);
    const y=stag?.45:.19;
    rod(h,wool,.126,V(0,0,0),V(0,y,.23));
    egg(h,face,.156,.164,.247,0,y,.30).rotation.x=.32;
    egg(h,nose,.097,.063,.08,0,y-.084,.49);
    for(const k of [-1,1]){
      egg(h,face,.07,.061,.18,k*.167,y+.094,.2,-k*1.07).rotation.z=k*.34;
      egg(h,0x211c1a,.025,.031,.028,k*.13,y+.01,.409);
      if(stag){
        rod(h,0x82502d,.027,V(.077*k,y+.1,.29),V(k*.266,y+.52,.04),6);
        for(let i=0;i<2;i++)rod(h,0xc29a65,.019,V(k*(.11+.066*i),y+.19+i*.14,.24-i*.09),V(k*(.16+.064*i),y+.34+i*.17,.31-i*.09),6);
      }
    }
    rod(l,face,.052,V(0,0,0),V(0,-height+.056,0),7);
    egg(l,wool,.083,.19,.10,0,-.08,0);
    box(l,nose,.11,.105,.145,0,-height+.054,.023);
    return {b:batch(b),h:batch(h),l:batch(l,880),height};
  }
  const sheep=parts(false), deer=parts(true);
  function herd(x,z,kind,n,r=4){
    const animals=[];
    for(let i=0;i<n;i++){
      const a=i*2.4+x, d=.68*r*Math.sqrt((i+.4)/n);
      animals.push({x:x+Math.sin(a)*d,z:z+Math.cos(a)*d,yaw:a,t:a,scale:.81+.07*(i%4)});
    }
    herds.push({x,z,kind,r,animals});
  }
  for(const [x,z] of hamlets)herd(x,z+20,sheep,6);
  for(const [x,z] of [[14,33],[-35,25],[11,-36],[-14,81],[-228,-168],[95,-117],[176,-353]])herd(x,z,sheep,5);
  for(let i=0;i<156;i++){
    const x=((i*331)%872)-436,z=((i*139)%802)-606;
    if(plans.some(c=>inside(c,{x,z},14))||hamlets.some(([u,v])=>Math.hypot(u-x,v-z)<31))continue;
    if(camps.some(c=>Math.hypot(c.x-x,c.z-z)<34)||stream.some(([u,v])=>Math.hypot(u-x,v-z)<17)||
      Math.hypot(x-207,z+367)<38)continue;
    herd(x,z,deer,3+i%3,9);
  }
  const shadow=new T.InstancedMesh(new T.CircleGeometry(1,14).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x422913,transparent:true,opacity:.28,depthWrite:false}),220);
  scene.add(shadow);shadow.frustumCulled=false;shadow.count=0;meshes.push(shadow);
  const root=new T.Matrix4(),local=new T.Matrix4(),mat=new T.Matrix4(),scale=V();
  function put(mesh,x,y,z,pitch=0){
    local.makeRotationX(pitch).setPosition(x,y,z);
    mesh.setMatrixAt(mesh.count++,mat.multiplyMatrices(root,local));
  }
  let tick=0;
  return function wildlife(g,dt){
    tick+=dt;if(tick<.041)return;
    const delta=Math.min(.15,tick);tick=0;
    for(const m of meshes)m.count=0;
    for(const {x,z,r,kind,animals} of herds){
      if((x-g.p.x)**2+(z-g.p.z)**2>73**2)continue;
      for(const a of animals){
        const dx=a.x-g.p.x,dz=a.z-g.p.z,edge=Math.hypot(a.x-x,a.z-z)>r;
        const startled=dx*dx+dz*dz<(kind===deer?81:20);
        const speed=startled?(kind===deer?4.85:2.65):edge?.86:Math.sin(a.t+g.time*.69)>.37?.53:0;
        const aim=edge?Math.atan2(x-a.x,z-a.z):startled?Math.atan2(dx,dz):a.t+g.time*.23;
        const turn=Math.atan2(Math.sin(aim-a.yaw),Math.cos(aim-a.yaw));
        a.yaw+=clamp(turn,-delta*5,delta*5);
        if(speed && (!edge || Math.abs(turn)<1.28)){
          a.x+=Math.sin(a.yaw)*speed*delta;a.z+=Math.cos(a.yaw)*speed*delta;
          a.t+=Math.sqrt(speed)*delta*5;
        }
        root.makeRotationY(a.yaw).scale(scale.setScalar(a.scale)).setPosition(a.x,0,a.z);
        local.makeScale(.31,1,.62).setPosition(0,.026,0);
        shadow.setMatrixAt(shadow.count++,mat.multiplyMatrices(root,local));
        const swing=speed?Math.sin(a.t)*(startled?.61:.24):0;
        const y=kind.height+Math.abs(swing)*.084;
        put(kind.b,0,y,0);
        put(kind.h,0,y+.06,.35,speed?-.1:1.36+.16*Math.cos(g.time*2+a.t));
        for(const k of [-1,1])for(const j of [-1,1])put(kind.l,k*.132,y,j*.35,k*j*swing);
      }
    }
    for(const m of meshes)if(m.count)m.instanceMatrix.needsUpdate=true;
  };
}
