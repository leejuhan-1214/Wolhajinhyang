// Acts I & II. Timers and props belong to their encounter, never the campaign.
const red=0xff3853, gold=0xffce66, mirror=0x75efff;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const target=p=>({x:p.x,y:p.y+1.05,z:p.z});
function tip(s,text,time=2){s.tip=text;s.tipUntil=s.t+time}
function shot(s,e,source,goal,form,speed,color,count=1,spread=0){
 s.shoot(e,{source,goal,form,speed,color,count,spread,damage:1,pierce:form==='missile'});
}

export function prepare(s,e,a,dist){
 const slot=(e.cycle-1)%(e.phase?5:4);
 if(e.kind==='breaker'||e.kind==='warden'){
  const heavy=e.kind==='warden';
  if(a.type==='beam'){
   Object.assign(a,{width:heavy?1.06:.52,windup:heavy?2.08:1.88,damage:heavy?2:1,
    text:heavy?'철각 · 관통 주포':'쇄우 · 냉각핀 노출'});
  }else if(heavy&&slot===0){
   Object.assign(a,{type:'panels',count:e.phase?4:3,windup:1.1,cooldown:2.22});
  }else if(a.type!=='dash'){
   const cross=heavy&&slot===2,wide=!heavy&&slot===3,leap=!heavy&&slot===2;
   const text=heavy?(cross?'철각 · 유도 교차포':'철각 · 관통 추적탄')
    :(leap?'쇄우 · 도약 포격':wide?'쇄우 · 확산 포격':'쇄우 · 유도 파쇄탄');
   Object.assign(a,{type:'missile',count:cross?2:heavy?3:wide?4:2,spread:wide?1.1:.62,
    speed:heavy?9.4:7.9,cross,leap,text});
  }
 }else if(e.kind==='hunter'){
  if(a.type==='guard'){
   if(e.reflectBreak>0||e.claspBroken)a.type='volley';
   Object.assign(a,{count:5,spread:.54,text:'적린 · 반사 산탄'});
  }else if(a.type==='volley'){
   Object.assign(a,{count:3,spread:.17,speed:14,text:'적린 · 삼연 조준'});
  }
 }else if(e.kind==='furnace'){
  if(slot===4){
   Object.assign(a,{type:'rain',windup:1.55,cooldown:4.2,text:'홍련 · 노심 낙하'});
  }else if(a.type==='meteor'){
   a.count=a.count===3?3:5;
  }else if(a.type==='volley'){
   Object.assign(a,{count:8,spread:.32,color:red,text:'홍련 · 적열 연사'});
  }else if(a.type==='ring'){
   a.text='홍련 · 강하 충격파';
  }
 }
}

// Retreat for the first third of the windup, then freeze the exact firing line.
function aimBeam(e,a){
 const o=a.origin,g=a.goal;
 o.x=e.x;o.y=e.y+e.h*.68;o.z=e.z;
 const l=Math.hypot(g.x-o.x,g.y-o.y,g.z-o.z)||1;
 const d=a.dir={x:(g.x-o.x)/l,y:(g.y-o.y)/l,z:(g.z-o.z)/l,l};
 a.end={x:o.x+d.x*55,y:o.y+d.y*55,z:o.z+d.z*55};
 if(e.kind==='breaker'){
  const flat=Math.hypot(d.x,d.z)||1;
  e.fins=[-.405,.405].map(k=>({x:e.x+k*d.z/flat,y:e.y+e.h*.74,z:e.z-k*d.x/flat,r:.22,color:gold}));
 }
}
function beam(s,e,a){
 const p=target(s.player),o=a.origin,d=a.dir;
 const x=p.x-o.x,y=p.y-o.y,z=p.z-o.z;
 const t=clamp(x*d.x+y*d.y+z*d.z,0,55);
 if(Math.hypot(x-t*d.x,y-t*d.y,z-t*d.z)<a.width+s.player.r)s.hurt(a.damage,e);
 s.emit('beam',o,a.color,a.end);
 e.fins=[];
}

// One bank of remote panels flies out from a single shoulder. Each salvo
// samples the player's position once; none of its shots track after launch.
function deploy(s,e,a){
 const dx=a.goal.x-e.x,dz=a.goal.z-e.z,l=Math.hypot(dx,dz)||1;
 const side=e.x*dz-e.z*dx>0?-1:1;
 e.panels=Array.from({length:a.count},(_,i)=>{
  const k=side*(1.7+i*.98);
  return {...a.origin,color:red,flash:0,delay:.12+i*.1,left:e.phase?4:3,
   to:{x:clamp(e.x+k*dz/l,1-s.wide,s.wide-1),y:3.2+Math.sin(i*.94),z:clamp(e.z-k*dx/l,1-s.long,s.long-1)}};
 });
}
function panels(s,e,dt){
 let alive=false;
 for(const b of e.panels){
  b.flash=Math.max(0,b.flash-dt*5);
  if(e.action?.type==='panels'){
   const a=e.action,f=Math.min(1,(1-a.left/a.windup)*1.4);
   for(const k of ['x','y','z'])b[k]=a.origin[k]+(b.to[k]-a.origin[k])*f*(2-f);
  }else if(b.left>0&&(b.delay-=dt)<=0){
   if(b===e.panels[0])e.panelGoal=target(s.player);
   shot(s,e,b,e.panelGoal,'panel',10.5,red);
   b.flash=1;b.left--;b.delay+=s.diff===0?.76:.57;
   if(b===e.panels[0])s.emit('enemy',b,red);
  }
  if(b.left||b.flash)alive=true;
 }
 if(!alive)e.panels=[];
}

