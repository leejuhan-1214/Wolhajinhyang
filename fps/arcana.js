// Act III / IV encounters. Every timer lives on its owner, so a checkpoint
// reload can't inherit an inversion, snowfield or a pending counterattack.
const violet=0xc49dff, frost=0x8aeaff, rose=0xff8bad;
const center=e=>({x:e.x,y:e.y+e.h*.57,z:e.z});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const hint=(s,text,sec=1.8)=>{s.tip=text;s.tipUntil=s.t+sec};
function fx(s,form,pos,color,r,life,end){
 s.fx.push({form,x:pos.x,y:pos.y,z:pos.z,color,r,life,duration:life,end});
}

export function prepare(s,e,a,dist){
 const i=e.cycle-1;
 switch(e.kind){
  case 'oracle': {
   const [count,speed,spread,text]=[[3,12,.32,'심문 속사'],[5,10,.82,'십자 탄막'],[1,17,0,'송곳탄'],[12,9,0,'역상 고리']][i%4];
   Object.assign(a,{type:i%4===3?'ring':'volley',count,speed,spread,text:'육화 · '+text});
   break;
  }
  case 'weaver': {
   const mode=i%4;
   Object.assign(a,{type:['sigil','portal','meteor','sigil'][mode],
    text:'백면 · '+['삼중 화염진','공간 전이','빙설 낙하','칠성진'][mode],
    count:mode===2?4:mode===3?7:3,speed:10,spread:.84,color:mode===2?frost:0xff9954});
   break;
  }
  case 'revenant': {
   // Follow the same sequence even when the original score has added
   // a phase-two slot. A thrust closes distance; waves follow the aim.
   const mode=i%4;
   Object.assign(a,{type:mode===1?'thrust':'wave',count:[1,1,3,5][mode],speed:14,
    spread:mode===2?.48:.94,text:'공문 · '+['월광 검기','연속 찌르기','삼연 검기','십자 검기'][mode],
    color:0xf1dfff,windup:mode===1?.76:mode===3?.9:.66});
   if(dist<4)a.windup+=.15;
   break;
  }
  case 'censor': {
   const mode=i%4;
   Object.assign(a,{type:mode%2?'meteor':mode===2?'ring':'volley',
    text:'무명 · '+['금서 난사','그림자 포격','금서 탄막','검은 격자'][mode],
    count:[5,3,14,5][mode],spread:.8,speed:10,windup:mode%2?1.2:.76});
  }
 }
}

export function begin(s,e,a){
 if(e.kind!=='weaver')return;
 const duration=a.windup+.13;
 if(a.type==='meteor'){
  for(const z of s.zones)if(z.owner===e&&!z.active&&!z.ice){
   z.ice=true;z.duration=z.life;
  }
  return;
 }
 if(a.type==='portal'){
  a.destination=s.free(a.goal.x+e.side*6,a.goal.z-4,.8);
  const pos={...a.destination,y:a.origin.y};
  fx(s,'portal',center(e),frost,1.3,duration);
  fx(s,'portal',pos,frost,1.3,duration);
  a.circles=[pos];
 }else{
  a.circles=(a.count===3?[-1,0,1]:[0]).map(k=>({
   x:e.x+1.65*k*a.dir.z,y:e.y+2.7-.55*Math.abs(k),z:e.z-1.65*k*a.dir.x
  }));
 }
 for(const pos of a.circles)fx(s,'sigil',pos,a.color,a.count===7?1.24:.72,duration);
}

function shieldVolley(s,e,goal){
 const source={x:e.x-.57*Math.cos(e.dir),z:e.z+.57*Math.sin(e.dir),y:e.y+1.35};
 s.shoot(e,{source,goal,count:3,spread:.28,speed:10.5,form:'shield',damage:1,color:rose});
 fx(s,'sigil',source,rose,.42,.18);
}

