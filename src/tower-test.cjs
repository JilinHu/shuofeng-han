const assert = require('node:assert/strict');
const { Scene } = require('three');
(async()=>{
  const {createBattle}=await import('./battle.js');
  const {createSaveData}=await import('./save.js');
  function world(obstacles=[]) {
    const g=createBattle(new Scene(),{things:[],obstacles},{play(){}},()=>{},()=>{});
    g.history.setRate(0);
    const {realm:r,army:a}=g;
    const tick=(n)=>{for(let i=0;i<n;i++){g.time+=.05;a.towers.step();}};
    const shot=id=>a.arrows.find(q=>q.tower===id);
    const impact=q=>{g.time=q.at+q.duration+.01;a.step(.01);};
    return {g,r,a,tick,shot,impact,codec:createSaveData(g)};
  }
  {
    const {g,r,a,codec}=world();
    const t=r.towns[20];
    assert.equal(t.site.name,'汉中');
    assert(t.owned && t.training==='bow' && r.strength(t).room===14);
    const legacy=JSON.parse(codec.encode());
    legacy.realm.towns.length=21;
    legacy.army.allies=legacy.army.allies.filter(u=>u.base!==20);
    legacy.realm.hired=legacy.army.allies.flatMap((u,i)=>u.officer?[i]:[]);
    legacy.waypoint={name:'汉中',site:'city12',x:-83,z:150,duty:false};
    codec.apply(legacy);
    assert.equal(g.waypoint.site.id,20);
    for(let i=0;i<2;i++) {
      assert.equal(r.soldiers(t).length,6);
      assert.equal(a.allies.filter(u=>u.watch&&u.base===20).length,4);
      assert(r.soldiers(t).every(u=>u.kind==='bow' && !u.following));
      codec.apply(JSON.parse(codec.encode()));
    }
    assert.equal(r.dispatch(20,'capital',6),'');
    codec.apply(JSON.parse(codec.encode()));
    assert.equal(r.soldiers(t).length,0);
    assert.equal(a.allies.filter(u=>u.march?.from===20).length,6);
    assert.equal(a.allies.filter(u=>u.watch&&u.base===20&&!u.march).length,4);
    r.advanceSchool(t,91);
    assert.equal(r.soldiers(t).length,1);
    console.log('OK 6.3 migration, old waypoint, no duplicate garrison, dispatch and training');
  }
  {
    const {g,r,a,tick,shot,impact,codec}=world();
    tick(30);
    assert.equal(a.towers.posts.filter(p=>p.owned!=null).length,r.list.length);
    assert.equal(a.arrows.length,0);
    const p=a.towers.posts.find(t=>t.id===20);
    const u=g.enemies.find(e=>e.kind==='bow'&&!e.watch);
    u.pos.set(p.x,0,p.z+18);
    tick(25);
    assert(!shot(20));
    u.pos.z=p.z+8;
    tick(27);
    const q=shot(20);
    assert(q && q.target===u && q.start.y>9 && q.end.y<2);
    assert(codec.valid(JSON.parse(codec.encode())));
    assert.equal(a.arrows.filter(q=>q.tower===20).length,1);
    const hp=u.health;
    impact(q);
    assert(u.health<hp);
    assert(!shot(20));
    console.log('OK active cities, perimeter, in-flight save, friendly fire exclusion and damage');
  }
  {
    const {g,r,tick,shot,impact}=world();
    const t=r.towns[15];
    g.p.set(t.site.x,0,t.site.z+4);
    tick(30);
    const q=shot(15);
    assert(q && q.target===g && !q.side);
    impact(q);
    assert(g.health<125);
    const hp=g.health;
    tick(65);
    const next=shot(15);
    assert(next);
    t.owned=true;
    impact(next);
    assert.equal(g.health,hp);
    tick(30);
    assert(shot(15)?.target.enemy);
    console.log('OK hostile tower hits player, conquest cancels old fire and switches allegiance');
  }
  {
    const wall={x:-103,z:174,w:1,d:1,h:13};
    const {g,tick,shot,impact}=world([wall]);
    const enemy=g.enemies[0];
    enemy.pos.set(-103,0,179);
    tick(34);
    assert(!shot(20));
    wall.h=2;
    tick(26);
    const q=shot(20);
    assert(q);
    const hp=enemy.health;
    enemy.pos.x+=6;
    impact(q);
    assert.equal(enemy.health,hp);
    console.log('OK cover, firing over low walls, dodging a real arrow');
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
