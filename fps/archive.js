// The Archive: scientific apparatus gives way to brute force; the last opponent
// reads the player's own habits rather than having a fixed second-phase script.
const acid=0x98ff72, mirror=0xd0aaff;
const center=e=>({x:e.x,y:e.y+e.h*.57,z:e.z});
function ring(sim,at,r,color,duration){
 sim.fx.push({form:'ring',x:at.x,y:.055,z:at.z,r,color,duration,life:duration});
}
function hint(sim,text,life=1.25){
 sim.tip=text;sim.tipUntil=sim.t+life;
}

const habits={slice:['연속 발도',1],shot:['산탄 사격',1.35],jump:['공중 사격',1.5],dash:['연속 돌진',1.6],pulse:['버스트',3]};
function learnedStyle(sim,e){
 const scores=Object.entries(habits).map(([key,[,weight]])=>[key,(sim.habits?.[key]||0)*weight])
  .filter(([,score])=>score>0).sort((a,b)=>b[1]-a[1]);
 if(!scores.length)return null;
 // Alternate the strongest two habits, but ignore rare incidental actions.
 const styles=scores.slice(0,2).filter(([,score])=>score>=scores[0][1]*.38);
 const turn=e.copyCount||0;e.copyCount=turn+1;
 return styles[turn%styles.length][0];
}

export function prepare(sim,e,a,dist){
 const turn=e.cycle-1;
 if(e.kind==='proxy'){
  if(!e.phase){
   if(turn%5===1||turn%5===3){
    Object.assign(a,{type:'dash',speed:13,windup:.71,text:'대역-13 · 광기 돌진'});
   }else{
    const count=[3,0,7,0,7][turn%5];
    Object.assign(a,{type:'gas',count,color:acid,windup:count===3?.72:1.04,cooldown:1.8,
     rain:turn%5===4,text:['대역-13 · 맹독 플라스크','','대역-13 · 독성 포위','','대역-13 · 플라스크 비'][turn%5]});
   }
  }else if(a.type==='dash'){
   a.fists=turn%5===0?3:5;a.text='광기 연구체 · 괴력 '+a.fists+'연격';
  }else if(a.type==='volley'){
   a.type='debris';a.text='광기 연구체 · 지반 투척';
  }else{
   a.type='slam';a.text='광기 연구체 · 도약 강타';a.leap=turn%5===2;
  }
  return;
 }
 if(e.kind!=='echo')return;
 const style=turn%4===2?learnedStyle(sim,e):null;
 if(style){
  Object.assign(a,{type:style==='slice'||style==='dash'?'dash':'copy',copy:style,color:0x6dffe5,
   speed:18,windup:.76,cooldown:1.25,text:'잔영-00 · '+habits[style][0]+' 복제'});
 }else if(a.type==='guard'){
  Object.assign(a,{type:'mirror',windup:.62,color:0x9afff7,text:'잔영-00 · 거울 패링'});
 }else if(a.type==='volley'){
  Object.assign(a,{count:9,spread:.76,text:'잔영-00 · 역상 산탄'});
 }else if(a.type==='blink'){
  a.type=turn%6===5?'crossfire':'dive';
  a.text=a.type==='crossfire'?'잔영-00 · 잔상 협공':'잔영-00 · 공중 삼연사';
 }else if(a.type==='ring'){
  a.type='chain';a.text='잔영-00 · 삼연 버스트';
 }else if(a.type==='dash'&&dist<3.3){
  a.type='cut';a.text='잔영-00 · 근접 발도';
 }
}
export function begin(sim,e,a){
 if(a.type==='gas'){
  // A marker must never detonate just because a hit paused the thrower's windup.
  a.targets=sim.zones.filter(z=>z.owner===e&&z.gas&&!z.active&&!z.inFlight);
  for(const [i,z] of a.targets.entries()){
   z.life=a.windup+.76+i*.085;z.color=i%2?0xd97dff:acid;
   if(a.rain)z.r=1.35;
  }
 }else if(a.type==='slam'){
  a.landing=a.leap?sim.free(a.goal.x,a.goal.z,e.r):{x:e.x,z:e.z};
  ring(sim,a.landing,3.5,acid,a.windup+.5);
 }else if(a.type==='crossfire'){
  a.images=[-1,1].map(side=>({...sim.free(e.x+side*4,e.z+1,.5),y:1.2}));
  for(const pos of a.images)ring(sim,pos,.85,mirror,a.windup);
 }else if(a.copy){
  hint(sim,a.text+'  ·  방향을 바꾸세요',a.windup+.3);
 }
}

