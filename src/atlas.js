import { camps, capital, landmarks, siteName, kindName } from './world.js';
import { bounds, roads } from './terrain.js';
import { plans, hamlets } from './cities.js';

import {coast, heart, margins, territories} from './geography.js';
const TAU = Math.PI * 2;
const parchment = '#eed6a1',
  ink = '#462b17',
  red = '#a8271d',
  jade = '#145d54',
  gold = '#ffbd2e',
  ivory = '#fff1b0';
const sites = [...camps, capital, ...landmarks];
const pigments = ['#cd582b66', '#666360aa', '#658256bd', '#995832ab', '#927b5a9d', '#c88738ad'];
const station = '#254751';
const limbs = ['shield', 'spear', 'bow', 'horse'];
const range = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fill = (c, x, y, w, h, color) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
function label(c, text, x, y, size, col = ink, align = 'center', script = false, outline = null) {
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = col;
  c.font = script
    ? 'bold ' + size + 'px KaiTi,STKaiti,serif'
    : 'bold ' + size + 'px "Microsoft YaHei",sans-serif';
  if (outline) {
    c.lineJoin = 'round';
    c.strokeStyle = outline;
    c.lineWidth = 5;
    c.strokeText(text, x, y);
  }
  c.fillText(text, x, y);
}
function path(c, points, col, width = 1, inside = null) {
  c.beginPath();
  for (const [x, z] of points) c.lineTo(x, z);
  if (inside) {
    c.closePath();
    c.fillStyle = inside;
    c.fill();
  }
  if (col) {
    c.lineWidth = width;
    c.strokeStyle = col;
    c.stroke();
  }
}
function disk(c, x, y, r, col, line = null, width = 1) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  if (col) {
    c.fillStyle = col;
    c.fill();
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = width;
    c.stroke();
  }
}
function fog(c, x, y, r, col) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, col.slice(0, 7) + '00');
  fill(c, x - r, y - r, r * 2, r * 2, g);
}

// One hand-drawn terrain layer shared by the close-range map and the atlas.
// Local random state keeps the drawing independent of the 3-D terrain generator.
// Continue the parchment beyond the playable boundary on wide displays.
const paperEdge = 1700;
function paper(level) {
  const buffer = document.createElement('canvas'),
    density = Math.min(4, Math.floor(2048 / Math.max(2 * bounds.x, bounds.south - bounds.north)));
  buffer.width = 2 * paperEdge * density;
  buffer.height = (bounds.south - bounds.north) * density;
  const c = buffer.getContext('2d');
  c.lineJoin = c.lineCap = 'round';
  c.setTransform(density, 0, 0, density, paperEdge * density, -bounds.north * density);
  let seed = 3241;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rx = () => bounds.x * (2 * random() - 1),
    rz = () => bounds.north + (bounds.south - bounds.north) * random();
  fill(c, -paperEdge, bounds.north, paperEdge * 2, bounds.south - bounds.north, '#e1c28b');
  for (let i = 0; i < 152; i++) fog(c, rx(), rz(), 15 + random() * 63, i % 3 ? '#fbe3ad9e' : '#ac693d44');
  for (const s of camps) fog(c, s.x, s.z, 94, pigments[s.id % pigments.length]);
  fog(c, 0, 15, 100, '#73915579');
  fog(c, 210, -363, 56, '#739155a8');
  for (let i = 0; i < 12400; i++) {
    const x = rx(),
      y = rz(),
      r = 0.1 + random() * 0.36;
    fill(c, x, y, r * (1 + random() * 4), r, i % 3 ? '#9d5d2f30' : '#ffe9bd90');
  }
  // Broken ink ridges around the frontier.
  function ridge(x, y, r) {
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    const top = 0.2 + random() * 0.48,
      a = random() * 0.26 - 0.13;
    path(
      c,
      [
        [-1, 0.06],
        [-0.66, -0.08],
        [-0.37, -0.41],
        [a, -top - 0.39],
        [0.27, -0.48],
        [0.77, -0.06],
        [1, 0.06],
      ],
      '#81512dac',
      0.055,
      '#d7ae71',
    );
    path(
      c,
      [
        [a, -top - 0.39],
        [0.34, -0.46],
        [0.87, 0.025],
        [0.22, -0.12],
      ],
      null,
      0,
      '#88563252',
    );
    for (let i = 0; i < 6; i++) {
      const u = random() * 0.45;
      path(
        c,
        [
          [a + u, -0.48 + u * 0.68],
          [u + 0.23, -0.23 + u * 0.32],
          [u + 0.4, 0.015],
        ],
        '#80512c66',
        0.027,
      );
    }
    path(
      c,
      [
        [-1.1, 0.19],
        [-0.2, 0.13],
        [0.6, 0.21],
      ],
      '#7c503267',
      0.04,
    );
    c.restore();
  }
  for (let i = 0; i < 142; i++) {
    const s = i % 2 ? 1 : -1;
    if (i < 72) ridge(s * (bounds.x - random() * 17), rz(), 9 + random() * 15);
    else
      ridge(rx(), s === 1 ? bounds.south - random() * 17 : bounds.north + random() * 26, 7 + random() * 14);
  }
  // Mountain chains break up the western plateaux and outline the central basins.
  for(const cordillera of [
    [[-895,-70],[-695,-64],[-554,-98],[-376,-60],[-268,-107]],
    [[-860,-436],[-680,-390],[-524,-460],[-363,-527]],
    [[-675,246],[-472,303],[-336,304],[-301,456],[-354,637]],
    [[-283,97],[-135,86],[-45,110],[38,95],[96,61]],
    [[-232,172],[-275,250],[-251,348],[-152,419]],
    [[124,501],[258,486],[354,459],[428,362],[453,257]],
    [[378,-251],[469,-247],[531,-286],[627,-351],[695,-440]],
    [[-363,-641],[-206,-737],[-20,-724],[112,-656]]
  ])for(let j=1;j<cordillera.length;j++){
    const [x,z]=cordillera[j-1],[u,v]=cordillera[j],n=Math.ceil(Math.hypot(x-u,z-v)/17);
    for(let i=0;i<n;i++){
      const t=i/n;
      ridge(x+(u-x)*t,z+(v-z)*t+random()*22,10+random()*18);
    }
  }
  // Painted dust and low dunes distinguish the open northern desert.
  for (let i = 0; i < 102; i++) {
    const x = rx(),
      y = -477 + random() * 178,
      r = 6 + random() * 16;
    if (x > 114 && x < 238 && y > -422) continue;
    c.beginPath();
    c.moveTo(x - r, y);
    c.bezierCurveTo(x - r * 0.26, y - r * 0.06, x - r * 0.23, y - r * 0.64, x + r, y - r * 0.09);
    c.bezierCurveTo(x + r * 0.35, y - r * 0.29, x + r * 0.18, y - r * 0.14, x - r, y);
    c.fillStyle = i % 3 ? '#90522538' : '#fff1c087';
    c.fill();
    path(
      c,
      [
        [x - r * 0.5, y + 1],
        [x, y + 0.35],
        [x + r * 0.4, y + 1.5],
      ],
      '#95613254',
      0.6,
    );
  }
  for (let i = 0; i < 18; i++) {
    const x = -226 + i * 6,
      y = -255 + i * 7.5;
    const r = 7 + random() * 8;
    ridge(x - r * 1.15, y + 12, r);
    ridge(x - r * 1.9, y + 23, r * 0.77);
  }
  for (let i = 0; i < 180; i++) {
    const x = rx(),
      y = rz();
    if (Math.abs(x) < 44 && Math.abs(y) < 42) continue;
    if ((Math.abs(x) > 110 && y < -80 && y > -246) || (x > 130 && y < -300 && y > -432)) {
      for (let k = -2; k <= 2; k++)
        path(
          c,
          [
            [x + k, y - 1 + random()],
            [x, y],
          ],
          '#6d743b8c',
          0.48,
        );
    } else {
      c.beginPath();
      c.moveTo(x - 3, y);
      c.quadraticCurveTo(x, y - 1.4, x + 5, y + 0.22);
      c.strokeStyle = '#9a66386c';
      c.lineWidth = 0.38;
      c.stroke();
      path(
        c,
        [
          [x - 2, y + 0.65],
          [x + 0.8, y + 0.57],
        ],
        '#99734677',
        0.46,
      );
    }
  }
  {
    c.save();
    c.translate(207, -367);
    c.scale(1, 1.5);
    disk(c, 0, 0, 20, '#75895177');
    disk(c, 0, 0, 16, '#5d9193', '#446958', 0.75);
    disk(c, 0, 0, 13, null, '#a6c19d', 0.65);
    for (let j = -2; j <= 2; j++) {
      const x = random() * 8 - 4,
        y = j * 4;
      path(
        c,
        [
          [x - 3, y],
          [x, y - 0.45],
          [x + 3.1, y + 0.1],
        ],
        '#b9d2b6',
        0.73,
      );
    }
    c.restore();
  }
  for (const [width, col] of [
    [5.25, '#a87c4a88'],
    [3.9, '#f9e6b4'],
    [1.2, '#dbb580'],
  ]) {
    for (const line of roads) path(c, line, col, width);
  }
  fill(c, -21, -12, 42, 36, '#efd8a5');

  for (const b of level.obstacles) {
    if (b.disabled) continue;
    // Mark the passable perimeter of isolated rock piles, and sketch their
    // ridgelines instead of rendering rectangular collision boxes.
    if (b.w > 2.45 && b.d > 2.45 && sites.every((site) => range(site, b) > 25)) {
      disk(c, b.x, b.z, b.w, '#8b58303b', '#865a3980', 0.48);
      ridge(b.x - b.w * 0.22, b.z, b.w);
      ridge(b.x + b.w * 0.38, b.z + b.w * 0.33, b.w * 0.73);
      continue;
    }
    if (b.x > 130 && b.z < -86 && b.w < 0.5) {
      disk(c, b.x, b.z, 1.6, '#4c6835b0');
      continue;
    }
    const col = b.h > 3 ? '#593924' : b.h > 1.4 ? '#845133' : '#a3784a';
    fill(c, b.x - b.w, b.z - b.d, b.w * 2, b.d * 2, col);
  }
  for (const thing of level.things) {
    if (thing.kind === 'well' || thing.kind === 'drum' || thing.kind === 'rack')
      disk(c, thing.x, thing.z, 0.87, { well: '#316983', drum: '#b63319', rack: '#714423' }[thing.kind]);
  }
  for (const side of [-1,1]) {
    for (let i=0;i<90;i++) fog(c,side*(bounds.x+random()*800),rz(),24+random()*96,i%3?'#fbe3ad9e':'#ac693d44');
    for (let i=0;i<9;i++) {
      const x=bounds.x+40+random()*550, z=rz();
      for (let j=0;j<14;j++) ridge(side*(x+15*j),z+5*j+random()*23,11+random()*18);
    }
  }
  const shore = [...coast.slice(0,-2),[paperEdge,860],[paperEdge,-286],[1150,-236],[1040,-260],coast[0]];
  path(c,shore,'#477375',3,'#78a7a6');
  for(let j=0;j<6;j++)path(c,shore.map(([x,z])=>[x+j*2,z+j*1.7]),'#dbe3bc62',.9);
  return buffer;
}

