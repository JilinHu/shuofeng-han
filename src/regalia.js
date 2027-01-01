import * as T from 'three';
import { V, box, egg, cyl, rod, group, shape, bake, pi } from './land.js';
import { silkMaterial } from './warrior.js';

const templates = new Map(), silks = [];
const sides = [-1, 1];

// A taper swept along a curve, for the helmet feathers and spear tassel.
function plume(p, color, radius, points) {
  const path = new T.CatmullRomCurve3(points.map(a => V(...a)));
  const geo = new T.TubeGeometry(path, 14, radius, 6);
  const v = geo.attributes.position;
  for (let i = 0; i <= 14; i++) {
    const t = i / 14, center = path.getPointAt(t);
    const width = Math.min(1, 0.6 + t * 2, 1.9 * (1 - t) + 0.025);
    for (let j = 0; j <= 6; j++) {
      const k = i * 7 + j;
      v.setXYZ(k, ...V().fromBufferAttribute(v, k).lerp(center, 1 - width));
    }
  }
  shape(p, geo, color);
}

function jewel(p, color, x, y, z, w, h, d) {
  shape(p, new T.OctahedronGeometry(), color, x, y, z).scale.set(w, h, d);
}

// Merge each ornament once per moving part. The existing bones, weapon grips
// and horse gait animate the attached meshes, including in projected shadows.
export function createRegalia(hero, horse) {
  const mantle = hero.root.getObjectByName('mantle');
  const cloth = mantle.children.find(m => m.isMesh), original = cloth.material;
  const layers = [[], [], []];
  for (const tier of [1, 2]) {
    const royal = tier === 2;
    const metal = royal ? 0xffbb38 : 0xb9d6ea, rim = royal ? 0xffec91 : 0xf0ffff;
    const enamel = royal ? 0x511322 : 0x12394e, gem = royal ? 0xe02013 : 0x21cbd2;
    const plate = royal ? 0xa95a12 : 0x537695;
    function add(root, bone, build) {
      const key = [tier, root === horse.root ? 'horse' : 'hero', bone].join('/');
      if (!templates.has(key)) {
        const temp = new T.Group();
        build(temp);
        const mesh = bake(temp).children[0];
        mesh.material.metalness = .32;
        mesh.material.roughness = .39;
        templates.set(key, mesh);
      }
      const mesh = templates.get(key).clone();
      mesh.visible = false;
      mesh.name = key;
      root.getObjectByName(bone).add(mesh);
      layers[tier].push(mesh);
    }
    for (const s of sides) add(hero.root, 'arm' + s, p => {
      for (let i = 0; i < (royal ? 4 : 3); i++) {
        const y = -.15 + i * .059, r = .124 + i * .008;
        const band = group(p, s * .017, y, 0);
        band.rotation.z = s * .19;
        cyl(band, i % 2 ? plate : enamel, r - .016, .079, 0, 0, 0, r, 12);
        cyl(band, metal, r, .013, 0, -.036, 0, r + .003, 12);
        for (const z of [-.6, 0, .6]) jewel(band, rim, s*r*Math.cos(z), -.009, r*Math.sin(z), .009, .013, .009);
      }
      egg(p, metal, .144, .069, .144, s*.027, royal ? .047 : .005, 0);
      if (royal) jewel(p, gem, s*.155, .038, 0, .037, .045, .053);
    });
    add(hero.root, 'body', p => {
      for (const s of sides) {
        rod(p, metal, .022, V(.17*s,.423,.09), V(0,.283,.168));
        rod(p, plate, .017, V(.15*s,.12,.126), V(0,.28,.17));
      }
      for (const [r,c,z] of [[.111,metal,.156],[.09,enamel,.17],[.064,rim,.18]])
        cyl(p,c,r,.023,0,.29,z,r,8).rotation.x = pi/2;
      jewel(p,gem,0,.29,.198,.041,.057,.021);
      box(p,metal,.145,.065,.03,0,.078,.163);
      jewel(p,enamel,0,.078,.18,.051,.03,.012);
    });
    add(hero.root, 'head', p => {
      cyl(p,metal,.121,.029,0,.154,0,.125,16).scale.z = 1.16;
      jewel(p,metal,0,.19,.134,.043,.074,.023);
      jewel(p,gem,0,.187,.153,.023,.032,.014);
      for (const s of sides) {
        rod(p,metal,.014,V(s*.115,.15,0),V(0,.274,0));
        const h = royal ? .61 : .445, x = s*(royal ? .19 : .106);
        plume(p, royal ? 0xc51316 : 0xe3f5ff,.034,
          [[s*.067,.215,0],[x*.68,h*.87,-.08],[x,h,-.24],[x*1.18,h-.14,royal ? -.71 : -.42]]);
        if (royal) plume(p,metal,.017,[[s*.076,.22,0],[x,.42,-.07],[x*1.45,.48,-.34]]);
      }
    });
    add(hero.root, 'weapon', p => {
      cyl(p,enamel,.025,1.48,0,1.108,0);
      for (const y of [.38,.46,1.5,1.57,1.64,1.86])
        cyl(p,metal,.029,.032,0,y,0);
      jewel(p,metal,0,2.085,0,royal ? .097 : .075,.173,.057);
      jewel(p,rim,0,2.085,0,.031,.174,.066);
      const count = royal ? 14 : 8;
      for (let i=0;i<count;i++) {
        const a = 2*pi*i/count, x = Math.cos(a), z = Math.sin(a);
        plume(p,[0xb40913,0xf02a15,0x920920,0xff5421][i%4],royal ? .022 : .016,
          [[x*.036,1.935,z*.036],[x*.081,1.84,z*.081],[x*.091,1.72,z*.091],
           [x*.12+.052,(royal ? 1.4 : 1.55)+.065*Math.cos(3*a),z*.14]]);
      }
      cyl(p,metal,.053,.076,0,1.956,0,.062);
      cyl(p,rim,.063,.016,0,1.925,0);
    });
    add(hero.root,'sword',p => {
      box(p,metal,.021,.851,.038,0,.58,0);
      for (const s of sides) rod(p,metal,.027,V(0,.117,0),V(s*.156,.16,0));
      jewel(p,gem,0,.119,0,.055,.047,.062);
    });
    add(hero.root,'shield',p => {
      shape(p,new T.TorusGeometry(.278,.017,6,24),metal,0,0,.144).scale.y=1.41;
      jewel(p,gem,0,0,.248,.073,.094,.032);
    });
    add(hero.root,'bow',p => {
      for (const s of sides) {
        rod(p,metal,.028,V(0,s*.26,.065),V(0,s*.42,.056));
        rod(p,metal,.024,V(0,s*.57,-.031),V(0,s*.697,-.146));
        jewel(p,gem,0,s*.42,.056,.042,.067,.045);
      }
    });
    add(hero.root,'crossbow',p => {
      for (const s of sides) {
        rod(p,metal,.034,V(0,.074,.532),V(s*.50,.074,.394));
        jewel(p,gem,s*.44,.076,.411,.066,.05,.05);
      }
    });
    add(horse.root,'head',p => {
      const mask = group(p,0,-.115,.325);
      mask.rotation.x = -.51;
      jewel(mask,metal,0,0,0,.119,.219,.051);
      jewel(mask,enamel,0,0,.028,.081,.166,.031);
      jewel(mask,gem,0,.065,.056,.036,.054,.019);
      for (const s of sides) rod(p,metal,.021,V(0,.009,.254),V(s*.14,.042,.086));
      if (royal) plume(p,0xc71112,.053,[[0,.07,.14],[0,.28,.135],[0,.34,.01],[0,.28,-.16]]);
    });
    add(horse.root,'barrel',p => {
      for (const s of sides) {
        // Wrap the skirt around the narrowing hindquarters.
        for (const [i,[x,z,yaw]] of [[.37,-.34,0],[.361,-.49,.15],[.33,-.636,.34],[.262,-.754,.62],[.154,-.836,1.02]].entries()) {
          const panel = group(p,s*x,1.186+.028*i,z,yaw*s);
          const h = (royal ? .47 : .36) - .025*i;
          box(panel,enamel,.036,h,.164,0,0,0);
          for (let j=0;j<(royal ? 4 : 2);j++) {
            const y = h/2-.065-j*.07;
            box(panel,j%2 ? plate : metal,.044,.061,.149,s*.007,y,0);
            jewel(panel,rim,s*.03,y,0,.009,.019,.019);
          }
          box(panel,metal,.045,.022,.165,0,-h/2,0);
          if (royal) cyl(panel,0xbf1710,.013,.121,0,-h/2-.06,0,.034,8);
        }
        rod(p,metal,.037,V(s*.319,1.34,.44),V(s*.235,1.086,.717));
        rod(p,metal,.035,V(s*.235,1.086,.717),V(0,1.056,.789));
      }
      jewel(p,metal,0,1.075,.796,.143,.151,.054);
      jewel(p,gem,0,1.075,.836,.079,.094,.036);
    });
  }
  return {
    equip(tier) {
      horse.setLivery(tier);
      layers.forEach((items, i) => items.forEach(m => { m.visible = i === tier; }));
      cloth.material = tier ? (silks[tier] ??= silkMaterial(tier)) : original;
      mantle.scale.set(1 + .083*tier, 1 + .043*tier, 1);
    },
  };
}
