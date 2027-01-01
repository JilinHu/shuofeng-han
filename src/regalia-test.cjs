const assert = require('node:assert/strict');
const { Scene } = require('three');

(async () => {
  const { createBattle } = await import('./battle.js');
  const { createSaveData } = await import('./save.js');
  const g = createBattle(new Scene(), { obstacles: [], things: [] }, { play() {} }, () => {}, () => {});
  const codec = createSaveData(g), initial = codec.snapshot(), hp = g.health;
  const coat = () => g.horse.root.getObjectByName('barrel').children.find(m => m.isMesh).geometry.attributes.color.getX(0);
  const brown = coat();
  const check = tier => {
    assert.equal(g.court.tier, tier);
    assert.equal(g.health, hp);
    for (const root of [g.hero.root, g.horse.root]) {
      const active = [];
      root.traverse(m => {
        if (/^[12]\//.test(m.name) && m.visible) active.push(+m.name[0]);
      });
      assert.equal(active.length, tier ? (root === g.hero.root ? 9 : 2) : 0);
      assert(active.every(i => i === tier));
    }
  };
  for (const [kills, tier] of [[99,0],[100,1],[499,1],[500,2],[1200,2]]) {
    g.kills = kills;
    g.court.refresh();
    check(tier);
    if (tier === 1) assert(coat() > brown);
    if (tier === 2) assert(coat() < brown);
  }
  const top = codec.snapshot();
  codec.apply(initial);
  check(0);
  assert.equal(coat(), brown);
  codec.apply(top);
  check(2);
  console.log('OK three outfits, hero, weapons, horse and save restore');
})();
