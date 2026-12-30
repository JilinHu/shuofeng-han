import * as T from 'three';
import { V, box, egg, rod, cyl, bake, group, pi } from './land.js';
const gold=0xd9a74d, pale=0xf7de94, red=0x96291e, iron=0x252a32, wood=0x722f19, white=0xe6f3ef;
const templates = new Map();
function piece(name, build) {
  if (!templates.has(name)) {
    const g=new T.Group();
    build(g);
    templates.set(name,bake(g,false).children[0]);
  }
  const m=templates.get(name).clone();
  m.name=name;
  return m;
}
function sword(g) {
  cyl(g,iron,.026,.24,0,-.005,0);
  for(let i=0;i<7;i++) cyl(g,i%2?red:gold,.027,.011,0,-.095+i*.031,0);
  cyl(g,gold,.053,.032,0,-.134,0);
  box(g,gold,.218,.052,.066,0,.117,0);
  egg(g,0x367f68,.037,.034,.043,0,.119,0);
  cyl(g,0xc8dadf,.032,.843,0,.568,0,.049,4).scale.z=.37;
  cyl(g,white,.0001,.117,0,1.048,0,.032,4).scale.z=.37;
  box(g,0x596872,.01,.805,.033,0,.56,0);
  box(g,pale,.076,.061,.031,0,.17,0);
}
function shield(g) {
  const layer=(color,w,h,d,z)=>cyl(g,color,w,d,0,0,z,w,12);
  for(const [c,w,h,z] of [[gold,.355,.485,.089],[iron,.332,.46,.108],[red,.294,.415,.119]]) {
    const m=layer(c,w,h,.04,z);
    m.rotation.x=pi/2; m.scale.z=h/w;
  }
  for(let i=0;i<12;i++) {
    const a=pi*i/6;
    egg(g,pale,.015,.015,.013,.316*Math.sin(a),.432*Math.cos(a),.137);
  }
  for(let i=0;i<8;i++) {
    const n=group(g);
    n.rotation.z=pi*i/4;
    const h = i % 4 === 0 ? .23 : i % 2 === 0 ? .14 : .152;
    cyl(n,gold,.002,h,0,.085+h/2,.146,.041,4).scale.z=.29;
    egg(n,pale,.014,.014,.014,0,.105+h,.147);
  }
  egg(g,gold,.126,.126,.072,0,0,.155);
  egg(g,iron,.085,.085,.054,0,0,.185);
  box(g,pale,.057,.057,.018,0,0,.239).rotation.z=pi/4;
  box(g,wood,.145,.032,.11,0,0,.034);
}
function bow(g) {
  for(const s of [-1,1]) {
    let last=V(0,0,0);
    for(const [y,z,r,c] of [[.12,.01,.027,iron],[.26,.065,.026,gold],[.42,.056,.023,wood],[.57,-.031,.021,red],[.697,-.146,.018,wood],[.79,-.115,.013,gold]]) {
      const next=V(0,s*y,z);
      rod(g,c,r,last,next);
      egg(g,gold,r*1.12,r*1.7,r*1.12,...next);
      last=next;
    }
  }
}
function crossbow(g) {
  g = group(g);
  g.scale.set(.88,.78,.91);
  box(g,wood,.102,.104,1.03,0,.046,.19);
  box(g,iron,.115,.09,.16,0,.044,-.266);
  box(g,wood,.074,.196,.074,0,-.037,0).rotation.x=.25;
  box(g,gold,.105,.025,.92,0,.105,.18);
  box(g,red,.146,.159,.44,0,.195,.276);
  box(g,iron,.159,.035,.469,0,.282,.276);
  for(const z of [.08,.26,.47])box(g,gold,.154,.182,.025,0,.193,z);
  for(const s of [-1,1]) {
    const a=V(0,.095,.585),b=V(.25*s,.095,.617),c=V(.456*s,.095,.537),d=V(.57*s,.095,.433);
    rod(g,iron,.039,a,b);rod(g,red,.031,b,c);rod(g,wood,.021,c,d);
    egg(g,gold,.025,.025,.035,...d);
    rod(g,white,.005,d,V(0,.09,.052));
    rod(g,gold,.014,V(.077*s,.091,.394),V(.077*s,.305,.18));
    rod(g,iron,.016,V(.077*s,.305,.18),V(.077*s,.305,-.15));
  }
  box(g,red,.18,.044,.065,0,.305,-.15);
  for(let i=0;i<4;i++)box(g,gold,.114,.125,.022,0,.044,i*.257-.214);
}
function arrow(g) {
  rod(g,gold,.014,V(),V(0,0,.85));
  cyl(g,iron,.001,.11,0,0,.86,.035,5).rotation.x=pi/2;
  for(let i=0;i<2;i++){
    const fin=group(g);
    fin.rotation.z=i*pi/2;
    box(fin,white,.012,.081,.161,0,0,.086);
    box(fin,red,.014,.083,.042,0,0,.046);
  }
}
function cord(g){ cyl(g,0xffefba,.007,1,0,.5,0,.007,5); }
export function rackDisplay(parent) {
  const g=group(parent);
  // The scenery builder will bake the entire rack in one pass.
  const add=(fn,x,y,z)=>{const m=group(g,x,y,z);fn(m);return m;};
  add(sword,-.76,.36,.22).rotation.z=-.13;
  add(shield,-.52,.65,.27).rotation.x=-.15;
  add(bow,.035,.89,.32).rotation.y=-.93;
  rod(g,white,.006,V(.128,.1,.247),V(.128,1.68,.247));
  add(crossbow,.55,.56,.28).rotation.set(-pi/2,0,pi/2);
  return g;
}
export function createArms(root,staff) {
  const swordMesh=piece('sword',sword), buckler=piece('shield',shield);
  const longbow=piece('bow',bow), repeater=piece('crossbow',crossbow);
  const strings=[piece('cord',cord),piece('cord',cord)], shaft=piece('playerArrow',arrow);
  const equipment=[swordMesh,buckler,longbow,repeater,shaft,...strings];
  for(const m of equipment){m.visible=false;root.add(m);}
  const up=V(0,1,0), forward=V(0,0,1), d=V(), nock=V();
  let weapon;
  function pose(kind, left, right, block, pitch, draw, aim, recoil, loading, sinceShot) {
    if (kind!==weapon) {
      weapon=kind;
      staff.visible=kind==='spear';
      swordMesh.visible=buckler.visible=kind==='sword';
      longbow.visible=strings[0].visible=strings[1].visible=kind==='bow';
      repeater.visible=kind==='crossbow';
      shaft.visible=false;
    }
    if(kind==='sword'){
      swordMesh.position.copy(right);
      swordMesh.quaternion.copy(staff.quaternion);
      buckler.position.copy(left);
      buckler.rotation.set(-.1,.95*(1-block),-.09);
    } else if(kind==='bow'){
      longbow.position.copy(left);
      longbow.rotation.set(pitch*aim-.14*recoil,0,.29+.63*(1-aim)+.27*recoil);
      const spring=sinceShot<.21 ? Math.sin(sinceShot*105)*.092*recoil : 0;
      nock.set(0,0,-.15+spring).applyQuaternion(longbow.quaternion).add(left);
      nock.lerp(right,draw);
      for(let i=0;i<2;i++) {
        d.set(0,(i?1:-1)*.79,-.115).applyQuaternion(longbow.quaternion).add(left).sub(nock);
        const line=strings[i];
        line.position.copy(nock);
        line.scale.y=d.length();
        line.quaternion.setFromUnitVectors(up,d.normalize());
      }
      shaft.visible=draw>.02;
      shaft.position.copy(nock);
      shaft.quaternion.setFromUnitVectors(forward,d.subVectors(left,nock).normalize());
    } else if(kind==='crossbow'){
      repeater.position.copy(right);
      repeater.rotation.set(.7*(1-aim)+pitch*aim-.13*recoil-.35*loading,0,.4*loading);
    }
  }
  return {sword:swordMesh,pose};
}
