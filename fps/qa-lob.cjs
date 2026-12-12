const assert=require('node:assert/strict');
(async()=>{
 const {Battle}=await import('./battle.js');
 const {stages}=await import('./campaign.js');
 function fire(kind='mortar',diff=2,cycle=0){
  const s=new Battle(kind==='mortar'?22:18,stages[2],diff);
  const e=s.foes.find(f=>f.kind===kind);
  Object.assign(e,{x:0,z:-6,cycle});
  s.foes=[e];s.boxes=[];s.ready=0;
  Object.assign(s.player,{x:0,z:6,iframes:0});
  s.prepare(e,12);
  return s;
 }
 const shells=s=>s.rounds.filter(b=>b.form==='shell');
 const advance=(s,sec)=>{while(sec>1e-9){const dt=Math.min(1/90,sec);s.step(dt,{});sec-=dt}};
 for(const diff of [0,1,2,3]){
  for(const [kind,cycle,count] of [['mortar',0,1],['mortar',1,2],['mortarTurret',0,3]]){
   const s=fire(kind,diff,cycle),volley=shells(s);
   assert.equal(volley.length,count);
   assert.equal(s.zones.length,count);
   if(count===3)assert(s.zones.every(z=>z.z===6),'aligned outer markers');
   s.player.x=9;
   advance(s,volley[0].duration*.5);
   assert(volley.every(b=>b.y>b.origin.y+.5&&b.zone.shell),'visible curved flight');
   for(const b of volley){
    const time=b.life;
    advance(s,time+.0037);
    assert(!shells(s).includes(b)&&b.zone.active,'impact and warning coincide');
    assert(Math.hypot(b.x-b.zone.x,b.z-b.zone.z)<1e-6&&Math.abs(b.y-.16)<1e-6,'exact locked spot');
   }
  }
 }
 {
  const s=fire('mortarTurret');
  s.boxes.push({x:0,z:0,w:8,d:1,h:9});
  advance(s,1.31);
  assert(!shells(s).length&&!s.zones.length,'cover consumes shells and markers');
  advance(s,.95);assert.equal(s.player.hp,5);
 }
 {
  const s=fire(),b=shells(s)[0];
  advance(s,b.duration/2);
  Object.assign(s.player,{z:b.z,y:b.y-1,ground:false,vy:0});
  s.step(1/90,{});
  assert.equal(s.player.hp,4,'midair contact');
  assert(!shells(s).length&&!s.zones.length,'no delayed second hit');
 }
 {
  const s=fire(),b=shells(s)[0];
  advance(s,b.duration-.17);
  s.action('slice');
  assert(!shells(s).length&&!s.zones.length,'slash removes a falling shell');
 }
 {
  const s=fire('mortarTurret');
  advance(s,.95);s.action('pulse');
  assert(!shells(s).length&&!s.zones.length,'pulse clears three linked markers');
 }
 console.log('Mortars: locked arcs, cover, midair hits and slash/pulse cancellation passed');
})().catch(err=>{console.error(err);process.exitCode=1});