export function release(s,e,a){
 if(e.kind==='weaver'&&a.circles){
  if(a.destination){
   Object.assign(e,a.destination);e.side*=-1;
   s.emit('impact',center(e),frost);
  }
  for(const source of a.circles){
   s.shoot(e,{...a,source,count:a.circles.length===1?a.count:1,form:'fireball'});
  }
  return true;
 }
 if(e.kind==='revenant'){
  if(a.type==='thrust'){
   e.barrage={left:e.phase?7:6,timer:0,goal:a.goal};
   e.cool+=.85;
  }else{
   s.shoot(e,{...a,form:'wave',damage:e.phase&&a.count===1?2:1});
  }
  if(e.phase)shieldVolley(s,e,a.goal);
  return true;
 }
 return false;
}

export function intercept(s,e,method,info){
 if(e.kind==='censor'&&e.barrier>0){
  e.barrier=Math.max(0,e.barrier-(info.enhanced?.48:method==='slice'?.16:.12));
  s.emit('parry',info.point||center(e),violet);
  return true;
 }
 if(e.kind==='oracle'&&method==='shot'&&!(e.swapCD>0)){
  e.swapCD=1.15;e.exchange=.12;
  fx(s,'portal',center(e),violet,1.25,.34);
  fx(s,'portal',center(s.player),violet,1.25,.34);
  hint(s,'육화 · 위치 교환  /  역상 산탄을 피하세요',1.1);
  return true;
 }
 return false;
}

// A player can stand on a crate or fit a gap narrower than the boss.
// Only relocate to a nearby free cell in those cases, not on ordinary swaps.
function exchange(s,e){
 const p=s.player;
 const tight=Math.abs(p.x)>s.wide-e.r-.32||Math.abs(p.z)>s.long-e.r-.95||
  s.boxes.some(b=>Math.abs(b.x-p.x)<b.w/2+e.r&&Math.abs(b.z-p.z)<b.d/2+e.r);
 const to=tight?s.free(p.x,p.z,e.r+.05):{x:p.x,z:p.z};
 Object.assign(p,{x:e.x,z:e.z,y:0,vx:0,vy:0,vz:0,ground:true,jumps:2});
 Object.assign(e,to,{action:null,cool:.68});
 const dx=p.x-e.x,dz=p.z-e.z;
 e.dir=Math.atan2(-dx,-dz);
 p.yaw=Math.atan2(dx,dz);p.pitch=0;
 const source=center(e),goal=center(p);
 // Lock the return to the swapped location. A dash or slash can still
 // evade it; never schedule unavoidable off-screen damage.
 s.shoot(e,{source,goal,form:'return',count:6,spread:.12,speed:Math.min(36,distance(p,e)/.24),
  color:0xff8cd8,damage:1,pierce:true});
 s.emit('enemy',source,0xff8cd8);
}

function iceFall(s,e){
 const p=s.player,idx=e.flakes++,angle=idx*2.39996;
 const r=idx%4===0?0:2.8+(idx%5)*1.2;
 const x=p.x+Math.cos(angle)*r,z=p.z+Math.sin(angle)*r;
 const pos=r?s.free(x,z,.4):{x,z};
 s.zones.push({...pos,r:1.46,life:.96,duration:.96,ice:true,active:false,color:frost,owner:e});
}
function snowfall(s,e,dt){
 e.snow??=[];
 for(const patch of e.snow)patch.life-=dt;
 e.snow=e.snow.filter(p=>p.life>0);
 for(const z of s.zones){
  if(z.owner!==e||!z.ice||!z.active||z.settled)continue;
  z.settled=true;
  const patch=e.snow.find(p=>distance(p,z)<.9);
  if(patch)patch.life=8;
  else e.snow.push({x:z.x,z:z.z,r:z.r+.68,life:8});
 }
 if(e.storm>0){
  e.storm-=dt;e.fall-=dt;
  if(e.fall<=0){iceFall(s,e);e.fall+=.18}
 }
}