// The same symbols are used in the legend, the camp rosters and local view.
const glyphs = {
  shield: [
    [-0.88, -0.66],
    [0, -1],
    [0.88, -0.66],
    [0.76, 0.35],
    [0, 1.03],
    [-0.76, 0.35],
  ],
  spear: [
    [0, -1.14],
    [1, 0.8],
    [-1, 0.8],
  ],
  horse: [
    [0, -1.17],
    [1.06, 0],
    [0, 1.17],
    [-1.06, 0],
  ],
  boss: Array.from({ length: 10 }, (_, i) => {
    const angle = (TAU * i) / 10,
      r = i % 2 ? 0.51 : 1.28;
    return [Math.sin(angle) * r, -Math.cos(angle) * r];
  }),
};
function token(c, x, y, kind, size, col, line = '#fff0c2', width = 1) {
  if (kind === 'bow') {
    disk(c, x, y, size * 0.89, col, line, width);
    return;
  }
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  path(c, glyphs[kind] || glyphs.spear, line, width / size, col);
  c.restore();
}
function player(c, g, x, z, size) {
  c.save();
  c.translate(x, z);
  c.rotate(g.angle);
  const gradient = c.createRadialGradient(0, 0, 0, 0, 0, size * 3.5);
  gradient.addColorStop(0, '#59321cba');
  gradient.addColorStop(1, '#57371d00');
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, size * 3.5, -2.16, -0.98);
  c.fillStyle = gradient;
  c.fill();
  c.rotate(Math.PI - g.facing - g.angle);
  c.scale(size, size);
  path(
    c,
    [
      [0, -1.1],
      [0.68, 0.74],
      [0, 0.39],
      [-0.68, 0.74],
    ],
    '#391c11',
    0.15,
    '#fff8e0',
  );
  c.restore();
}
function compass(c, x, y) {
  c.save();
  c.translate(x, y);
  disk(c, 0, 0, 36, '#ecd09baf', ink, 1.1);
  disk(c, 0, 0, 29, null, ink, 1);
  for (let i = 0; i < 8; i++) {
    let n = i % 2 ? 24 : 43;
    path(
      c,
      [
        [-5, 0],
        [0, -n],
        [5, 0],
      ],
      ink,
      1.6,
      parchment,
    );
    path(
      c,
      [
        [-5, 0],
        [0, -n],
        [0, 0],
      ],
      null,
      1,
      ink,
    );
    c.rotate(TAU / 8);
  }
  disk(c, 0, 0, 15, red);
  label(c, '北', 0, 1, 21, '#ffe6b8', 'center', true);
  c.restore();
}

const baseScale = Math.min(720 / (2 * bounds.x), 658 / (bounds.south - bounds.north));
let mapWidth = 780;
let mapScale=baseScale,centerX=0,centerZ = (bounds.south + bounds.north) / 2;
const abscissa = (x) => mapWidth / 2 + (x-centerX) * mapScale,
  ordinate = (z) => 355 + (z - centerZ) * mapScale;
const scaleX = abscissa(bounds.x) - abscissa(-bounds.x);
const scaleY = ordinate(bounds.south) - ordinate(bounds.north);
const pins=[];
function outpost(c, x, y, scale = 1) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  disk(c, 0, 0, 13, station, '#fff0c2', 2);
  path(
    c,
    [
      [-8, -1],
      [0, -8],
      [8, -1],
    ],
    null,
    0,
    '#ffebc0',
  );
  fill(c, -6, 0, 12, 6, '#ffebc0');
  fill(c, -2, 2, 4, 4, station);
  c.restore();
}

function province(c, name, x, y, angle, size) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  label(c, name, 0, 0, size, '#67411cda', 'center', true, '#efd7a1ef');
  c.restore();
}

