// Curved attacks share the warning's own lifetime. A quadratic track sampled
// at the end of each step keeps the shell and its marker in sync even if the
// last frame straddles impact. Battle resolves cover, parries and damage.
const ground=.16;
function lineUp(s,e,zones){
 const [center]=zones,dx=center.x-e.x,dz=center.z-e.z;
 const scale=2.95/(Math.hypot(dx,dz)||1);
 const sides=[-scale,scale].map(k=>({x:center.x+k*dz,z:center.z-k*dx}));
 // Keep the terrain-aware fallback markers if the whole row won't fit.
 if(Math.hypot(dx,dz)<.1||sides.some(p=>
  Math.abs(p.x)>s.wide-1||Math.abs(p.z)>s.long-1||
  s.boxes.some(b=>Math.abs(p.x-b.x)<b.w/2+.25&&Math.abs(p.z-b.z)<b.d/2+.25)
 ))return;
 sides.forEach((p,i)=>Object.assign(zones[i+1],p));
}

export function launch(s,e,a){
 const targets=s.zones.filter(z=>z.owner===e&&!z.active&&!z.shell);
 if(e.kind==='mortarTurret'&&targets.length===3)lineUp(s,e,targets);
 const origin={x:e.x,y:e.y+e.h*.86,z:e.z};
 for(const zone of targets){
  zone.shell=true;
  const duration=zone.life,dx=zone.x-origin.x,dz=zone.z-origin.z;
  const lift=Math.min(4.25,1.65+.14*Math.hypot(dx,dz));
  s.rounds.push({...origin,origin,duration,lift,zone,form:'shell',damage:1,color:a.color,
   life:duration,vx:dx/duration,vy:(ground-origin.y+4*lift)/duration,vz:dz/duration});
 }
}

export function step(s,b,dt){
 if(b.zone.owner.hp<=0){b.life=0;return}
 if(dt<=0)return;
 const t=1-Math.max(0,b.life-dt)/b.duration;
 const y=b.origin.y+(ground-b.origin.y)*t+4*b.lift*t*(1-t);
 b.vy=(y-b.y)/dt;
 if(b.life<=dt){
  b.vx=(b.zone.x-b.x)/dt;
  b.vz=(b.zone.z-b.z)/dt;
 }
}