function thrust(s,e,dt){
 const b=e.barrage;
 if(!b||e.stun>0||(b.timer-=dt)>0)return;
 const last=b.left===1,reach=last?3.7:2.8;
 const d=distance(e,b.goal)||1,dx=(b.goal.x-e.x)/d,dz=(b.goal.z-e.z)/d;
 // Fixed lunge direction leaves a lateral escape. Use the normal movement
 // and visibility checks so neither sword nor boss passes through cover.
 const stride=Math.min(Math.max(d-1.65,0),last?1.6:1.15);
 for(let k=0;k<4;k++)s.move(e,dx*stride/4,dz*stride/4);
 const source=center(e),goal={x:e.x+dx*reach,y:b.goal.y,z:e.z+dz*reach};
 fx(s,'thrust',source,rose,.12,last?.21:.11,goal);
 const p=s.player,x=p.x-e.x,z=p.z-e.z,along=dx*x+dz*z;
 if(along>0&&along<reach&&Math.abs(dx*z-dz*x)<.76&&p.y<Math.max(source.y,goal.y)+.25&&
    s.visible(source,center(p)))s.hurt(last?2:1,e);
 e.flash=.11;b.timer=.13;
 if(--b.left===0)e.barrage=null;
}

const summonPool=['guard','rusher','machinegun','piercer','mortar','shield','drone'];
function conjure(s,e,dt){
 e.barrier=Math.max(0,(e.barrier||0)-dt);
 e.barrierCD=(e.barrierCD??.58)-dt;
 e.summonCD=(e.summonCD??2.4)-dt;
 if(e.barrierCD<=0){
  e.barrier=e.phase?1.35:1.05;
  e.barrierCD=e.phase?4.6:5.6;
  fx(s,'sigil',center(e),violet,1.48,e.barrier);
  hint(s,'무명 · 공허 장막  /  공격 무효',e.barrier);
 }
 if(e.summonCD>0)return;
 const allies=s.foes.filter(a=>a!==e&&a.hp>0);
 if(allies.length>=(e.phase?3:2))return;
 const options=summonPool.filter(k=>!allies.some(a=>a.kind===k));
 const kind=options[Math.floor(Math.random()*options.length)];
 const pos=s.free(e.x+e.side*4.6,e.z-1,.75);
 const ally=s.summon(kind,pos.x,pos.z);e.side*=-1;
 if(!ally){e.summonCD=.4;return}
 fx(s,'portal',center(ally),violet,1.22,.92);
 e.summonCD=e.phase?6.4:8.2;
}

export function onHit(s,e){
 if(!e.phase)return;
 if(!e.arcanaPhase){
  e.arcanaPhase=true;
  switch(e.kind){
   case 'oracle':
    e.reversed=true;
    hint(s,'육화 · 좌우 이동 반전',2.6);break;
   case 'weaver':
    Object.assign(e,{storm:3.6,fall:0,flakes:0,action:null,cool:4.25});
    hint(s,'백면 · 빙설 대강하  /  눈 위에서 이동 둔화',3.6);break;
   case 'revenant':
    hint(s,'공문 · 월광검  /  검기와 방패 동시 사격',2.6);break;
   case 'censor':
    e.icefield=true;
    hint(s,'무명 · 백설 봉쇄  /  전장 전체 결빙',3.2);break;
  }
 }
 if(e.kind==='oracle'&&!e.inverted&&e.hp<=e.max*.25){
  e.inverted=true;
  hint(s,'육화 · 상하 시야 반전',2.6);
 }
}

export function tick(s,e,dt){
 switch(e.kind){
  case 'oracle':
   e.swapCD=Math.max(0,(e.swapCD||0)-dt);
   if(e.exchange>0&&(e.exchange-=dt)<=0)exchange(s,e);
   break;
  case 'weaver':
   e.y=Math.min(e.y+dt*2,1.18+.52*Math.sin(s.t*1.74));
   snowfall(s,e,dt);break;
  case 'revenant': thrust(s,e,dt);break;
  case 'censor': conjure(s,e,dt);break;
 }
}