function frame(c) {
  const x0 = mapWidth / 2 - scaleX / 2, y0 = 355 - scaleY / 2;
  fill(c, 0, 0, mapWidth, 780, '#ac7b45');

  const gradient = c.createRadialGradient(mapWidth/2, 350, 232, mapWidth/2, 350, mapWidth*.65);
  gradient.addColorStop(0, '#54361000');
  gradient.addColorStop(1, '#48220170');
  fill(c, 0, 0, mapWidth, 712, gradient);
  c.strokeStyle = '#4728118c';
  c.lineWidth = 2;
  c.strokeRect(x0, y0, scaleX, scaleY);
  for (let x = Math.ceil(-bounds.x / 50) * 50; x <= bounds.x; x += 50) {
    for (let z of [bounds.north, bounds.south]) {
      path(
        c,
        [
          [(mapWidth/2 + x*baseScale), (355 + (z-10)*baseScale)],
          [(mapWidth/2 + x*baseScale), (355 + (z-10)*baseScale) + (z < 0 ? -7 : 7)],
        ],
        ink,
        2,
      );
    }
  }
  for (let z = Math.ceil(bounds.north / 50) * 50; z <= bounds.south; z += 50) {
    for (let x of [-bounds.x, bounds.x])
      path(
        c,
        [
          [(mapWidth/2 + x*baseScale), (355 + (z-10)*baseScale)],
          [(mapWidth/2 + x*baseScale) + (x < 0 ? -7 : 7), (355 + (z-10)*baseScale)],
        ],
        ink,
        2,
      );
  }
  fill(c, 0, 708, mapWidth, 72, '#392717');
  fill(c, 0, 709, mapWidth, 2, '#cfac73');
  c.save();
  c.translate((mapWidth - 780) / 2, 0);
  const legend = [
    ['shield', '盾兵'],
    ['spear', '矛兵'],
    ['bow', '弓手'],
    ['horse', '骑兵'],
    ['han', '汉将'],
    ['boss', '敌将'],
  ];
  for (let i = 0; i < legend.length; i++) {
    const x = 22 + i * 85;
    const [kind, name] = legend[i];
    if(kind==='boss')disk(c,x,745,13,red,gold,2);
    if(kind==='han')generalSeal(c,x,745,12,false);
    else token(c, x, 745, kind, 10, kind === 'boss' ? gold : '#f5dbad');
    label(c, name, x + 17, 745, 20, '#ffe5b5', 'left');
  }
  fill(c, 515, 728, 1, 36, '#957c59');
  for (let i = 0; i < 2; i++) {
    const x = 540 + 84 * i;
    disk(c,x,745,i?8:10,i?red:'#308676',i?null:'#fff0c9',1.5);
    label(c, i ? '敌军' : '汉军', x + 17, 745, 20, '#ffe5b5', 'left');
  }
  outpost(c, 708, 745, 0.82);
  label(c, '驿站', 725, 745, 20, '#ffe5b5', 'left');
  c.restore();
}

const serviceSigns = {
  merchant: ['市', '#814118'],
  recruiter: ['募', '#193949'],
  doctor: ['医', '#19628a'],
};
function service(c, x, y, kind, size, selected) {
  const [name, color] = serviceSigns[kind];
  const outer = selected ? '#fff7cd' : '#f4d092';
  fill(c, x - size / 2, y - size / 2, size, size, outer);
  fill(
    c,
    x - size / 2 + 2,
    y - size / 2 + 2,
    size - 4,
    size - 4,
    selected ? gold : color,
  );
  label(c, name, x, y + 1, size - 7, selected ? ink : '#ffecb7');
}
function standard(c, x, y, size) {
  const dx = x + size * 0.61,
    dy = y - size * 0.88;
  path(
    c,
    [
      [x, y],
      [x, dy - size * 0.54],
    ],
    ink,
    5,
  );
  path(
    c,
    [
      [x, y],
      [x, dy - size * 0.54],
    ],
    gold,
    2,
  );
  fill(c, x + 1, dy - size / 2, size * 1.12, size, '#261e1e');
  fill(c, x + 3, dy - size / 2 + 2, size * 1.12 - 4, size - 4, '#ffd75d');
  label(c, '御', dx, dy + 1, size - 6, '#46200c', 'center', true);
}

// One remaining road per detachment. A marching column has individual
// offset paths for its ranks, so draw just the middle file on the atlas.
function movements(c, units, enemy, replacing) {
  const columns = new Map();
  for (const u of units) {
    if (!u.health || u === replacing || u.campaign || (!u.march && !u.raid)) continue;
    const m = u.march;
    // Simultaneous orders for different field posts need separate routes.
    const key = u.officer ? u.commander : m ? [m.from, m.to, m.mission, m.when].join('/') : 'raid';
    if (!columns.has(key)) columns.set(key, []);
    columns.get(key).push(u);
  }
  for (const col of columns.values()) {
    col.sort((a,b)=>(a.march?.index||0)-(b.march?.index||0));
    const u = col[Math.floor(col.length / 2)],
      m = u.march;
    const detour = m && u.destination===m.points[m.index] && u.detour ? u.detour.slice().reverse() : [];
    const road = m ? detour.concat(m.points.slice(m.index)) : [{ x: 0, z: -12 }];
    const line = [u.pos, ...road].map((p) => [abscissa(p.x), ordinate(p.z)]);
    const color = enemy ? red : u.elite ? '#9c5d0d' : jade;
    c.save();
    // Mark the actual location of a column, distinct from the arrows ahead.
    const [x, y] = line[0];
    if(!enemy){
      disk(c, x, y, 10, color + '52', ivory, 2);
      disk(c, x, y, 11, null, color, 1.5);
    }
    path(c, line, '#ffebbcbd', 7);
    c.setLineDash([7, 6]);
    path(c, line, color, 3.5);
    c.restore();
    if(!u.officer && !u.elite){
      const status=col.some(v=>v.active||v.lock)?'接战':'行军';
      label(c,status+' '+col.length+'人',x,y-19,15,color,'center',false,ivory);
    }
    let next = 20;
    for (let i = 1; i < line.length; i++) {
      const [x, y] = line[i - 1],
        dx = line[i][0] - x,
        dy = line[i][1] - y;
      const len = Math.hypot(dx, dy);
      if (!len) continue;
      while (next <= len) {
        c.save();
        c.translate(x + (dx * next) / len, y + (dy * next) / len);
        c.rotate(Math.atan2(dy, dx));
        path(
          c,
          [
            [10, 0],
            [-7, -8],
            [-3, 0],
            [-7, 8],
          ],
          '#ffebbc',
          2,
          color,
        );
        c.restore();
        next += 64;
      }
      next -= len;
    }
  }
}

function orderFlag(c, goal, pending) {
  const x = abscissa(goal.x),
    y = ordinate(goal.z);
  c.save();
  c.translate(x, y);
  c.scale(x > mapWidth - 75 ? -1 : 1, y < 54 ? -1 : 1);
  const flag = [
    [0, -41],
    [35, -41],
    [26, -30],
    [35, -19],
    [0, -19],
  ];
  const accent = pending ? gold : jade;
  path(c, flag, ink, 7, accent);
  path(c, flag, ivory, 2.5);
  path(
    c,
    [
      [0, -45],
      [0, 0],
    ],
    ink,
    6,
  );
  path(
    c,
    [
      [0, -45],
      [0, 0],
    ],
    ivory,
    2.5,
  );
  disk(c, 0, 0, 8, accent, ink, 3);
  disk(c, 0, 0, 4, null, ivory, 2.5);
  c.restore();
}

function route(c, x, z, toX, toZ, wide) {
  c.save();
  c.setLineDash([8, 7]);
  const line = [
    [x, z],
    [toX, toZ],
  ];
  path(c, line, '#563818d4', wide ? 5 : 6);
  path(c, line, '#ffca47', wide ? 2.7 : 3.5);
  c.restore();
}

function edgeArrow(c, angle, accent) {
  c.save();
  c.translate(200, 200);
  c.rotate(angle);
  c.translate(0, Math.cos(angle) > 0.982 ? -149 : -171);
  path(
    c,
    [
      [0, -15],
      [13, 9],
      [0, 4],
      [-13, 9],
    ],
    accent === gold || accent === ivory ? '#472513' : '#f9e3b8',
    accent === gold || accent === ivory ? 3.75 : 2.6,
    accent,
  );
  c.restore();
}

