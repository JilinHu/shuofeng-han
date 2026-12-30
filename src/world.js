import { seats,cities } from './geography.js';
export const camps = [
  {
    id: 0,
    name: '上郡',
    x: 0,
    z: -80,
    boss: '赫连朔',
    focus: '长矛前哨',
    troops: ['shield', 'spear', 'spear', 'bow', 'bow', 'horse', 'spear', 'boss'],
  },
  {
    id: 1,
    name: '祁连山',
    x: -145,
    z: -115,
    boss: '石勒风',
    focus: '铁盾重阵',
    troops: ['shield', 'shield', 'shield', 'shield', 'spear', 'spear', 'horse', 'bow', 'bow', 'boss'],
  },
  {
    id: 2,
    name: '马邑',
    x: 110,
    z: -150,
    boss: '逐日',
    focus: '游骑突袭',
    troops: ['horse', 'horse', 'horse', 'horse', 'shield', 'bow', 'bow', 'spear', 'spear', 'boss'],
  },
  {
    id: 3,
    name: '朔方',
    x: -40,
    z: -205,
    boss: '乌桓烈',
    focus: '精锐中军',
    troops: [
      'shield',
      'shield',
      'horse',
      'horse',
      'spear',
      'spear',
      'bow',
      'bow',
      'bow',
      'bow',
      'horse',
      'boss',
    ],
  },
  {
    id: 4,
    name: '漠北',
    x: 157,
    z: -387,
    boss: '泽兰',
    focus: '泽畔弓骑',
    troops: ['bow', 'bow', 'spear', 'shield', 'horse', 'horse', 'horse', 'bow', 'spear', 'boss'],
  },
  {
    id: 5,
    name: '敦煌',
    x: -250,
    z: -218,
    boss: '拓跋焰',
    focus: '山地宿卫',
    troops: [
      'shield',
      'shield',
      'shield',
      'horse',
      'horse',
      'bow',
      'bow',
      'spear',
      'spear',
      'horse',
      'bow',
      'boss',
    ],
  },
  ...seats,
];
export const kindName = { shield: '盾兵', spear: '矛兵', bow: '弓手', horse: '骑兵', boss: '武将' };

export const capital = { id: 'capital', name: '长安', x: 0, z: 5 };
export const landmarks = [
  { id: 'longxi', name: '陇西', x: -79, z: -48 },
  { id: 'jiuquan', name: '酒泉', x: -202, z: -163 },
  { id: 'yumen', name: '玉门关', x: -288, z: -255 },
  { id: 'youbeiping', name: '右北平', x: 237, z: -210 },
  ...cities,
];
export function siteName(site, bc = 141) {
  if (site.id === 3 && bc > 127) return '河南地';
  if (site.id === 'jiuquan' && bc > 121) return '河西';
  if (site.id === 'yumen' && bc > 107) return '敦煌西境';
  return site.name;
}
