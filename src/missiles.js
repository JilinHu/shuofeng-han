import * as T from 'three';
import { V, group, box, cyl, bake } from './land.js';
// Reconstruct the most recent part of the actual ballistic arc. A ribbon
// remains readable even when the shaft points nearly straight into the screen.
function flightLines(scene) {
  const steps=14, columns=6, capacity=12, count=(steps+1)*columns*capacity;
  const positions=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  const colors=new T.BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
  const geo=new T.BufferGeometry(),indices=[];
  for(let i=0;i<capacity;i++)for(let j=0;j<steps;j++)for(let k=0;k<columns-1;k++){
    const a=(i*(steps+1)+j)*columns+k,b=a+columns;
    indices.push(a,b,a+1,b,b+1,a+1);
  }
  geo.setIndex(indices);
  geo.setAttribute('position',positions);
  geo.setAttribute('color',colors);
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,
    depthWrite:false,toneMapped:false,fog:false});
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(geo,mat);
  mesh.name='arrowFlight';mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  const center=V(),tangent=V(),eye=V(),side=V();
  const xs=[-1,-.48,-.24,.24,.48,1],alphas=[0,.84,1,1,.84,0];
  const shades=[0x782c07,0xb1510a,0xfff8b9,0xfff8b9,0xb1510a,0x782c07].map(c=>new T.Color(c));
  return (shots,now,camera)=>{
    let n=0;
    const scale=Math.tan(camera.fov*Math.PI/360);
    for(const shot of shots){
      const tail=shot.bow?.23:.155;
      const elapsed=shot.stopped===null?0:now-shot.stopped;
      if(elapsed>=tail||shot.age<=0||n===capacity)continue;
      const length=Math.min(shot.age,tail-elapsed),fade=(1-elapsed/tail)**.7;
      for(let j=0;j<=steps;j++){
        const u=j/steps, back=length*(1-u);
        center.copy(shot.pos).addScaledVector(shot.velocity,-back);
        center.y-=4.88*back*back;
        tangent.copy(shot.velocity);tangent.y+=9.76*back;
        eye.subVectors(camera.position,center);
        side.crossVectors(tangent,eye).normalize();
        const width=(.2+.8*Math.sqrt(u))*Math.min(.25,.005+eye.length()*scale*(shot.bow?.018:.014));
        for(let k=0;k<columns;k++){
          const at=(n*(steps+1)+j)*columns+k,w=width*xs[k],c=shades[k];
          positions.setXYZ(at,center.x+side.x*w,center.y+side.y*w,center.z+side.z*w);
          colors.setXYZW(at,c.r,c.g,c.b,alphas[k]*fade*Math.sqrt(u));
        }
      }
      n++;
    }
    mesh.visible=n>0;
    if(!n)return;
    geo.setDrawRange(0,n*steps*(columns-1)*6);
    positions.needsUpdate=colors.needsUpdate=true;
  };
}

// Reuse a single projectile model. Trajectories use the same clock as damage.
export function createMissiles(scene) {
  const ribbons=flightLines(scene);
  const src = new T.Group();
  cyl(src, 0x6f321b, 0.021, 0.93, 0, 0, 0, 0.021, 5);
  cyl(src, 0xe3d8bc, 0.004, 0.155, 0, 0.5, 0, 0.055, 5);
  for (let i = 0; i < 2; i++) box(src, 0xffe3a2, 0.11, 0.21, 0.014, 0, -0.34, 0, i * 1.57);
  const geo = bake(src, false, false).children[0];
  const shaft = new T.InstancedMesh(geo.geometry, geo.material, 512);
  const player=new T.Group();
  cyl(player,0xc78635,.016,.86,0,-.49,0,.016,7);
  cyl(player,0xebe9da,.001,.13,0,-.065,0,.036,6);
  for(let k=0;k<3;k++){
    const fin=group(player,0,0,0,k*2*Math.PI/3);
    box(fin,0xfdf2ca,.042,.18,.011,.025,-.78,0);
    box(fin,0xb63518,.042,.052,.012,.025,-.83,0);
  }
  const arrow=bake(player,false,false).children[0];
  const personal=new T.InstancedMesh(arrow.geometry,arrow.material,40);
  personal.name='playerShaft';
  const tip=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xfffcd1,toneMapped:false}),12);
  tip.name='arrowHead';
  const trails = new T.InstancedMesh(
    new T.CylinderGeometry(0.033, 0.001, 2.35, 5),
    new T.MeshBasicMaterial({ color: 0xffdc8c, transparent: true, opacity: 0.63, depthWrite: false }),
    512,
  );
  const tmp = new T.Object3D(),
    axis = V(0, 1, 0),
    v = V();
  for (const m of [shaft, trails, personal, tip]) {
    scene.add(m);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  return (g,camera) => {
    let i=0, arrows=0, heads=0;
    ribbons(g.gear.traces,g.time,camera);
    for (const p of g.gear.traces) {
      if(p.stopped!==null && !p.lodged)continue;
      tmp.position.copy(p.pos);
      v.copy(p.velocity).normalize();
      tmp.quaternion.setFromUnitVectors(axis, v);
      tmp.scale.set(1,p.bow?1:.72,1);
      if(p.lodged)tmp.position.addScaledVector(v,.095);
      tmp.updateMatrix();
      if(arrows<40)personal.setMatrixAt(arrows++,tmp.matrix);
      if(!p.lodged && heads<12){
        tmp.scale.setScalar(Math.min(.16,.014+p.pos.distanceTo(camera.position)*.004));
        tmp.updateMatrix();
        tip.setMatrixAt(heads++,tmp.matrix);
      }
    }
    tmp.scale.setScalar(1);
    for (const p of g.army.arrows) {
      if (i >= 512) break;
      let u = (g.time - p.at) / p.duration,
        lift = p.lift ?? 1.22 * p.duration ** 2;
      tmp.scale.setScalar(p.tower === undefined ? 1 : 1.55);
      tmp.position.lerpVectors(p.start, p.end, u);
      tmp.position.y += 4 * lift * u * (1 - u);
      v.subVectors(p.end, p.start);
      v.y += 4 * lift * (1 - 2 * u);
      v.normalize();
      tmp.quaternion.setFromUnitVectors(axis, v);
      tmp.updateMatrix();
      shaft.setMatrixAt(i, tmp.matrix);
      tmp.position.addScaledVector(v, -1.58);
      tmp.updateMatrix();
      trails.setMatrixAt(i, tmp.matrix);
      i++;
    }
    for (const m of [shaft, trails, personal, tip]) {
      m.count = m===personal ? arrows : m===tip ? heads : i;
      m.visible = m.count > 0;
      if (m.visible) m.instanceMatrix.needsUpdate = true;
    }
  };
}