// Adjust direction only for the opening flight. A sideways dash at close
// range must actually escape; never turn around once past the player.
export function stepShot(s,b,dt){
 if(b.form!=='missile'||!b.track)return;
 b.track=Math.max(0,b.track-dt);
 const p=s.player,x=p.x-b.x,y=p.y+1-b.y,z=p.z-b.z;
 if(x*b.vx+y*b.vy+z*b.vz<=0||Math.hypot(x,z)<3.4){b.track=0;return}
 const f=1-Math.exp(-2.6*dt),v=Math.hypot(b.vx,b.vy,b.vz);
 const w=f*v/Math.hypot(x,y,z),dx=b.vx*(1-f)+x*w,dy=b.vy*(1-f)+y*w,dz=b.vz*(1-f)+z*w;
 const scale=v/Math.hypot(dx,dy,dz);
 b.vx=dx*scale;b.vy=dy*scale;b.vz=dz*scale;
}
function wake(s,e,dt){
 // Spawn outside the projectile filter, from live missiles only.
 for(const b of s.rounds){
  if(b.form!=='missile'||!b.waves||!b.track||(b.delay-=dt)>0)continue;
  b.delay+=.65;b.waves--;
  if(distance(s.player,b)>4.5)shot(s,e,b,target(s.player),'red',7.4,red,2,.51);
 }
}

function rain(s,e,dt){
 const core=e.core;
 if(core){
  const f=clamp(1-core.life/core.duration,0,1);
  core.y=2.3+4.8*f*(2-f);core.r=.29+f*.57;
  if(core.life>0)return;
  s.emit('impact',core,red);s.emit('burst',core,0xff8431);
  e.core=null;e.rain={left:2,delay:0,i:0};
 }
 const rain=e.rain;
 if(!rain)return;
 rain.left-=dt;
 if((rain.delay-=dt)<=0){
  const p=s.player;
  // Aimed drops mixed with scattered ones; every impact has a full tell.
  for(let j=0;j<2;j++){
   const i=rain.i++,angle=i*2.39996+s.t*.45,r=i%4===0?0:2.6+Math.random()*4;
   const x=clamp(p.x+r*Math.cos(angle),1.3-s.wide,s.wide-1.3);
   const z=clamp(p.z+r*Math.sin(angle),1.3-s.long,s.long-1.3);
   if(s.boxes.some(b=>Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2))continue;
   if(s.zones.some(b=>distance(b,{x,z})<1.3))continue;
   s.zones.push({x,z,r:1.32,life:s.diff===0?1.18:.89,gas:false,active:false,color:red,owner:e,form:'rain'});
  }
  rain.delay+=s.diff===0?.34:.235;
 }
 if(rain.left<=0)e.rain=null;
}

export function begin(s,e,a){
 if(e.kind==='warden'||e.kind==='breaker'){
  if(a.type==='beam'){
   aimBeam(e,a);
   tip(s,e.kind==='warden'?'철각 · 관통 주포 충전  /  옆으로 피하세요':'쇄우 · 양쪽 금빛 냉각핀을 쏘면 충전 중단',a.windup);
  }
  if(a.type==='panels')deploy(s,e,a);
 }else if(e.kind==='furnace'&&a.type==='rain'){
  tip(s,'홍련 · 상공 노심 폭발  /  낙하 표식에서 이탈',2.8);
 }
}

export function release(s,e,a){
 if(e.kind==='warden'||e.kind==='breaker'){
  if(a.type==='beam'){beam(s,e,a);return true}
  if(a.type==='panels')return true;
  if(a.type==='missile'){
   const start=s.rounds.length;
   shot(s,e,a.origin,a.goal,'missile',a.speed,a.color,a.count,a.spread);
   for(let i=start;i<s.rounds.length;i++){
    Object.assign(s.rounds[i],{track:e.kind==='warden'?1.42:1.12,delay:.36,waves:e.kind==='warden'?3:2});
   }
   if(a.cross)shot(s,e,a.origin,a.goal,'red',12,red,3,.38);
   return true;
  }
 }else if(e.kind==='hunter'){
  if(a.type==='dash'&&e.claspBroken)e.restoreAfterDash=true;
 }else if(e.kind==='furnace'){
  if(a.type==='rain'){
   e.core={form:'core',x:e.x,y:2.3,z:e.z,r:.29,life:.89,duration:.89,color:red};
   s.fx.push(e.core);e.cool=Math.max(e.cool,4.2);
   return true;
  }
  if(a.type==='volley'){
   e.redBurst={n:8,delay:0};return true;
  }
 }
 return false;
}