// Flight is evaluated analytically so variable frame durations do not shift
// the landing point. A cut flask and its linked floor marker are removed together.
function lob(sim,e,goal,flight,arc,zone){
 const y=zone?e.h*.7:.38;
 sim.rounds.push({x:e.x,y,z:e.z,vx:(goal.x-e.x)/flight,vz:(goal.z-e.z)/flight,vy:0,
  life:zone?flight:flight+.55,damage:1,owner:e,form:zone?'flask':'debris',zone,
  color:zone?.color??0xab957d,unparryable:!zone,arc:{age:0,flight,arc,y,end:goal.y}});
}
export function stepShot(sim,b,dt){
 if(!b.arc||dt<=0)return;
 const f=b.arc;f.age+=dt;
 const u=f.age/f.flight;
 b.vy=(f.y+(f.end-f.y)*u+4*f.arc*u*(1-u)-b.y)/dt;
}
function line(e,target){
 const x=target.x-e.x,z=target.z-e.z,n=Math.hypot(x,z)||.001;
 return {dx:x/n,dz:z/n,n};
}
function charge(e,target,speed,reach,overshoot=0){
 const {dx,dz,n}=line(e,target);
 Object.assign(e,{dx,dz,dash:Math.max(.045,Math.min(reach,n+overshoot)/speed),dashSpeed:speed,impacted:false,dir:Math.atan2(-dx,-dz)});
}
function series(e,kind,count,gap,goal,delay=0){
 e.sequence={kind,count,gap,goal,delay};
}
function blast(sim,e,goal,count,spread,color=mirror){
 sim.shoot(e,{type:'volley',goal,count,spread,speed:13,color,damage:1});
}
export function release(sim,e,a){
 if(e.kind==='proxy'){
  if(a.type==='gas'){
   for(const [i,z] of a.targets.entries()){
    const flight=(.76+.085*i)*(sim.diff===0?1.26:1);
    z.life=flight;z.inFlight=true;
    lob(sim,e,{x:z.x,y:.12,z:z.z},flight,a.rain?5.5:2.15,z);
   }
  }else if(a.type==='debris'){
   const {dx,dz}=line(e,a.goal);
   for(let i=-1;i<=1;i++){
    lob(sim,e,{x:a.goal.x+dz*i*1.45,y:a.goal.y,z:a.goal.z-dx*i*1.45},
     (.84+.12*i)*(sim.diff===0?1.22:1),1.7+.25*i);
   }
   sim.emit('impact',{x:e.x,y:.25,z:e.z},0xad9983);
  }else if(a.type==='slam'){
   e.leap={duration:.5,left:.5,to:a.landing};
  }else if(a.fists){
   charge(e,a.goal,a.speed,10);
   series(e,'fist',a.fists,.24,a.goal,.07);
  }else return false;
  return true;
 }
 if(e.kind!=='echo')return false;
 if(a.copy){
  e.copying=true;
  switch(a.copy){
   case 'slice':charge(e,a.goal,17,8);series(e,'cut',3,.27,a.goal);break;
   case 'dash':series(e,'rush',2,.32,a.goal);break;
   case 'shot':series(e,'shot',2,.38,a.goal);break;
   case 'jump':series(e,'air',1,.38,a.goal,.38);break;
   case 'pulse':series(e,'pulse',2,.48,a.goal);break;
  }
 }else if(a.type==='mirror'){
  e.parryCD=.72;
  hint(sim,'잔영-00 · 패링 실패, 지금 반격하세요',.8);
 }else if(a.type==='cut')series(e,'cut',1,0,a.goal);
 else if(a.type==='dive')series(e,'air',3,.23,a.goal,.18);
 else if(a.type==='chain')series(e,'rush',3,.29,a.goal);
 else if(a.type==='crossfire'){
  for(const source of [a.origin,...a.images]){
   sim.emit('impact',source,mirror);
   sim.shoot(e,{...a,type:'volley',source,count:3,spread:.33});
  }
 }else return false;
 if(a.type==='dive'||a.copy==='jump')e.leap={duration:.87,left:.87};
 return true;
}