// Coordinates are in the original canvas, independent of the displayed size.
// Keep the leader on the real unit, moving only its caption out of the way.
function officerBox(x, y, w, h, avoid, mini) {
  let best,
    score = Infinity;
  const gap = mini ? 15 : 29;
  const xs = [x - w / 2, x - w - gap, x + gap],
    ys = [y - h / 2, y - gap - h, y + gap];
  // The full atlas can also try the spaces immediately beside each city.
  // Keep the moving radar on a small fixed set of candidate positions.
  if (!mini) {
    for (const b of avoid) {
      xs.push(b.left - w - 6, b.left + b.w + 6);
      ys.push(b.top - h - 6, b.top + b.h + 6);
    }
  } else {
    xs.push(200 - w / 2);
    ys.push(88, 132, 226, 266);
  }
  for (const a of xs)
    for (const d of ys) {
      const left = clamp(a, 8, (mini ? 392 : mapWidth - 8) - w);
      const top = clamp(d, 8, (mini ? 392 : 698) - h);
      const right = left + w,
        bottom = top + h;
      if (mini && Math.hypot(Math.abs(left + w / 2 - 200) + w / 2, Math.abs(top + h / 2 - 200) + h / 2) > 186)
        continue;
      const tipX = clamp(x, left, right),
        tipY = clamp(y, top, bottom);
      let cost = Math.hypot(x - tipX, y - tipY) + 0.34 * Math.hypot(x - left - w / 2, y - top - h / 2);
      if (cost >= score) continue;
      for (const box of avoid) {
        const dx = Math.min(right + 5, box.left + box.w) - Math.max(left - 5, box.left);
        const dz = Math.min(bottom + 5, box.top + box.h) - Math.max(top - 5, box.top);
        if (dx > 0 && dz > 0) cost += 500 + dx * dz;
        if (cost >= score) break;
      }
      if (cost < score) {
        score = cost;
        best = { left, top, w, h, tipX, tipY };
      }
    }
  avoid.push(best);
  return best;
}
function groupOfficers(units) {
  const groups = [];
  for (const u of units) {
    const x = abscissa(u.pos.x),
      y = ordinate(u.pos.z);
    let group = groups.find((b) => Math.hypot(b.x - x, b.y - y) < 23);
    if (!group) groups.push((group = { x, y, units: [] }));
    group.units.push(u);
    group.x += (x - group.x) / group.units.length;
    group.y += (y - group.y) / group.units.length;
  }
  return groups;
}
function reserve(x, y, r) {
  return { left: x - r, top: y - r, w: 2 * r, h: 2 * r };
}
function generalSeal(c, x, y, size, selected) {
  disk(c, x, y, size + 1, selected ? gold : jade, ink, 2.5);
  disk(c, x, y, size - 0.6, null, selected ? ivory : '#ffdc80', 1.8);
  token(c, x, y, 'boss', size * 0.65, selected ? jade : '#ffda72', null);
}
function leader(c, x, y, b) {
  const link = [
    [x, y],
    [b.tipX, b.tipY],
  ];
  path(c, link, '#423119', 5);
  path(c, link, '#ffdb83', 2.3);
}

