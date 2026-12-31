const assert=require('node:assert/strict');
const {Scene}=require('three');
(async()=>{
  const {createBattle}=await import('./battle.js');
  const {createSaveData}=await import('./save.js');
  function world(){
    const g=createBattle(new Scene(),{things:[],obstacles:[]},{play(){}},()=>{},()=>{});
    g.history.setRate(0);
    const r=g.realm, a=g.army, towns=r.towns;
    return {g,r,a,towns,codec:createSaveData(g)};
  }
  {
    const {r,a,towns:t}=world();
    assert.deepEqual(r.available(t[15]),[]);
    assert.match(r.dispatch(15,20,1),/汉军/);
    assert.match(r.issue(t[15]),/汉军/);
    assert.match(r.dispatch(20,9,1),/同兵种/);
    assert(!a.allies.some(u=>u.march));
    for(const src of r.list)for(const dst of r.list){
      assert.equal(r.canReinforce(src,dst),!!(src!==dst&&src.owned&&dst.owned&&
        (src.id==='capital'||dst.id==='capital'||src.training===dst.training)));
    }
    const base=t[20], roster=r.soldiers(base);
    const extra=r.otherTroops(base,roster);
    const card=()=>r.otherTroops(base,r.soldiers(base),{hideHanWatch:true});
    assert.match(extra.details,/汉巡哨 4 人/);
    assert.equal(card().details,'');
    const visitor=a.allies[0];
    a.toggle(visitor);
    visitor.pos.copy(roster[0].pos);
    const present=r.otherTroops(base,r.soldiers(base));
    assert.equal(present.han,extra.han+1);
    assert.equal(card().details,'随军 1 人');
    assert.match(present.details,/随军 1 人/);
    assert.equal(r.soldiers(base).length,roster.length);
    a.toggle(visitor);
    const shields=r.available(t.capital,t[9]);
    assert(shields.length&&shields.every(u=>u.kind==='shield'));
    assert(r.dispatch('capital',9,shields.length+1));
    assert.equal(r.dispatch(20,10,2),'');
    assert.equal(r.strength(t[10]).room,18);
    assert(a.allies.filter(u=>u.march).every(u=>u.base===20&&u.kind==='bow'&&!u.watch&&!u.officer));
  }
  {
    const {r,towns:t}=world();
    const capitalBows=r.available(t.capital,t[10]).length;
    assert.equal(r.dispatch('capital',10,capitalBows),'');
    const bow=r.available(t[20])[0];
    const hp=bow.health-=7;
    assert.equal(r.dispatch(20,'capital',1),'');
    assert.equal(bow.march.to,'capital');
    assert.equal(r.available(t.capital,t[10]).length,0);
    r.arrive(bow);
    bow.pos.copy(bow.home);
    assert.deepEqual(r.available(t.capital,t[10]).map(u=>u.i),[bow.i]);
    assert.equal(r.dispatch('capital',10,1),'');
    assert.equal(bow.march.to,10);
    r.arrive(bow);
    assert.deepEqual([bow.base,bow.kind,bow.health],[10,'bow',hp]);
  }
  {
    const {r,a,codec}=world();
    assert.equal(r.dispatch(20,10,2),'');
    const data=JSON.parse(codec.encode());
    const moving=data.army.allies.filter(u=>u.march?.to===10);
    assert.equal(moving.length,2);
    moving[0].march.to=9;
    codec.apply(data);
    assert.equal(a.allies.filter(u=>u.march?.to===9).length,0);
    assert.equal(a.allies.filter(u=>u.march?.to===10).length,1);
    assert.equal(a.allies.filter(u=>u.base===20&&u.kind==='bow'&&!u.watch).length,6);
  }
  {
    const {g,r,a,towns:t}=world();
    const bow=r.available(t[20])[0];
    assert.equal(r.dispatch(20,0,1),'');
    assert.equal(bow.march.mission,'攻城');
    for(const u of g.enemies)if(u.camp===0)a.damage(u,10000,u.yaw,0,false,'player');
    g.p.set(t[0].site.x,0,t[0].site.z);
    for(let i=0;i<330;i++)g.move(1/60,{});
    assert(t[0].owned&&!bow.march);
    assert.equal(bow.base,20);
    assert.equal(bow.kind,'bow');
    assert.match(r.dispatch(20,0,1),/同兵种/);
  }
  console.log('OK dispatch permissions, same specialty, capital relay, legacy orders and capture');
})().catch(e=>{console.error(e);process.exitCode=1;});