export function onHit(sim,e){
 if(e.kind!=='proxy'||!e.phase||e.injected||e.hp<=0)return;
 e.injected=true;e.injecting=.72;e.dash=0;
 sim.rounds=sim.rounds.filter(b=>b.form!=='flask');
 ring(sim,e,1.9,acid,.72);hint(sim,'대역-13 · 자가 투약  /  변이 후 체력 25% 회복',1.65);
}

export function intercept(sim,e,method,info){
 if(e.kind!=='echo'||!e.hp||e.copying||e.sequence||e.leap||e.dash||e.stun>0||e.parryCD>0)return false;
 if(method==='shot'&&info.enhanced)return false;
 const a=e.action;
 const stance=a?.type==='mirror'&&a.left/a.windup<=.42/.62&&a.left/a.windup>.1/.62;
 if(!stance&&(method!=='shot'||a))return false;
 e.action=null;e.cool=1.18;e.parryCD=e.phase?.748:1.1;e.flash=.3;
 sim.emit('parry',info.point||center(e),mirror);ring(sim,e,1.3,mirror,.32);
 if(method==='shot'){
  blast(sim,e,center(sim.player),5,.34);
  hint(sim,'잔영-00 · 산탄 반사  /  강화 사격으로 돌파',.94);
 }else{
  series(e,'cut',1,0,center(sim.player),.14);
  hint(sim,'잔영-00 · 발도 패링, 반격 주의',.74);
 }
 return true;
}

function strike(sim,e,r,damage,color){
 const p=sim.player;ring(sim,e,r,color,.26);
 sim.emit('impact',{x:e.x,y:.4,z:e.z},color);
 if(Math.hypot(e.x-p.x,e.z-p.z)<r&&p.y<1.55&&sim.visible(center(e),center(p)))sim.hurt(damage,e);
}
export function tick(sim,e,dt){
 if(e.action?.targets&&e.stun>0)for(const z of e.action.targets)z.life+=dt;
 if(e.injecting>0){
  e.injecting=Math.max(0,e.injecting-dt);
  if(!e.injecting){
   e.hp=Math.min(e.max,e.hp+e.max*.25);e.flash=.5;
   sim.emit('impact',center(e),acid);ring(sim,e,3.5,acid,.46);
  }
 }
 if(e.parryCD>0)e.parryCD=Math.max(0,e.parryCD-dt);
 // Keep feet grounded for movement collision so a leap cannot strand a boss in cover.
 if(e.leap){
  const j=e.leap,step=Math.min(dt,j.left);e.y=0;
  if(j.to)sim.move(e,(j.to.x-e.x)*step/j.left,(j.to.z-e.z)*step/j.left);
  j.left-=step;e.y=8*j.left*(j.duration-j.left)/(j.duration*j.duration);
  e.stun=Math.max(e.stun,dt);
  if(!j.left){
   e.leap=null;
   if(j.to){
    strike(sim,e,3.5,2,acid);
    sim.shoot(e,{type:'ring',source:{x:e.x,y:.27,z:e.z},goal:{x:e.x+1,y:.27,z:e.z},count:12,spread:0,color:acid,damage:1,speed:9});
   }
  }
 }
 const s=e.sequence;
 if(!s||e.dash>0||(!e.leap&&e.stun>0))return;
 e.cool=Math.max(e.cool,.7);
 if((s.delay-=dt)>0)return;
 e.flash=.16;
 if(s.kind==='cut'||s.kind==='fist')strike(sim,e,s.kind==='cut'?3.35:2.65,1,s.kind==='cut'?mirror:acid);
 else if(s.kind==='rush'){
  // Cross the target so the return dash cuts back through the marked position.
  charge(e,e.copying?s.goal:center(sim.player),18,8,2.4);
  ring(sim,e,1.35,mirror,.25);
 }else if(s.kind==='pulse'){
  ring(sim,e,5,mirror,.42);
  sim.shoot(e,{type:'ring',goal:s.goal,count:10,speed:10,color:mirror,damage:1});
 }else blast(sim,e,s.goal,s.kind==='air'?3:5,.32);
 sim.emit('enemy',center(e),mirror);
 s.delay=s.gap;
 if(--s.count===0){
  e.sequence=null;
  if(e.copying){
   e.copying=false;e.parryCD=1.45;e.cool=1.25;
   hint(sim,'잔영-00 · 복제 후 재정렬  /  지금은 패링 불가');
  }
 }
}