export function createAtlas(g, level, town) {
  const board = document.getElementById('atlas'),
    radar = document.getElementById('map');
  const big = board.getContext('2d'),
    small = radar.getContext('2d');

  const background = paper(level);
  const staticMap = document.createElement('canvas');
  const overviewScale = baseScale * 1.6;
  const overviewZ = 330 - 353 / overviewScale;
  let preset = 'allChina';
  function resizeAtlas() {
    const chart = board.parentElement;
    if (!chart.clientHeight || !chart.clientWidth) return;
    const width = Math.round(780 * chart.clientWidth / chart.clientHeight);
    if (staticMap.width === width) return;
    mapWidth = width;
    board.parentElement.style.setProperty('--aspect', width / 780);
    board.width = 2 * width;
    board.height = 1560;
    big.scale(2, 2);
    staticMap.width = width;
    staticMap.height = 780;
    frame(staticMap.getContext('2d'));
    if (preset === 'allChina') return constrainView(overviewScale, 0, overviewZ);
    constrainView(mapScale, centerX, centerZ);
  }
  const armies = g.army;

  const officerPins = document.getElementById('officerPins');
  const pinsByName = new Map();
  const officers = () => Array.from(g.realm?.hired?.values() || []).filter((u) => u.health > 0);
  const held = (site) => g.realm?.towns[site.id]?.owned ?? site === capital;
  g.waypoint ??= null;
  const year = () => g.history?.bc ?? 141;
  const objective = () => (g.history?.objective?.done ? null : g.history?.objective?.point || g.history?.objective?.site);
  const nameOf = (site) => site.duty ? site.name : siteName(site.site || site, year());
  // A draft belongs to this visit to the atlas. Only confirmation reaches the
  // simulation, and issuing an order never replaces the player's waypoint.
  const orders = document.getElementById('officerOrders'),
    roster = document.getElementById('mapOfficer'),
    exact = document.getElementById('exactPoint'),
    send = document.getElementById('sendOfficer'),
    recall = document.getElementById('recallOfficer'),
    hint = document.getElementById('officerHint'),
    command = document.getElementById('mapCommand'),
    dispatch = document.getElementById('mapDispatch');
  let picking = false,
    draft = null,
    feedback = '',
    feedbackUntil = 0,
    lastAtlas = -Infinity;
  // Keep control nodes and focus intact while time advances under the map.
  function text(el, value) {
    if (el.textContent !== value) el.textContent = value;
  }
  function inform(message) {
    feedback = message;
    feedbackUntil = g.time + 2.7;
  }
  function resetOrder(choosing = false) {
    picking = choosing;
    draft = null;
    feedback = '';
    exact.checked = false;
  }
  function showDispatch(show) {
    dispatch.hidden=!show;
    command.setAttribute('aria-expanded',String(show));
    if(!show)resetOrder();
  }
  command.onclick=()=>{showDispatch(dispatch.hidden);atlas();};
  function openAtlas() {
    showDispatch(false);
    resetOrder();
    const selected = roster.value || g.waypoint?.officer;
    roster.replaceChildren(...officers().map((u) => new Option(u.commander, u.commander)));
    if (g.realm?.hired.get(selected)?.health) roster.value = selected;
    atlas();
  }
  function live() {
    if (g.time >= lastAtlas && g.time - lastAtlas < 0.16) return false;
    atlas();
    return true;
  }
  function syncRoster(units) {
    const selected = roster.value;
    for (const [name, button] of pinsByName)
      if (!g.realm.hired.get(name)?.health) {
        button.remove();
        pinsByName.delete(name);
      }
    for (let i = roster.options.length - 1; i >= 0; i--)
      if (!g.realm.hired.get(roster.options[i].value)?.health) roster.remove(i);
    for (const u of units)
      if (!Array.from(roster.options).some((opt) => opt.value === u.commander))
        roster.add(new Option(u.commander, u.commander));
    // Never transfer an in-progress order to a replacement officer.
    if (selected && selected !== roster.value) {
      resetOrder();
      inform(selected + (g.realm.patient(selected)?.health===0?'重伤，正在长安休养':'已离队，请重新选将'));
    }
  }
  function changedSide() {
    return draft?.owned !== undefined && draft.owned !== g.realm.towns[draft.order.town]?.owned;
  }
  function draftTitle() {
    if (draft.owned !== undefined) return (draft.owned ? '调驻' : '进攻') + nameOf(draft.point);
    return draft.point.id !== undefined ? '驻守' + nameOf(draft.point) : '驻守此处';
  }
  function orderControls(unit, goal) {
    orders.querySelector('.dispatchRow').hidden = !unit;
    orders.classList.toggle('picking', picking);
    exact.parentElement.hidden = !picking;
    board.setAttribute('aria-label',picking?'选择武将目的地':'大汉军图');
    if (!unit) {
      text(hint, '调将　暂无可派遣的武将。可在我方城池向军吏延请。');
      return;
    }
    for (const option of roster.options) {
      const u = g.realm.hired.get(option.value);
      text(option, u.commander + ' · ' + g.realm.duty(u));
    }
    recall.disabled = !picking && unit.following;
    text(recall, picking ? '取消' : `召回随行 · ${g.realm.followFee(unit)} 钱`);
    send.disabled = picking && (!draft || changedSide());
    text(send, picking ? '确认下令' : goal ? '更改军令' : '地图派遣');
    const distance = goal && Math.round(range(unit.pos, goal)) + ' 米';
    if (changedSide()) text(hint, nameOf(draft.point) + '已易手，请重新点选目标');
    else if (feedback && g.time < feedbackUntil) text(hint, feedback);
    else if (draft) text(hint, draftTitle() + ' · 相距 ' + distance);
    else if (picking)
      text(hint, exact.checked ? '点图中任意位置驻守。' : '点地名调往该地，点空地驻守。');
    else if (goal) text(hint, '青旗 · ' + goal.name + '　相距 ' + distance);
    else text(hint, unit.commander+' · '+g.realm.duty(unit));
  }
  function issue(order) {
    if (changedSide() || !g.realm.hired.get(roster.value)?.health) return atlas();
    const error = g.realm.orderOfficer(roster.value, order);
    if (!error) resetOrder();
    inform(error || g.realm.news[0].message);
    atlas();
  }
  roster.onchange = () => {
    resetOrder(picking);
    atlas();
  };
  exact.onchange = () => {
    draft = null;
    feedback = '';
    atlas();
  };
  send.onclick = () => {
    if (draft) return issue(draft.order);
    resetOrder(true);
    atlas();
  };
  recall.onclick = () => {
    if (!picking) return issue({ follow: true });
    resetOrder();
    atlas();
  };
  function heading(c,wp,target){
    fill(c,16,14,186,54,'#402916ed');
    c.strokeStyle='#deba7e';c.lineWidth=1.2;c.strokeRect(19,17,180,48);
    label(c,'大 汉 舆 图',109,33,23,ivory,'center',true);
    label(c,'前'+year()+'年 · 疆域示意',109,55,15,'#ebc888');
    c.save();c.translate(mapWidth-50,55);c.scale(.62,.62);compass(c,0,0);c.restore();
    const dest=wp||target;
    const tracked=wp?.column && g.realm.campaigns.active().find(t=>t.id===wp.column);
    text(document.getElementById('mapDest'),tracked?tracked.leader+' · '+tracked.phase+(tracked.phase==='攻城'?' · '+tracked.objective:'')+'　汉 '+tracked.friendly.length+' / 敌 '+tracked.opposition:dest?((wp?'导航　':'史事　')+nameOf(dest)+'　'+Math.round(range(g.p,dest))+' 米'):'');
  }
  function placePin(button,x,y,w,h){
    const pct=(n,size=780)=>n*100/size+'%';
    Object.assign(button.style,{left:pct(x,mapWidth),top:pct(y),width:pct(w,mapWidth),height:pct(h)});
  }
  function officerNames(c, wp, lead, goal, living) {

    const occupied = [
      ...pins,
      ...pins.map((p) => reserve(p.x, p.y, 17)),
      { left: 12, top: 12, w: 195, h: 60 },
      reserve(mapWidth-103, 91, 54),
      { left: mapWidth-176, top: 611, w: 144, h: 62 },
      reserve(abscissa(g.p.x), ordinate(g.p.z), 23),
    ];
    if (goal) occupied.push(reserve(abscissa(goal.x) + 14, ordinate(goal.z) - 19, 27));
    if (lead?.health) occupied.push(reserve(abscissa(lead.pos.x) + 15, ordinate(lead.pos.z) - 23, 26));
    const visible=p=>abscissa(p.x)>=2&&abscissa(p.x)<mapWidth-2&&ordinate(p.z)>=2&&ordinate(p.z)<705;
    const deployed=living.filter(u=>visible(u.pos));
    for(const [name,button] of pinsByName)button.hidden=!visible(g.realm.hired.get(name).pos);
    const columns=g.realm.campaigns.active().filter(t=>t.lead);
    for(const u of [...deployed,...columns.map(t=>t.lead)])occupied.push(reserve(abscissa(u.pos.x),ordinate(u.pos.z),14));
    // Keep the pin at the unit's position. Only the caption moves to avoid cities.
    const captions = [];
    function badge(pos,name,button,selected=false,home=false){
      if(button)button.hidden=!visible(pos);
      if(!visible(pos))return;
      const x=abscissa(pos.x),y=ordinate(pos.z),w=20*name.length+25,h=31;
      const b=officerBox(x,y,w,h,occupied,false);
      leader(c,x,y,b);
      if(!home)generalSeal(c,x,y,10,selected);
      if(button){
        text(button,name);
        button.setAttribute('aria-pressed',String(selected));
        placePin(button,b.left,b.top,w,h);
      }else{
        captions.push({ b, w, h, name, home });
      }
    }
    for(const [i,t] of columns.entries()){
      const name=t.lead.commander||t.leader+'部';
      badge(t.lead.pos,name,campaignList.children[i],wp?.column===t.id);
    }
    for(const u of armies.allies)if(u.health&&u.courtGeneral)badge(u.pos,u.commander+' · 待聘');
    if(lead?.health)badge(lead.pos,'汉武帝',null,false,true);
    for (const { x, y, units } of groupOfficers(deployed)) {
      const grouped = units.length > 1;
      const longest = Math.max(...units.map((u) => u.commander.length));
      const width = grouped ? 35 + 21 * longest : 42 + 23 * longest;
      const height = grouped ? 31 : 35;
      const b = officerBox(x, y, width, (height + 4) * units.length - 4, occupied, false);
      leader(c, x, y, b);
      for(const u of units)generalSeal(c,abscissa(u.pos.x),ordinate(u.pos.z),10,wp?.officer===u.commander);
      for (const [index, u] of units.entries()) {
        const name = u.commander,
          selected = wp?.officer === name;
        let button = pinsByName.get(name);
        if (!button) {
          button = document.createElement('button');
          button.type = 'button';
          button.textContent = name;
          button.dataset.officer = name;
          button.onclick = () => {
            if (!g.realm.hired.get(name)?.health) return atlas();
            roster.value = name;
            feedback = '';
            g.realm.trackOfficer(name);
            atlas();
          };
          pinsByName.set(name, button);
          officerPins.append(button);
        }
        button.classList.toggle('grouped', grouped);
        button.setAttribute('aria-pressed', String(selected));
        const duty = g.realm.duty(u);
        button.title =
          name +
          ' · ' +
          duty +
          ' · ' +
          Math.round(range(g.p, u.pos)) +
          ' 米，点击' +
          (selected ? '取消追踪' : '追踪');
        placePin(button,b.left,b.top+index*(height+4),width,height);
      }
    }
    // Draw captions over the lines connecting other generals to their posts.
    for (const { b, w, h, name, home } of captions) {
      fill(c,b.left-1,b.top-1,w+2,h+2,'#f3d38e');
      fill(c,b.left,b.top,w,h,home?'#203931':jade);
      label(c,name,b.left+w/2,b.top+h/2+1,19,home?'#ffda81':ivory);
    }
  }
  function walls(c,X,Z,mini) {
    c.save();
    for(const [x,z] of hamlets)disk(c,X(x),Z(z),mini?6:3,'#956634',parchment,1);
    for(const a of plans){
      const gate=g.siege?.gates.find(v=>v.id===a.id);
      const l=X(a.x-a.w),r=X(a.x+a.w),n=Z(a.back),s=Z(a.front);
      const opening=(x,y,u,v,gap)=>{
        const stroke=(p,q,b,d,col)=>{
          c.strokeStyle=col;c.beginPath();c.moveTo(p,q);c.lineTo(b,d);c.stroke();
        };
        if(!gap)return stroke(x,y,u,v,ink);
        const f=4/(x===u?a.front-a.back:a.w*2);
        const h=(u-x)*f,k=(v-y)*f,m=(u+x)/2,t=(v+y)/2;
        stroke(x,y,m-h,t-k,ink);stroke(m+h,t+k,u,v,ink);
        if(y===s&&gate?.mode==='sealed')stroke(m-h,t,m+h,t,red);
        if(y===s&&gate?.mode==='breach')stroke(m-h,t,m+h,t,gold);
      };
      c.lineWidth=mini?5:2;
      opening(l,s,r,s,true);opening(l,n,r,n,a.site===capital);
      for(const x of [l,r])opening(x,n,x,s,a.site===capital);
    }
    c.restore();
  }
  const historical=document.createElement('canvas');
  historical.width=background.width;historical.height=background.height;
  let period=-1;
  function survey(){
    const active=margins.filter(([bc])=>year()<=bc);
    if(period!==active.length){
      period=active.length;
      const c=historical.getContext('2d');
      c.drawImage(background,0,0);
      c.save();c.translate(paperEdge,-bounds.north);
      c.lineJoin='round';
      c.beginPath();
      for(const polygon of [heart,...active.map(a=>a[1])]){
        c.moveTo(...polygon[0]);for(const p of polygon)c.lineTo(...p);c.closePath();
      }
      c.fillStyle='#537e5360';c.fill();
      c.setLineDash([9,6]);c.strokeStyle='#345b3d85';c.lineWidth=2;c.stroke();c.setLineDash([]);
      c.restore();
    }
    return historical;
  }
  const campaignList=document.getElementById('northern');
  function fieldDispatches(){
    const patients=g.realm.medicalRoll();
    const court=armies.allies.filter(u=>u.courtGeneral&&u.health);
    text(document.getElementById('returningGenerals'),[
      patients.length?'长安休养　'+patients.map(u=>u.commander+' '+g.realm.careTime(u)).join('　'):'',
      court.length?'长安待聘　'+court.map(u=>u.commander).join('、')+' · 请向军吏延请':''
    ].filter(Boolean).join('\n'));
    const columns=g.realm.campaigns.active().filter(t=>t.lead);
    const ids=columns.map(t=>t.id).join(',');
    if(campaignList.dataset.ids!==ids){
      campaignList.dataset.ids=ids;
      campaignList.replaceChildren(...columns.map(t=>{
        const b=document.createElement('button');
        b.onclick=()=>{g.realm.campaigns.track(t.id);atlas();};return b;
      }));
    }
    for(const [i,t] of columns.entries()){
      const button=campaignList.children[i];
      button.dataset.column=t.id;
      button.title=t.leader+' · '+t.source+'出塞　'+(t.phase==='攻城'?t.objective:t.field)+'　'+t.phase+'　汉 '+t.friendly.length+' / 敌 '+t.opposition;
      button.setAttribute('aria-label',button.title+(g.waypoint?.column===t.id?'　取消追踪':'　追踪'));
    }
  }
  function drawLandscape(c){
    const X=abscissa,Z=ordinate;
    const scale=mapScale/baseScale;
    c.drawImage(staticMap,0,0);
    c.save();c.beginPath();c.rect(0,0,mapWidth,708);c.clip();
    c.drawImage(survey(),X(-paperEdge),Z(bounds.north),2*paperEdge*mapScale,scaleY*scale);
    if(scale>1.8)walls(c,X,Z,false);
    const fixed=[],areas=[];
    for(const t of g.realm.campaigns.active())if(t.lead){
      const x=X(t.lead.pos.x),y=Z(t.lead.pos.z);
      fixed.push({left:x-29,top:y-29,w:58,h:37});
    }
    pins.length=0;
    const overlap=(a,b)=>a.left<b.left+b.w+2&&b.left<a.left+a.w+2&&a.top<b.top+b.h+2&&b.top<a.top+a.h+2;
    const inside=b=>b.left>=4&&b.top>=5&&b.left+b.w<mapWidth-4&&b.top+b.h<704;
    const tech=scale>=2;
    const occupied=[{left:13,top:12,w:194,h:62},{left:mapWidth-97,top:12,w:83,h:83}];
    const visible=sites.filter(s=>(!s.civil||g.realm.towns[s.id])&&X(s.x)>0&&X(s.x)<mapWidth&&Z(s.z)>0&&Z(s.z)<708);
    for(const s of visible){
      const r=g.realm.towns[s.id]?tech?Math.max(19,12*mapScale+12):11:3;
      fixed.push(reserve(X(s.x),Z(s.z),r));
    }
    for(const site of visible){
      const x=X(site.x),y=Z(site.z),town=g.realm.towns[site.id];
      const name=nameOf(site),size=town?(tech?21:16):(tech?17:14);
      const detail=tech&&town, capitalCard=site===capital;
      const soldiers=detail?g.realm.soldiers(town):[];
      const extra=detail?g.realm.otherTroops(town,soldiers,{hideHanWatch:true}):null;
      let other='';
      if(extra?.details){
        if(extra.groups===1) other='另有 '+extra.details;
        else if(extra.han && extra.enemy) other='另有 汉 '+extra.han+' · 敌 '+extra.enemy;
        else other='另有'+(extra.han?'汉军 ':'敌军 ')+(extra.han+extra.enemy)+' 人';
      }
      const w=detail?Math.max(capitalCard?174:108,other.length*15+10):size*name.length+(town?12:3);
      const h=detail?(capitalCard?80:53)+(other?22:0):size+5;
      const offset=town?(tech?Math.max(22,12*mapScale+14):15):4;
      let b=null;
      if(scale===1&&town){
        // Short leader lines in the crowded northern corridor.
        const offsets={capital:[-23,18],0:[-57,-11],1:[-73,-6],2:[14,8],3:[-73,-12],13:[14,-19],12:[15,-11]};
        const pair=offsets[site.id];
        if(pair)b={left:x+pair[0],top:y+pair[1],w,h};
      }
      for(const d of [offset,offset+12,offset+24,offset+36]){
        if(b)break;
        for(const [dx,dy] of [[d,-h/2],[-w-d,-h/2],[-w/2,d],[-w/2,-h-d],[d,-h-d],[-w-d,d],[d,d],[-w-d,-h-d]]){
          const a={left:clamp(x+dx,5,mapWidth-5-w),top:clamp(y+dy,6,703-h),w,h};
          if(!inside(a)||occupied.some(o=>overlap(a,o))||fixed.some(o=>overlap(a,o)))continue;
          b=a;break;
        }
        if(b||!town&&d>offset)break;
      }
      const chosen=g.waypoint&&range(g.waypoint,site)<1;
      if(!town)disk(c,x,y,3.2,station,ivory,1);
      else fill(c,x-4,y-4,8,8,town.owned?jade:red);
      pins.push({site,x,y,...(b||{left:x-2,top:y-2,w:4,h:4})});
      if(!b||exact.checked)continue;
      occupied.push(b);
      const {left,top}=b;
      const a=clamp(x,left,left+w),v=clamp(y,top,top+h);
      if(Math.hypot(a-x,v-y)>7)path(c,[[x,y],[a,v]],'#614224a6',1.1);
      if(town){
        fill(c,left-1,top-1,w+2,h+2,chosen?gold:'#f5e6c4');
        fill(c,left,top,w,h,town.owned?jade:'#822f22');
        if(detail){
          const mid=left+w/2;
          if(other)label(c,other,mid,top+h-13,15,'#ffe198');
          fill(c,left+6,top+26,w-12,1,'#f8d99c88');
          if(capitalCard){
            label(c,name,left+13,top+14,20,ivory,'left');
            label(c,'驻军 '+soldiers.length+' 人',left+w-12,top+14,17,'#fff6dd','right');
            for(const [i,k] of limbs.entries()){
              const cx=left+12+(i%2)*82,cy=top+41+Math.floor(i/2)*23;
              label(c,kindName[k],cx,cy,17,ivory,'left');
              label(c,String(soldiers.filter(u=>u.kind===k).length),cx+67,cy,18,'#fff','right');
            }
          }else{
            label(c,name,mid,top+14,20,ivory);
            label(c,kindName[town.training]+' '+soldiers.length+' 人',mid,top+40,17,'#fff6dd');
          }
        }else label(c,name,left+w/2,top+size*.5+3,size,ivory);
      }else label(c,name,left+w/2,top+h/2,size,ink,'center',false,chosen?gold:'#f5e3bd');
    }
    if(!exact.checked)for(const [name,x,z] of territories(year())){
      const size=scale>1.3?22:17,w=name.length*size,h=size+5;
      for(const dy of [0,21,-21,41,-41]){
        const b={left:X(x)-w/2,top:Z(z)+dy-h/2,w,h};
        if(!inside(b)||[...occupied,...areas,...fixed].some(o=>overlap(b,o)))continue;
        areas.push(b);label(c,name,X(x),Z(z)+dy,size,name.includes('海')?'#214752':'#72461e','center',true,'#edd6a577');break;
      }
    }
    for (const id of ['allChina','hereMap'])
      document.getElementById(id).setAttribute('aria-pressed', String(preset === id));
    text(document.getElementById('scaleReadout'),scale.toFixed(1)+'×');
  }
  // Spread close dots in screen space only. Game coordinates never change.
  function drawFormation(c){
    const cells=new Set(),key=(x,y)=>Math.round(x/4.4)+Math.round(y/4.4)*1024;
    const detailed=mapScale>2;
    for(const e of g.enemies)if(e.health&&e.kind==='boss'){
      const x=abscissa(e.pos.x),y=ordinate(e.pos.z);
      for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)if(i*i+j*j<=4)cells.add(key(x+i*4.4,y+j*4.4));
    }
    for(const team of [g.enemies,armies.allies])for(const u of team){
      if(!u.health||u.kind==='boss')continue;
      const x=abscissa(u.pos.x),y=ordinate(u.pos.z);
      if(x<-20||x>mapWidth+20||y<-20||y>730)continue;
      let a=x,b=y;
      for(let i=1;cells.has(key(a,b))&&i<160;i++){
        const angle=i*2.399963+u.i*1.7,r=Math.sqrt(i)*2.65;
        a=x+Math.cos(angle)*r;b=y+Math.sin(angle)*r;
      }
      cells.add(key(a,b));
      if(u.enemy)disk(c,a,b,detailed?3.2:2.02,'#c11e12');
      else if(detailed)token(c,a,b,u.kind,4.2,u.elite?gold:jade,parchment);
      else disk(c,a,b,2,u.elite?gold:'#006663');
    }
    for(const e of g.enemies)if(e.health&&e.kind==='boss'){
      const x=abscissa(e.pos.x),z=ordinate(e.pos.z);
      disk(c,x,z,detailed?10:6.8,red,gold,1.7);
      token(c,x,z,'boss',detailed?7:4.6,gold,null);
      if(detailed)label(c,e.name,x,z-20,16,red,'center',false,ivory);
    }
  }
  function atlas() {
    lastAtlas = g.time;
    const units = officers();
    syncRoster(units);
    const c = big,
      p = g.p,
      wp = picking ? null : g.waypoint,
      target = picking ? null : objective(),
      unit = g.realm?.hired.get(roster.value),
      goal = draft?.point ?? (unit && g.realm.officerGoal(unit));
    orderControls(unit, goal);
    resizeAtlas();
    c.lineJoin = c.lineCap = 'round';
    drawLandscape(c);
    movements(c, armies.allies, false, draft ? unit : null);
    if (wp) route(c, abscissa(p.x), ordinate(p.z), abscissa(wp.x), ordinate(wp.z), true);
    if (draft) route(c, abscissa(unit.pos.x), ordinate(unit.pos.z), abscissa(goal.x), ordinate(goal.z), true);
    drawFormation(c);fieldDispatches();
    if (!g.ride && mapScale>1) {
      const horse = g.horse.root.position;
      disk(c, abscissa(horse.x), ordinate(horse.z), 7, gold, ink, 2);
    }
    if (mapScale>1 && target && (!wp || range(wp, target) > 1)) {
      const x = abscissa(target.x),
        z = ordinate(target.z);
      c.save();
      c.setLineDash([11, 6]);
      disk(c, x, z, 24, null, ink, 7);
      disk(c, x, z, 24, null, ivory, 4);
      c.restore();
    }
    if (wp) {
      const x = abscissa(wp.x),
        z = ordinate(wp.z);
      disk(c, x, z, 23, null, ink, 7);
      disk(c, x, z, 23, null, gold, 4);
    }
    const lead = g.realm?.imperialLead;
    officerPins.hidden = campaignList.hidden = picking;
    if (!picking) officerNames(c, wp, lead, goal, units);
    if(!picking && !g.dead)disk(c,abscissa(p.x),ordinate(p.z),mapScale>1?20:13,jade,'#ffda76',2);
    player(c, g, abscissa(p.x), ordinate(p.z), mapScale>1?16:9);
    if (lead?.health) standard(c, abscissa(lead.pos.x), ordinate(lead.pos.z), 31);
    if (picking) generalSeal(c, abscissa(unit.pos.x), ordinate(unit.pos.z), 14, true);
    else heading(c, wp, target);
    if (goal) orderFlag(c, goal, !!draft);
    c.restore();
  }
  function constrainView(scale,x,z){
    mapScale=clamp(scale,baseScale,baseScale*12);
    const dx=Math.max(0,bounds.x-(mapWidth-60)/2/mapScale),dz=Math.max(0,(bounds.south-bounds.north)/2-329/mapScale);
    centerX=clamp(x,-dx,dx);centerZ=clamp(z,10-dz,10+dz);
  }
  function setView(scale,x,z,view = ''){
    preset = view;
    constrainView(scale,x,z);
    atlas();
  }
  document.getElementById('allChina').onclick=()=>setView(overviewScale,0,overviewZ,'allChina');
  document.getElementById('hereMap').onclick=()=>setView(baseScale*3,g.p.x,g.p.z,'hereMap');
  for(const k of [-1,1])document.getElementById(k===1?'mapMore':'mapLess').onclick=()=>setView(mapScale*1.7**k,centerX,centerZ);
  let drag=null,moved=false;
  board.addEventListener('wheel',e=>{
    e.preventDefault();e.stopPropagation();
    const r=board.getBoundingClientRect(),k=mapWidth/r.width;
    const scale=clamp(mapScale*Math.exp(-e.deltaY*.0024),baseScale,baseScale*12);
    setView(scale,centerX+((e.clientX-r.left)*k-mapWidth/2)*(1/mapScale-1/scale),centerZ+((e.clientY-r.top)*780/r.height-355)*(1/mapScale-1/scale));
  },{passive:false});
  board.onpointerdown=e=>{
    moved=false;drag={x:e.clientX,y:e.clientY,cx:centerX,cz:centerZ};board.setPointerCapture(e.pointerId);
  };
  board.onpointermove=e=>{
    if(!drag||mapScale===baseScale)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!moved&&Math.hypot(dx,dy)<4)return;
    moved=true;const k=mapWidth/board.getBoundingClientRect().width/mapScale;
    const z = drag.cz-dy*k;
    setView(mapScale,drag.cx-dx*k,mapScale === overviewScale ? Math.min(overviewZ,z) : z);
  };
  board.onlostpointercapture=()=>drag=null;
  board.style.cursor = 'crosshair';
  board.addEventListener('click', (e) => {
    if(moved)return;
    const r = board.getBoundingClientRect();
    const u = ((e.clientX - r.left) * mapWidth) / r.width,
      v = ((e.clientY - r.top) * 780) / r.height;
    if (v >= 708) return;
    const pick =
      !exact.checked &&
      (pins.find((m) => Math.hypot(m.x - u, m.y - v) < 7) ||
        pins.find((m) => u >= m.left && u <= m.left + m.w && v >= m.top && v <= m.top + m.h));
    if (!pick && Math.abs(centerX+(u-mapWidth/2)/mapScale)>bounds.x) return;
    const goal =
      pick?.site || {
        x: clamp(centerX+(u - mapWidth/2) / mapScale, -bounds.x + 1, bounds.x - 1),
        z: clamp(centerZ + (v - 355) / mapScale, bounds.north + 1, bounds.south - 1),
        name: '路标',
      };
    if (picking) {
      const city = g.realm.towns[goal.id];
      draft = {
        point: goal,
        order: city ? { town: city.id } : { x: goal.x, z: goal.z },
        owned: city?.owned,
      };
      feedback = '';
      return atlas();
    }
    // Retain the larger tap tolerance only for anonymous field waypoints.
    if (g.waypoint && !g.waypoint.officer && range(goal, g.waypoint) < (pick ? 1 : 8)) g.waypoint = null;
    else g.waypoint = { x: goal.x, z: goal.z, name: nameOf(goal), site: goal };
    atlas();
  });

  const sample = new Float64Array(8192).fill(NaN);
  let previous = 0,
    waypoint = null;
  const close = (p, r = 42) => Math.abs(p.x - g.p.x) <= r && Math.abs(p.z - g.p.z) <= r;
  function changed() {
    let i = 0,
      dirty = g.waypoint !== waypoint;
    waypoint = g.waypoint;
    const check = (v) => {
      if (v !== sample[i]) {
        sample[i] = v;
        dirty = true;
      }
      i++;
    };
    check(g.p.x);
    check(g.p.z);
    check(g.facing);
    check(g.angle);
    check(g.ride ? 1 : 0);
    const target = objective();
    check(target?.x ?? Infinity);
    check(target?.z ?? Infinity);
    check(year());
    if (g.realm) {
      for (const t of g.realm.list) check(t.owned ? 1 : 0);
      const lead = g.realm.imperialLead;
      check(lead?.health ? Math.round(lead.pos.x * 5) : Infinity);
      check(lead?.health ? Math.round(lead.pos.z * 5) : Infinity);
      // A moving officer beyond the radar still changes its edge marker.
      for (const u of g.realm.hired.values())
        if (u.health > 0) {
          check(u.i);
          check(Math.round(u.pos.x * 5));
          check(Math.round(u.pos.z * 5));
        }
      check(-1);
    }
    if (!g.ride) {
      check(g.horse.root.position.x);
      check(g.horse.root.position.z);
    }
    for (const group of [armies.allies, g.enemies, town.people]) {
      for (const a of group)
        if (a.health !== 0 && close(a.pos)) {
          check(Math.round(a.pos.x * 5));
          check(Math.round(a.pos.z * 5));
          check(a.following ? 1 : 0);
          check(a === armies.selected ? 1 : 0);
          check(limbs.indexOf(a.kind));
        }
      check(-1);
    }
    dirty = dirty || previous !== i;
    previous = i;
    return dirty;
  }
  function radarOfficers(c, p, wp, target, X, Z, lead, placed) {
    const live = officers();
    if (!live.length) return;
    // When distant generals share a bearing the tracked one gets the marker.
    if (wp?.officer)
      live.sort((a, b) => Number(b.commander === wp.officer) - Number(a.commander === wp.officer));
    const avoid = [reserve(200, 200, 26), reserve(200, 17, 21)];
    if ((wp || target) && !(wp?.officer && range(p, wp) < 33))
      avoid.push({ left: 86, top: 295, w: 228, h: 44 });
    for (const n of g.realm.npcs) if (n.active && close(n)) avoid.push(reserve(X(n.x), Z(n.z), 18));
    if (lead?.health) avoid.push(reserve(X(lead.pos.x) + 18, Z(lead.pos.z) - 25, 26));
    for (const u of live) avoid.push(reserve(X(u.pos.x), Z(u.pos.z), 13));
    for (const u of live) {
      const selected = wp?.officer === u.commander;
      if (range(u.pos, p) >= 33) {
        const a = Math.atan2(u.pos.x - p.x, p.z - u.pos.z);
        if (placed.some((b) => Math.cos(a - b) > 0.98)) continue;
        placed.push(a);
        const r = Math.cos(a) > 0.975 ? 143 : 167;
        generalSeal(c, 200 + r * Math.sin(a), 200 - r * Math.cos(a), 14, selected);
        continue;
      }
      const x = X(u.pos.x),
        y = Z(u.pos.z);
      const b = officerBox(x, y, 16 + 26 * u.commander.length, 36, avoid, true);
      leader(c, x, y, b);
      generalSeal(c, x, y, 12, selected);
      fill(c, b.left, b.top, b.w, b.h, selected ? '#ffdb78' : '#104f47');
      c.strokeStyle = selected ? ink : '#ffe3a2';
      c.lineWidth = 2;
      c.strokeRect(b.left, b.top, b.w, b.h);
      label(c, u.commander, b.left + b.w / 2, b.top + b.h / 2 + 1, 25, selected ? ink : '#fff0bd');
    }
  }
  function update() {
    if (!changed()) return;
    const p = g.p,
      target = objective(),
      wp = g.waypoint,
      c = small,
      k = 5.1;
    const X = (x) => 200 + (x - p.x) * k,
      Z = (z) => 200 + (z - p.z) * k;
    c.lineCap = c.lineJoin = 'round';
    fill(c, 0, 0, 400, 400, '#91633b');
    c.drawImage(
      background,
      X(-paperEdge),
      Z(bounds.north),
      2 * paperEdge * k,
      (bounds.south - bounds.north) * k,
    );
    walls(c,X,Z,true);
    for (const a of landmarks) if (close(a)) outpost(c, X(a.x), Z(a.z), 1.15);
    for (const site of camps)
      if (held(site) && close(site, 60)) disk(c, X(site.x), Z(site.z), 19 * k, '#32785a44', jade, 3);
    if (target && range(p, target) < 33 && (!wp || range(target, wp) > 1)) {
      c.setLineDash([10, 6]);
      disk(c, X(target.x), Z(target.z), 22, null, ink, 6);
      disk(c, X(target.x), Z(target.z), 22, null, ivory, 3);
      c.setLineDash([]);
    }
    if (wp) {
      route(c, 200, 200, X(wp.x), Z(wp.z), false);
      if (range(p, wp) < 35) disk(c, X(wp.x), Z(wp.z), 20, null, gold, 4);
    }
    for (const a of town.people)
      if (close(a.pos)) disk(c, X(a.pos.x), Z(a.pos.z), 3.6, a.guard ? jade : '#755238');
    for (const a of armies.bows.positions) if (close(a)) disk(c, X(a.x), Z(a.z), 3.5, '#65c9ae', ink);
    for (const a of armies.allies)
      if (a.health > 0 && close(a.pos)) {
        if (a === armies.selected) disk(c, X(a.pos.x), Z(a.pos.z), 10, null, gold, 2);
        token(
          c,
          X(a.pos.x),
          Z(a.pos.z),
          a.kind,
          5.5,
          a.elite ? gold : a.following ? '#28ae8b' : jade,
          a.elite ? ink : a.following ? gold : parchment,
          1.4,
        );
      }
    for (const e of g.enemies)
      if (e.health > 0 && close(e.pos)) {
        const x = X(e.pos.x),
          z = Z(e.pos.z);
        if (e.kind === 'boss') {
          disk(c,x,z,12,red,gold,2);
          token(c, x, z, 'boss', 8.7, gold, null);
        } else disk(c,x,z,5.6,red);
      }
    if (!g.ride) {
      const h = g.horse.root.position;
      if (close(h)) disk(c, X(h.x), Z(h.z), 9, gold, ink, 2.6);
    }
    for (const n of g.realm?.npcs || [])
      if (n.active && close(n) && serviceSigns[n.kind])
        service(c, X(n.x), Z(n.z), n.kind, 33, wp && !wp.officer && range(wp, n) < 1);
    const lead = g.realm?.imperialLead;
    const placed = [];
    radarOfficers(c, p, wp, target, X, Z, lead, placed);
    const dais = g.emperorAtCourt?.();
    if (dais && close(dais)) {
      disk(c, X(dais.x), Z(dais.z), 16, gold, ink, 2.5);
      label(c, '御', X(dais.x), Z(dais.z) + 1, 23, ink, 'center', true);
    }
    if (lead?.health && close(lead.pos)) standard(c, X(lead.pos.x), Z(lead.pos.z), 33);
    player(c, g, 200, 200, 19);
    function marker(site, color) {
      if (range(site, p) < 33) return;
      const a = Math.atan2(site.x - p.x, p.z - site.z);
      for (const b of placed) if (Math.cos(a - b) > 0.98) return;
      placed.push(a);
      edgeArrow(c, a, color);
    }
    if (wp) marker(wp, gold);
    if (target) marker(target, ivory);
    if (lead?.health) marker(lead.pos, gold);
    marker(capital, jade);
    for (const site of camps) if(held(site))marker(site,jade);
    for (const site of landmarks) if (range(p, site) < 90) marker(site, station);
    disk(c, 200, 17, 16, ink);
    label(c, '北', 200, 18, 24, '#ffe5ab', 'center', true);
    if ((wp || target) && !(wp?.officer && range(p, wp) < 33)) {
      const dest = wp || target;
      const txt = nameOf(dest) + '  ' + Math.round(range(p, dest)) + ' 米';
      const w = 124 + nameOf(dest).length * 24;
      fill(c, 200 - w / 2, 300, w, 34, '#3f2516e8');
      label(c, txt, 200, 317, 23, wp ? '#ffda80' : ivory);
    }
  }
  return { update, atlas: openAtlas, live };
}