export function tick(s,e,dt){
 const a=e.action;
 if(e.kind==='breaker'||e.kind==='warden'){
  if(e.panels?.length)panels(s,e,dt);
  wake(s,e,dt);
  if(a?.type==='beam'){
   if(a.left>a.windup*.67&&e.stun<=0){
    const n=(e.kind==='warden'?8.2:5.3)*dt;
    if(e.kind==='breaker')e.y=Math.max(0,e.y-5*dt);
    s.move(e,-a.dir.x*n,-a.dir.z*n);
    aimBeam(e,a);
   }
   e.dir=Math.atan2(-a.dir.x,-a.dir.z);
  }else if(e.kind==='warden')e.y=.32+.14*Math.sin(s.t*2.7);
  else if(a?.leap){
   e.y=1.12*Math.sin(Math.PI*.68*(1-a.left/a.windup));
   a.origin.y=e.y+e.h*.68;
  }else e.y=Math.max(0,e.y-5*dt);
 }else if(e.kind==='hunter'){
  if(e.restoreAfterDash&&!e.dash){e.claspBroken=false;e.restoreAfterDash=false}
  if(e.reflectBreak>0){
   e.reflectBreak=Math.max(0,e.reflectBreak-dt);
   if(!e.dash)e.dir=e.shieldDir;
   e.clasp=e.reflectBreak&&!e.claspBroken?{x:e.x+.65*Math.sin(e.dir),z:e.z+.65*Math.cos(e.dir),y:e.h*.56,r:.19,color:gold}:null;
  }
 }else if(e.kind==='furnace'){
  if(e.core||e.rain)rain(s,e,dt);
  const burst=e.redBurst;
  if(burst&&(burst.delay-=dt)<=0){
   shot(s,e,null,target(s.player),'red',12,red);e.flash=.11;
   s.emit('enemy',{x:e.x,y:e.y+1.6,z:e.z},red);
   burst.delay+=.105;if(--burst.n===0)e.redBurst=null;
  }
  if(a?.type==='meteor'||a?.type==='ring')e.y=1.24*Math.sin(Math.PI*(1-a.left/a.windup));
  else e.y=Math.max(0,e.y-6*dt);
 }
}

export function onHit(s,e,n){
 if(!e.phase||e.forgePhase||!['breaker','warden','furnace'].includes(e.kind))return;
 // The original half-health signature interrupts an unspent attack immediately.
 e.forgePhase=true;e.panels=[];e.redBurst=null;e.dash=0;e.cycle=4;
 s.zones=s.zones.filter(z=>z.owner!==e||z.active);
 s.prepare(e,distance(e,s.player));
}

export function intercept(s,e,method,info){
 if(e.kind==='breaker'&&method==='shot'&&e.action?.type==='beam'){
  const {origin:o,dir:d}=info;
  const fin=e.fins.find(b=>{
   const x=b.x-o.x,y=b.y-o.y,z=b.z-o.z,t=x*d.x+y*d.y+z*d.z;
   return t>=0&&Math.hypot(x-t*d.x,y-t*d.y,z-t*d.z)<b.r;
  });
  if(!fin)return false;
  e.stun=1.15;e.cool=2.1;e.action=null;e.fins=[];
  s.emit('impact',fin,gold);tip(s,'쇄우 · 냉각핀 파손  /  충전 중단');
  return true;
 }
 if(e.kind!=='hunter')return false;
 if(method==='slice'){
  if(e.reflectBreak>0&&!e.claspBroken&&
    (s.player.x-e.x)*Math.sin(e.shieldDir)+(s.player.z-e.z)*Math.cos(e.shieldDir)>.26){
   e.claspBroken=true;e.clasp=null;
   s.emit('impact',target(e),gold);tip(s,'적린 · 고정쇠 파손  /  다음 돌진까지 반사 불가');
  }
  return false;
 }
 if(method!=='shot')return false;
 if(e.reflectBreak>0||e.claspBroken){
  const damage=Math.min(info.damage,Math.max(0,e.hp-1));
  if(damage>0)s.hit(e,damage);
  if(e.hp===1)tip(s,'적린 · 마지막 일격은 발도로!');
  return true;
 }
 e.reflectBreak=2.2;e.shieldDir=e.dir;
 if(e.action?.type==='guard'){e.action=null;e.cool=1.15}
 e.flash=.22;s.emit('parry',info.point,mirror);
 shot(s,e,target(e),target(s.player),'mirror',10.5,mirror,e.phase?3:1,.24);
 tip(s,'적린 · 반사 과부하 2.2초  /  뒤쪽 고정쇠 파괴 · 발도로 마무리',2.2);
 return true;
}
