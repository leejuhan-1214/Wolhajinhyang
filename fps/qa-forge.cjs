// Gameplay hooks only: no DOM, renderer or private simulation helpers.
const assert=require('node:assert/strict');
(async()=>{
 globalThis.window=globalThis;
 await import('../story-data.js');
 const {Battle}=await import('./battle.js'),{stages}=await import('./campaign.js');
 const frames=(b,n)=>{for(let i=0;i<n;i++)b.step(1/60,{})};
 function room(index,diff=2){
  const s=new Battle(index,stages[Math.floor(index/8)],diff),e=s.foes[0],p=s.player;
  s.action('jump');s.boxes=[];p.z=9;e.z=-4;p.iframes=0;
  return {s,e,p};
 }
 const half=(s,e)=>s.hit(e,Math.ceil(e.max/2));
 for(const [index,damage] of [[3,1],[7,2]]){
  const {s,e,p}=room(index);half(s,e);
  assert.equal(e.action.type,'beam');
  frames(s,42);assert(e.z<-6,'charged beam requires visible recoil first');
  frames(s,104);assert.equal(p.hp,5-damage);
  const dodge=room(index);
  half(dodge.s,dodge.e);frames(dodge.s,72);
  dodge.p.x+=3;frames(dodge.s,80);assert.equal(dodge.p.hp,5,'do not re-aim the beam');
 }
 {
  const {s,e,p}=room(3);half(s,e);frames(s,21);
  assert.equal(e.fins.length,2);
  const f=e.fins[0];
  p.yaw=Math.atan2(p.x-f.x,p.z-f.z);
  p.pitch=Math.atan2(f.y-s.eye.y,Math.hypot(p.x-f.x,p.z-f.z));
  s.action('fire');
  assert(!e.action&&e.stun>1&&!e.fins.length,'shootable cooling fins interrupt the laser');
  frames(s,138);assert.equal(p.hp,5);
 }
 {
  const {s,e,p}=room(7);s.prepare(e,13);
  frames(s,55);assert.equal(e.panels.length,3);
  assert(e.panels.every(b=>b.x>1&&b.y>2),'all panels deploy on the same flank');
  frames(s,35);
  assert.equal(s.rounds.filter(b=>b.form==='panel').length,3);
  assert(e.y>0);
  p.iframes=30;frames(s,155);assert(!e.panels.length,'panels withdraw after their salvo');
 }
 {
  const {s,e,p}=room(3);
  s.prepare(e,13);s.release(e);
  assert(s.rounds.every(b=>b.form==='missile'&&b.pierce));
  const first=s.rounds[0],vx=first.vx;
  p.x=4;s.boxes=[{x:0,z:-2,w:8,d:.8,h:6}];
  frames(s,27);
  assert(s.rounds.includes(first)&&first.vx!==vx,'missile steers through cover');
  assert(s.rounds.some(b=>b.form==='red'),'missile releases its satellite rounds');
 }
 {
  const {s,e,p}=room(11);
  s.prepare(e,13);s.action('fire');
  assert(e.reflectBreak>2&&e.hp===e.max&&s.rounds[0].form==='mirror');
  frames(s,26);s.action('fire');assert(e.hp<e.max);
  p.x=e.x;p.z=e.z-2;p.yaw=Math.PI;
  s.action('slice');assert(e.claspBroken,'only a rear slash breaks the clasp');
  frames(s,32);e.hp=1;p.x=e.x;p.z=e.z-2;p.pitch=0;
  s.action('fire');s.action('pulse');assert.equal(e.hp,1);
  s.action('slice');assert.equal(e.hp,0,'finish with the blade');
 }
 {
  const {s,e,p}=room(15);p.iframes=20;
  s.prepare(e,13);assert.equal(s.zones.length,3);
  half(s,e);assert.equal(e.action.type,'rain');assert.equal(s.zones.length,0);
  frames(s,125);assert(e.core?.y>4&&!s.zones.length);
  frames(s,39);assert(e.rain&&s.zones.length);
  frames(s,145);assert(!e.rain);
  frames(s,61);assert(!s.zones.some(z=>z.form==='rain'));
  const other=room(15);other.e.cycle=1;
  other.s.prepare(other.e,13);other.s.release(other.e);
  frames(other.s,47);
  assert.equal(other.s.rounds.filter(b=>b.form==='red').length,8);
 }
 for(const i of [3,7,11,15])for(const d of [0,1,2,3]){
  const {s,e,p}=room(i,d);p.iframes=90;
  frames(s,660);half(s,e);
  for(let k=0;k<150;k++){
   frames(s,12);
   for(const b of [e,...s.rounds])assert(Number.isFinite(b.x+b.y+b.z));
   assert(e.hp>0&&s.rounds.length<80);
  }
  s.hit(e,e.hp);frames(s,3);
  assert(s.clear&&!s.fx.length&&!s.rounds.length&&!s.zones.length);
 }
 console.log('Forge PASS: phase signatures, beam lock/dodge/interrupt, homing, panel bank, overload/clasp, rain, 16 encounter runs');
})().catch(err=>{console.error(err);process.exitCode=1});
