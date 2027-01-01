// Followers draw wages but release their places in the garrison.
// Reinforcements reserve space at the destination until they arrive or turn back.
export const kinds = ['spear', 'bow', 'shield', 'horse'];
export const periods = { spear: 60, bow: 90, shield: 120, horse: 240 };
export const grainPrice = 48;
export const rationPeriod = 120;
export const cycleSeconds = 5 * 60;
export const capitalLimit = 60;
export const townLimit = 20;
export const headquartersLimit = 50;
const targets = {
  [capitalLimit]: { spear: 18, bow: 15, shield: 15, horse: 12 },
  [townLimit]: Object.fromEntries(kinds.map(k => [k, townLimit])),
  [headquartersLimit]: Object.fromEntries(kinds.map(k => [k, headquartersLimit])),
};
// Only Chang'an has a mixed yard. Specialities belong to the site, not its owner.
const specialties=['spear','shield','horse','bow','horse','shield','horse','horse','bow','shield','bow','spear','horse','horse','bow',
  'bow','shield','horse','horse','spear','bow'];
export const specialty=id=>specialties[id]||'spear';
export const regular = u => (!u.campaign || u.enemy) && !u.elite && !u.borrowed &&
  !u.watch && !u.patrol && !u.courtGeneral;
export function rosterFor(t, army, enemies) {
  const limit = t.id === 'capital' ? capitalLimit : !t.owned && t.id === 6 ? headquartersLimit : townLimit;
  const qty = { spear: 0, bow: 0, shield: 0, horse: 0 };
  let count = 0,
    waiting = 0,
    absentBoss = false;
  for (const u of t.owned ? army.allies : enemies) {
    if (!regular(u) || u.following || (u.reserve && u.march?.to !== t.id)) continue;
    const local = (u.enemy ? u.camp : (u.base ?? 'capital')) === t.id;
    if (!u.health) {
      if (local && u.enemy && u.kind==='boss') absentBoss=true;
      continue;
    }
    if (local) count++;
    else if (!u.campaign && u.march?.to === t.id) waiting++;
    else continue;
    if (u.kind !== 'boss') qty[u.kind]++;
  }
  const room = Math.max(0, limit - count - waiting);
  return { limit, mixed:t.id==='capital', count, waiting, qty, quota: targets[limit], room, absentBoss };
}
export function nextKind(s, kind, advance = false) {
  if (!s.room) return null;
  if(!s.mixed)return kind;
  const i = kinds.indexOf(kind) + Number(advance);
  for (let n = 0; n < kinds.length; n++) {
    const k = kinds[(i + n) % kinds.length];
    if (s.qty[k] < s.quota[k]) return k;
  }
  return null;
}
export const callRates = { infantry: 30, cavalry: 60, officer: 90 };
const rateFor = (u, rates) => u.officer ? rates.officer : u.kind === 'horse' ? rates.cavalry : rates.infantry;
export const followFee = u => !regular(u) || u.firstCallPaid ? 0 : rateFor(u, callRates);
export const wageRates = { infantry: 20, cavalry: 40, officer: 24 };
export function payroll(army) {
  let amount = 0,
    men = 0;
  for (const u of army.allies)
    if (u.health && regular(u) && (u.following || u.returningPay)) {
      amount += rateFor(u, wageRates);
      men++;
    }
  return { amount, men };
}
