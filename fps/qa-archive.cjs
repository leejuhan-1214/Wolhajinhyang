const assert=require('node:assert/strict');
(async()=>{
 globalThis.window=globalThis;
 await import('../story-data.js');
 const {Battle}=await import('./battle.js');
 const {stages}=await import('./campaign.js');
 function setup(i,dist=8,diff=2){
  const b=new Battle(i,stages[4],diff),e=b.foes[0],p=b.player;
  b.ready=0;b.boxes=[];e.x=0;e.z=p.z-dist;e.cool=20;p.iframes=40;
  return {b,e,p,run:(n,dt=1/60)=>{for(let i=0;i<n;i++)b.step(dt,{})}};
 }
 for(let d=0;d<4;d++){
  const {b,e,run}=setup(35,8,d);
  b.prepare(e,8);b.release(e);
  assert.equal(b.rounds.length,3);
  assert(b.rounds.every(o=>o.form==='flask'&&o.zone.gas));
  run(12,1/40);
  assert(b.rounds[0].y>2,'flasks travel on a ballistic arc');
  run(44,1/40);assert.equal(b.zones.filter(z=>z.active).length,3);
  b.action('slice');assert(!b.zones.some(z=>z.active&&z.x===0&&z.z===b.player.z),'cut gas');
  b.hit(e,e.max*.5);
  assert(e.phase&&e.injecting>0);run(48);
  assert.equal(e.hp,e.max*.75,'heal 25% of max HP');
  b.hit(e,e.max*.25);run(48);
  assert.equal(e.hp,e.max*.5,'only one injection per encounter');
 }
 {
  const {b,e,run}=setup(35);
  b.prepare(e,8);e.stun=2;run(115);
  assert(b.zones.every(z=>!z.active),'stun cannot detonate an unthrown flask');
  b.boxes.push({x:0,z:e.z+3,w:20,d:1,h:7});b.release(e);run(60);
  assert(!b.rounds.length&&!b.zones.length,'blocked flasks cannot create gas beyond cover');
 }
 {
  const {b,e,p,run}=setup(35);
  b.prepare(e,8);b.release(e);
  const marker=b.rounds[0].zone;
  run(35);b.action('slice');
  assert(!b.zones.includes(marker),'cut the flask and cancel its gas');
  b.hit(e,e.max*.55);assert(!b.rounds.length&&!b.zones.length);
  run(48);e.cycle=1;b.prepare(e,8);b.release(e);
  assert.equal(b.rounds.length,3);
  assert(b.rounds.every(o=>o.form==='debris'&&o.unparryable&&o.damage===1));
  run(44);b.action('slice');assert(b.rounds.some(o=>o.form==='debris'&&Math.abs(o.z-p.z)<2));
  run(40);e.cycle=2;b.prepare(e,8);b.release(e);run(14);
  assert(e.y>1);p.x+=4;run(20);assert.equal(e.y,0);assert.equal(b.rounds.length,12);
 }
 {
  const {b,e,p,run}=setup(39,2);
  e.cycle=3;b.prepare(e,2);run(16);p.charge=3;b.action('fire');
  assert(e.hp<e.max&&!b.rounds.length,'enhanced shot also bypasses an active mirror stance');
 }
 {
  const {b,e,p}=setup(39);
  b.action('fire');assert.equal(e.hp,e.max);assert.equal(b.rounds.length,5);
  e.parryCD=0;p.charge=3;p.fire=0;b.action('fire');
  assert(e.hp<e.max,'enhanced shot bypasses parry');assert.equal(b.rounds.length,5);
 }
 {
  const {b,e,run}=setup(39,2);
  e.cycle=3;b.prepare(e,2);run(16);b.action('slice');assert.equal(e.hp,e.max);
  assert.equal(e.sequence.kind,'cut');run(12);assert(!e.sequence);
 }
 for(const style of ['slice','dash','shot','pulse','jump']){
  const {b,e,run}=setup(39,5);
  b.habits[style]=30;e.cycle=2;b.prepare(e,5);assert.equal(e.action.copy,style);
  b.release(e);b.player.x=4;run(32);
  if(style==='jump')assert(e.y>0);
  if(style==='shot')assert.equal(b.rounds.length,10);
  run(44);assert(!e.copying&&!e.sequence&&e.parryCD>0,'copy has an exposed recovery: '+style);
 }
 {
  const {b,e}=setup(39);e.cycle=1;b.prepare(e,8);b.release(e);
  assert.equal(b.rounds.length,9);
  e.phase=true;e.cycle=5;b.prepare(e,8);b.release(e);
  assert.equal(new Set(b.rounds.map(r=>r.x)).size,3,'two afterimages and the real opponent');
 }
 console.log('Archive PASS: flasks, gas, self-injection, debris, leap, parry, enhanced bypass, mimic, crossfire');
})().catch(error=>{console.error(error);process.exitCode=1});
