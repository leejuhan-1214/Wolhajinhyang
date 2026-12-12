const assert=require('node:assert/strict');
(async()=>{
 const {Battle}=await import('./battle.js');
 const {stages}=await import('./campaign.js');
 function room(index,diff=2){
  const s=new Battle(index,stages[Math.floor(index/8)],diff);
  s.ready=0;
  return s;
 }
 function run(s,n,input={}){
  for(let k=0;k<n;k++)s.step(1/60,input);
 }
 const half=(s,e)=>s.hit(e,Math.ceil(e.max/2));
 for(const diff of [0,1,2,3]){
  {
   const s=room(19,diff),p=s.player,e=s.leader;
   p.z=2;p.iframes=0;
   s.action('fire');
   assert.equal(e.hp,e.max,'first shot caught by oracle');
   run(s,5);assert(p.z>1.9,'counter must be delayed');
   run(s,4);assert(p.z< -3.5&&e.z>1.5,'swapped');
   assert.equal(s.rounds.filter(b=>b.form==='return').length,6);
   run(s,30);assert.equal(p.hp,4,'returned attack lands once');
   s.action('fire');assert(e.hp<e.max,'swap cooldown allows retribution');
   half(s,e);assert(e.reversed&&!e.inverted);
   s.hit(e,e.hp-Math.floor(e.max/4));assert(e.inverted);
   p.yaw=0;run(s,8,{right:1});assert(p.x<0);
   s.hit(e,e.hp);assert(!s.leader,'inversion ends on defeat');
  }
  {
   const s=room(23,diff),e=s.leader;
   run(s,30);assert(e.y>.4);
   s.prepare(e,12);assert.equal(s.fx.filter(f=>f.form==='sigil').length,3);
   s.release(e);assert.equal(s.rounds.filter(b=>b.form==='fireball').length,3);
   const before=e.x;
   s.prepare(e,12);s.release(e);assert.notEqual(e.x,before,'portal transfer');
   half(s,e);run(s,80);
   assert(e.snow.length&&s.zones.some(z=>z.ice),'ice lands and leaves snow');
   run(s,12,{right:1});assert(s.player.vx>0&&s.player.vx<5,'snow slows ground movement');
   s.hit(e,e.hp);assert(!s.zones.length&&!s.leader);
  }
  {
   const s=room(27,diff),e=s.leader;
   s.player.z=0;
   s.prepare(e,4);s.release(e);
   assert(s.rounds.some(b=>b.form==='wave')&&!s.rounds.some(b=>b.form==='shield'));
   half(s,e);s.prepare(e,4);s.release(e);
   assert.equal(e.barrage.left,7);
   assert.equal(s.rounds.filter(b=>b.form==='shield').length,3);
   let hits=0,prev=7;
   for(let n=0;n<70;n++){
    run(s,1);
    const count=e.barrage?.left||0;
    if(count!==prev)hits++;
    prev=count;
   }
   assert.equal(hits,7,'seven discrete lunges');
   assert(!e.barrage);
  }
  {
   const s=room(31,diff),e=s.leader;
   s.player.iframes=100;
   run(s,46);assert(e.barrier>0);
   s.hit(e,2);assert.equal(e.hp,e.max);
   run(s,110);assert.equal(s.foes.filter(f=>f.summoned).length,1);
   half(s,e);assert(e.icefield);
   run(s,1200);
   const allies=s.foes.filter(f=>f.summoned&&f.hp>0);
   assert.equal(allies.length,3);
   assert.equal(new Set(allies.map(a=>a.kind)).size,3);
   e.barrier=0;s.hit(e,e.hp);
   assert(s.foes.every(a=>!a.hp)&&!s.leader);
   const next=room(31,diff);assert(!next.leader.icefield&&next.foes.length===1);
  }
 }
 console.log('Act III–IV: exchange, inversion, spells, snow, thrusts, shield, summons and cleanup passed in four modes');
})().catch(err=>{console.error(err);process.exitCode=1});
