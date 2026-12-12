const assert=require('node:assert/strict');
(async()=>{
 global.window=global;
 const {Battle}=await import('./battle.js');
 const {stages}=await import('./campaign.js');
 const room=i=>{
  const s=new Battle(i,stages[Math.floor(i/8)],2);
  s.ready=0;s.boxes=[];s.player.iframes=60;
  return s;
 };
 const advance=(s,n)=>{for(let i=0;i<n;i++)s.step(1/60,{})};
 const bullets=(s,n)=>{for(let i=0;i<n;i++)s.rounds.push({x:0,y:1,z:s.player.z-2,vx:0,vy:0,vz:1,life:3,damage:1})};
 for(const [act,pair] of [[24,30],[34,40],[44,48],[52,56],[60,80]].entries()){
  for(const [d,scale] of [.5,2/3,1,1].entries())for(const [i,hp] of pair.entries()){
   const s=new Battle(act*8+(i?7:3),stages[act],d);
   assert(Math.abs(s.leader.hp-hp*scale)<.001);
  }
 }
 {
  const s=room(0),p=s.player;
  s.boxes=[{x:0,z:p.z-1.351,w:2,d:2,h:2.85}];
  Object.assign(p,{ground:false,y:1,vy:-2,jumps:0});
  s.step(1/60,{forward:1});assert(p.y>1);
  s.action('jump');assert(p.vz>0&&p.vy>7&&p.jumps===1);
  advance(s,12);s.action('jump');assert.equal(p.jumps,0);
 }
 {
  const s=room(2),e=s.foes[0];s.foes=[e];e.x=0;e.z=s.player.z-2;
  s.action('slice');assert.equal(e.guard,1);assert.equal(e.hp,e.max);
  advance(s,31);s.player.yaw=Math.atan2(-e.x,s.player.z-e.z);
  s.action('fire');assert.equal(e.guard,0);assert(e.hp<e.max);
  advance(s,189);assert.equal(e.guard,0);advance(s,6);assert.equal(e.guard,2);
  assert.equal(s.habits.shot,1);assert.equal(s.habits.slice,1)
 }
 for(const i of [0,16,19,24,39]){
  const s=room(i),p=s.player;
  bullets(s,3);s.action('pulse');
  assert.equal(s.rounds.filter(r=>r.friendly).length,i>=16&&!s.boss?3:0);
  assert(p.buff>0);assert.equal(p.burst,1.8);assert.equal(s.habits.pulse,1);
  s.action('pulse');assert.equal(s.habits.pulse,1);
  advance(s,109);assert.equal(p.burst,0);
 }
 {
  const s=room(24),e=s.foes[0];s.foes=[e];e.x=0;e.z=s.player.z-2;
  s.action('slice');const hp=e.hp;assert.equal(e.burn,5);
  advance(s,146);assert.equal(e.burn,0);assert(Math.abs(e.hp-hp+1.5)<.0001);
 }
 {
  const s=room(39),e=s.leader;
  bullets(s,9);s.action('slice');assert.equal(s.player.charge,3);
  s.player.slash=0;s.player.pitch=-.025;s.action('fire');
  assert.equal(e.hp,e.max-4);assert.equal(s.player.charge,0)
 }
 {
  const s=room(6),e=s.foes[0];s.foes=[e];e.x=0;e.z=0;s.prepare(e,10);s.release(e);
  const b=s.rounds[2];assert(b.pierce);s.boxes=[{x:0,z:1,w:5,d:.6,h:4}];
  advance(s,15);assert.equal(s.rounds.length,5);assert(Math.abs(b.x)>.04);
 }
 console.log('FPS originals: shield direction and recovery, burst gating, fire blade, charge bypass and orbit lanes PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
