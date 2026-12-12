import {chooseAttack} from './tactics.js?v=cast3';
export const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export const norm=(x,z)=>Math.hypot(x,z)||.00001;
const around=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),TAU=Math.PI*2;
export const modes=['쉬움','보통','어려움','지옥'];
// Shared world-space scale for the gallery, animation rigs and hit volumes.
export const heights=Object.freeze({
 player:1.88,rusher:1.91,guard:1.93,machinegun:2.04,piercer:2.08,mortar:2.01,drone:1.67,
 shield:2,turret:2.26,mortarTurret:2.35,breaker:2.6,hunter:2.53,oracle:2.56,
 revenant:2.7,proxy:2.57,warden:2.72,furnace:2.68,weaver:2.66,censor:2.66,echo:1.88,
 mutant:2.85,heavy:2.05
});
const durability={guard:3,rusher:2,shield:5,heavy:6,machinegun:4,piercer:3,mortar:3,drone:1,turret:8,mortarTurret:7};
// One authored vanguard per combat room. On smaller difficulties the supporting
// ranks are removed first; reinforcements never duplicate a stationary tower.
const formations=[
 [
  ['guard','rusher','guard'],['rusher','machinegun','guard'],['shield','guard','drone','rusher'],null,
  ['mortar','guard','rusher'],['piercer','drone','guard'],['turret','shield','rusher','guard']
 ],[
  ['heavy','mortar','guard','rusher'],null,['mortarTurret','rusher','shield','guard'],null,
  ['piercer','guard','machinegun','drone'],['drone','shield','mortar','guard'],['turret','heavy','rusher','drone']
 ],[
  ['machinegun','drone','shield','guard'],['piercer','rusher','mortar','guard'],['mortarTurret','shield','drone','guard'],null,
  ['turret','drone','piercer','guard'],['heavy','machinegun','shield','rusher'],['mortar','piercer','drone','shield']
 ],[
  ['turret','drone','machinegun','rusher'],['mortarTurret','guard','piercer','shield'],['rusher','heavy','mortar','guard'],null,
  ['shield','drone','machinegun','rusher'],['heavy','rusher','piercer','guard'],['turret','mortar','shield','drone']
 ],[
  ['mortarTurret','heavy','guard','drone'],['rusher','machinegun','piercer','guard'],['turret','guard','mortar','rusher'],null,
  ['drone','piercer','rusher','shield'],['mortarTurret','drone','machinegun','guard'],['heavy','rusher','shield','piercer']
 ]
];
const fixed=kind=>kind==='turret'||kind==='mortarTurret';
const layouts=[
 [[-6,3,4,2,1.3],[6,-3,4,2,1.3],[-8,-9,3,4,2.6],[8,9,3,3,2.2]],
 [[-4,7,2,5,2.6],[5,-7,2,6,2.3],[5,3,4,2,1.1],[-6,-4,5,2,1.3],[1,-1,2,3,1.1]],
 [[-7,0,2,12,2.4],[7,0,2,12,2.4],[-2,-4,5,2,1.4],[2,5,5,2,1.4],[-10,7,2,2,1],[10,-7,2,2,1]],
 [[-8,-6,2.5,2.5,1.6],[8,-6,2.5,2.5,1.6],[-8,6,2.5,2.5,1.6],[8,6,2.5,2.5,1.6]],
 [[-8,7,3,2,1.3],[-5,6,3,4,2.4],[-1,0,7,2,1.6],[7,2,2.5,5,2.7],[6,-7,5,2,1.3],[-7,-6,2,6,2.7]],
 [[-3,8,6,1.7,1.1],[6,4,5,1.8,1.5],[-6,0,6,2,2.6],[3,-4,5,2,2.3],[-4,-8,3,2,1.4],[10,-9,2,2,3]],
 [[-6,6,2,2,3],[0,3,2,2,1.4],[6,6,2,2,3],[-6,-5,2,2,3],[0,-4,2,2,2.1],[6,-5,2,2,3],[10,0,2,4,1.25],[-10,0,2,4,1.25]],
 [[-9,1,2,5,1.4],[9,-1,2,5,1.4]]
];
const within=(x,z,b,r)=>Math.abs(x-b.x)<b.w*.5+r&&Math.abs(z-b.z)<b.d*.5+r;
export function layout(index){
 let act=Math.floor(index/8),n=index%8,wide=13+(act+n)%3,long=16+act+(n%3);
 const boxes=layouts[n].map(([x,z,w,d,h],i)=>({x:x*(act%2?-1:1)*(1+.025*act),z:z*(act===2||act===3?-1:1)+(i%2?-.4:.4)*act,w,d,h}));
 if(n!==7&&n!==3&&act>1)boxes.push({x:act===3?5:-5,z:-long+3,w:3,d:2,h:1.4});
 if(index===9)boxes.splice(0,boxes.length,...[-1,0,1].map((k,i)=>({x:0,z:-k*8,w:4,d:5.6,h:1.1+.6*i,train:i+1})));
 return {wide,long,boxes};
}
// Segment vs vertical cover and actors. Direction is normalized, distance in world metres.
function clip(a,d,b,limit,expand=0){
 let lo=0,hi=limit;
 for(const k of ['x','y','z']){
  const p=k==='y'?0:b[k]-b[k==='x'?'w':'d']*.5-expand,q=k==='y'?b.h:b[k]+b[k==='x'?'w':'d']*.5+expand;
  if(Math.abs(d[k])<1e-8){if(a[k]<p||a[k]>q)return Infinity;continue}
  const t=(p-a[k])/d[k],u=(q-a[k])/d[k];lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));if(lo>hi)return Infinity;
 }return lo;
}
export function blockRay(a,d,boxes,limit=80,expand=0){
 let best=limit;for(const b of boxes)best=Math.min(best,clip(a,d,b,best,expand));return best
}
function rayTo(a,b){const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,l=Math.hypot(x,y,z)||.0001;return {x:x/l,y:y/l,z:z/l,l}}
const point=(a,d,t)=>({x:a.x+d.x*t,y:a.y+d.y*t,z:a.z+d.z*t});
export function look(p){return {x:-Math.sin(p.yaw)*Math.cos(p.pitch),z:-Math.cos(p.yaw)*Math.cos(p.pitch),y:Math.sin(p.pitch)}}
export class Battle{
 constructor(index,act,diff,emit=()=>{}){
  Object.assign(this,layout(index));this.index=index;this.act=act;this.diff=diff;this.emit=emit;this.t=0;
  this.foes=[];this.rounds=[];this.zones=[];this.heals=[];this.done=false;this.clear=false;this.trains=index===9;
  this.player={x:0,z:this.long-3,y:0,h:heights.player,r:.35,vx:0,vz:0,vy:0,yaw:0,pitch:0,ground:true,jumps:2,hp:5,ammo:6,iframes:1,fire:0,reload:0,slash:0,slashCD:0,burst:0,dash:0,dashCD:0,step:0,combo:0};
  const n=index%8,s=Math.floor(index/8),boss=n===3?act.mid:n===7?act.boss:null;
  this.boss=boss;this.ready=boss?3.8:index===0?2.3:1.3;this.gate={x:0,z:-this.long+1.9};
  const spots=[[0,-4],[-5,-7],[5,-9],[-9,2],[9,0],[2,-11],[-4,-12],[8,-11],[-8,-11]];
  const count=boss?1:this.trains?0:Math.ceil((index===0?3:4+Math.floor((s+n)/2))*[.55,.78,1,1][diff]);
  const vanguard=formations[s][n];
  const support=vanguard?.filter(k=>['rusher','guard','drone','shield'].includes(k));
  for(let i=0;i<count;i++){
   const kind=boss||vanguard[i]||support[(index+i)%support.length];
   const [x,z]=spots[i],anchored=fixed(kind);
   const pos=anchored?this.free(index%3===0?-4:4,z,.82,heights[kind]*.63):this.free(x,z,.63);
   const hp=boss?Math.ceil((n===3?21+s*3:30+s*5)*[.5,.72,1,1.12][diff]):durability[kind];
   this.foes.push({...pos,kind,y:kind==='drone'?1.2:0,h:heights[kind],boss:!!boss,phase:false,anchored,r:anchored?.62:boss?.57:.41,hp,max:hp,dir:Math.PI,cycle:0,side:i%2?1:-1,
    cool:.65+i*.41,action:null,hurt:0,stun:0,dead:0,speed:0,flash:0,dash:0,id:i,guard:kind==='shield'?2:0})
  }
  this.tower=this.foes.find(e=>e.anchored);
  if(this.tower){
   const {x,z,r,h}=this.tower;
   this.towerBounds={x,z,w:2*r,d:2*r,h};
  }
  if(!this.trains){for(const side of [-1,1])this.heals.push({...this.free((this.wide-2)*side,side*7,.5),used:false})}
  this.total=count;this.scored=0;this.coupler={x:0,y:3,z:-9};this.boarded=false;
 }
 free(x,z,r,sight=0){
  let fallback;
  for(let k=0;k<240;k++){
   const a=k*2.4,l=.55*Math.sqrt(k),p={x:clamp(x+Math.cos(a)*l,-this.wide+1,this.wide-1),z:clamp(z+Math.sin(a)*l,-this.long+2,this.long-2)};
   if(this.boxes.some(b=>within(p.x,p.z,b,r))||this.foes.some(e=>around(e,p)<=1.65))continue;
   if(sight){
    // A static tower needs a usable opening lane: unlike walkers it cannot relocate.
    fallback??=p;
    const o={...p,y:sight},v=rayTo(o,this.eye);
    if(blockRay(o,v,this.boxes,v.l,.08)<v.l||v.l>=25)continue;
   }
   return p
  }return fallback||{x:0,z:-this.long+2}
 }
 get eye(){const p=this.player;return{x:p.x,y:p.y+1.6,z:p.z}}
 move(p,dx,dz){
  if(p.anchored)return;
  const r=p.r;
  for(const [k,v,bound] of [['x',dx,this.wide],['z',dz,this.long]]){
   if(!v)continue;
   const old=p[k];p[k]=clamp(old+v,-bound+r+.32,bound-r-(k==='z'&&v<0?.95:.32));
   for(const b of this.boxes)if((p.kind==='drone'||p.y<b.h-.02)&&within(p.x,p.z,b,r)){
    const side=(k==='x'?b.w:b.d)/2+r;
    p[k]=old<b[k]?b[k]-side-.001:b[k]+side+.001;
   }
   const tower=this.tower;
   if(tower?.hp>0&&around(tower,p)<tower.r+r)p[k]=old;
  }
 }
 hit(e,n){
  if(e.hp<=0)return;e.hp=Math.max(0,e.hp-n);e.hurt=.17;e.stun=Math.max(e.stun,e.boss?.045:.21);
  this.emit('hit',{x:e.x,y:e.y+e.h*.65,z:e.z},e.hp===0?0xffbc56:0x81f7ff);
  if(e.hp===0){e.action=null;e.salvo=null;e.speed=0;this.scored++;this.emit('kill',{x:e.x,y:e.y+e.h*.5,z:e.z},0xff6542)}
  else if(e.boss&&!e.phase&&e.hp<=e.max*.5){
   e.phase=true;
   if(e.kind==='proxy'){
    // Replace the old attack and its unspent markers, not the encounter, HP or score.
    Object.assign(e,{h:heights.mutant,action:null,cycle:0,cool:.36,stun:.72,speed:0,flash:.55});
    this.zones=this.zones.filter(z=>z.owner!==e||z.active);
    this.tip='대역-13 변이   ·   돌진에 대비하세요';this.tipUntil=this.t+1.8;
    this.emit('impact',{x:e.x,y:1.7,z:e.z},0x86ffc0)
   }
  }
 }
 hurt(n,from){
  const p=this.player;if(p.iframes>0||p.dash>0||p.hp<=0||this.clear)return;
  p.hp=Math.max(0,p.hp-n);p.iframes=1.12;this.emit('hurt',from);
 }
 reload(){const p=this.player;if(p.ammo<6&&!p.reload&&!p.slash){p.reload=1.23;this.emit('reload')}}
 action(id){
  const p=this.player;if(this.done||p.hp<=0)return;
  if(this.boss&&this.ready>0){if(id==='jump')this.ready=0;return}
  if(id==='jump'&&p.jumps>0){p.vy=7.65;p.ground=false;p.jumps--;this.emit('jump')}
  if(id==='dash'&&p.dashCD<=0){
   const l=norm(p.vx,p.vz);p.dx=l>.01?p.vx/l:-Math.sin(p.yaw);p.dz=l>.01?p.vz/l:-Math.cos(p.yaw);
   p.dash=.18;p.dashCD=1.24;this.emit('dash')
  }
  if(id==='reload')this.reload();
  if(id==='pulse'&&p.burst<=0){
   p.burst=5;p.iframes=Math.max(.36,p.iframes);this.rounds=this.rounds.filter(a=>around(a,p)>9);
   for(const e of this.foes)if(e.hp>0&&around(e,p)<5.5){e.stun=.45;this.hit(e,1)}
   this.emit('burst',p,0x64fff5)
  }
  if(id==='slice'&&p.slashCD<=0){
   p.slash=.37;p.slashCD=.46;p.reload=0;this.emit('slash');
   const eye=this.eye,d=look(p);
   for(const e of this.foes){
    const v=rayTo(eye,{x:e.x,y:e.y+e.h*.63,z:e.z});
    if(e.hp>0&&v.l<3.35+e.r&&(v.x*d.x+v.y*d.y+v.z*d.z>.235||v.l<1.2)&&blockRay(eye,v,this.boxes)>=v.l-.18){
     e.guard=0;this.hit(e,4);if(!p.ground)p.jumps=Math.max(1,p.jumps)
    }
   }
   if(this.trains&&this.boarded&&around(this.coupler,p)<2.8&&p.y>=1.9&&d.z<-.1){this.trains=false;this.emit('hit',this.coupler,0xffcc60)}
   this.parry()
  }
  if(id==='fire'&&!p.fire&&!p.reload&&!p.slash){
   if(!p.ammo){this.reload();return}p.fire=.39;p.ammo--;this.emit('fire');
   const a=this.eye,d=look(p);let best=blockRay(a,d,this.boxes,48),target=null,head=false;
   for(const e of this.foes)if(e.hp>0){
    const o={x:e.x-a.x,z:e.z-a.z},t=(o.x*d.x+o.z*d.z)/Math.max(.0001,d.x*d.x+d.z*d.z);
    if(t<0||t>best+.08)continue;
    const y=a.y+d.y*t-e.y,margin=Math.min(.32,.04+t*.014);
    if(Math.hypot(o.x-d.x*t,o.z-d.z*t)<e.r+margin&&y>-.05&&y<e.h+margin){
     target=e;best=t;head=y>e.h*.79
    }
   }
   if(target){
    const e=target;
    if(e.guard>0||e.action?.type==='guard'){
     e.guard=Math.max(0,e.guard-1);this.emit('parry',point(a,d,best),0xf8ca4e);
     if(e.kind==='hunter'){
      // One return per mirrored stance. The shield then drops for a short opening.
      this.shoot(e,{...e.action,count:1,speed:11,goal:a});e.action=null;e.cool=1.15;e.flash=.22;
      this.tip='반사장 해제   ·   지금 반격하세요';this.tipUntil=this.t+1
     }
    }
    else this.hit(e,(head?3:2)+(best<6?1:0))
   }
   this.emit('trace',point(a,d,best),0x92faff);p.pitch=clamp(p.pitch+.012,-1.23,1.23);
   if(!p.ground){p.vx-=d.x*3;p.vz-=d.z*3;p.vy-=d.y*3}
  }
 }
 parry(){
  const p=this.player,d=look(p);
  this.rounds=this.rounds.filter(b=>{
   if(around(b,p)<2.9&&Math.abs(b.y-p.y-1.25)<1.65&&(b.x-p.x)*d.x+(b.z-p.z)*d.z>-.28){this.emit('parry',b,0x89fff9);return false}return true
  })
 }
 // Grid field around tall cover keeps guards from running indefinitely into a crate.
 path(){
  const p=this.player,W=this.wide*2+1,H=this.long*2+1,a=new Int16Array(W*H).fill(-1),q=[];
  const key=(x,z)=>Math.round(x+this.wide)+Math.round(z+this.long)*W;
  const start=key(p.x,p.z);q.push(start);a[start]=0;
  for(let i=0;i<q.length;i++){const k=q[i];
   for(const j of [k-W,k+W,k+1,k-1]){
    const x=j%W-this.wide,z=Math.floor(j/W)-this.long;
    if(a[j]!==-1||Math.abs(x)>=this.wide||Math.abs(z)>=this.long||this.boxes.some(b=>within(x,z,b,.64))||
       (this.tower?.hp>0&&Math.hypot(this.tower.x-x,this.tower.z-z)<1.1))continue;
    a[j]=a[k]+1;q.push(j)
   }
  }
  this.way=e=>{
   const pos=key(e.x,e.z);let j=pos,score=Infinity;
   for(const k of [pos-W,pos+W,pos-1,pos+1,pos-W+1,pos+W+1,pos-W-1,pos+W-1]){
    if(a[k]<0||a[k]===undefined)continue;
    const x=k%W-this.wide,z=Math.floor(k/W)-this.long,dist=a[k]+.48*norm(x-e.x,z-e.z);
    if(dist<score){score=dist;j=k}
   }
   return {x:j%W-this.wide,z:Math.floor(j/W)-this.long}
  }
 }
 prepare(e,dist){
  const a=chooseAttack(e.kind,e.cycle++,e.phase,dist),p=this.player;
  a.windup*=this.diff===0?1.32:this.diff===3?.86:1;a.left=a.windup;
  a.goal={x:p.x,y:p.y+1.05,z:p.z};a.origin={x:e.x,y:e.y+e.h*.68,z:e.z};
  a.dir=rayTo(a.origin,a.goal);a.end=point(a.origin,a.dir,blockRay(a.origin,a.dir,this.boxes,Math.min(55,a.dir.l+4)));
  if(['meteor','gas'].includes(a.type))for(let i=0;i<a.count;i++){
   const k=TAU*i/a.count+e.cycle,r=i?2.6+i*.23:0;
   let x=p.x,z=p.z;
   for(let j=0;i&&j<16;j++){
    const angle=k+TAU*j/16;
    x=p.x+Math.cos(angle)*r;z=p.z+Math.sin(angle)*r;
    if(Math.abs(x)<this.wide-1&&Math.abs(z)<this.long-1&&!this.boxes.some(b=>within(x,z,b,.25))&&
       !this.zones.some(b=>Math.hypot(b.x-x,b.z-z)<1.75))break;
    x=p.x;z=p.z
   }
   this.zones.push({x,z,r:1.65,life:a.windup+i*.15,gas:a.type==='gas',active:false,color:a.color,owner:e})
  }
  e.action=a;
 }
 release(e){
  const p=this.player,a=e.action;e.action=null;e.cool=a.cooldown*(this.diff===0?1.32:this.diff===3?.77:1);
  e.flash=.22;this.emit('enemy',a.origin,a.color);
  if(a.type==='meteor'||a.type==='gas')return;
  if(a.type==='dash'){
   const n=norm(a.goal.x-e.x,a.goal.z-e.z);e.dx=(a.goal.x-e.x)/n;e.dz=(a.goal.z-e.z)/n;
   e.dash=Math.min(.82,(n+1.7)/a.speed);e.dashSpeed=a.speed;e.impacted=false;return
  }
  if(a.type==='beam'){
   this.emit('beam',a.origin,a.color,a.end);
   const v=rayTo(a.origin,a.end),q={x:p.x,y:p.y+1,z:p.z};
   const k=clamp((q.x-a.origin.x)*v.x+(q.y-a.origin.y)*v.y+(q.z-a.origin.z)*v.z,0,v.l),h=point(a.origin,v,k);
   if(Math.hypot(q.x-h.x,q.y-h.y,q.z-h.z)<.93)this.hurt(a.damage,e);
   return
  }
  if(a.type==='blink'){const to=this.free(p.x+e.side*6,p.z-4,.7);e.x=to.x;e.z=to.z;e.side*=-1;this.emit('kill',{...to,y:1},a.color)}
  if(e.kind==='machinegun'){
   // Track the player between shots instead of releasing a single four-wide fan.
   e.salvo={...a,count:1,left:.15,remaining:a.count-1};this.shoot(e,e.salvo)
  }else this.shoot(e,a)
 }
 shoot(e,a){
  const origin={x:e.x,y:e.y+e.h*.66,z:e.z},v=rayTo(origin,a.goal),speed=a.speed*[.73,.88,1,1.12][this.diff];
  for(let i=0;i<a.count;i++){
   const angle=a.type==='ring'?i/a.count*TAU:a.count===1?0:(i/(a.count-1)-.5)*a.spread;
   const vx=v.x*Math.cos(angle)-v.z*Math.sin(angle),vz=v.z*Math.cos(angle)+v.x*Math.sin(angle);
   const lane=e.kind==='turret'?(i-(a.count-1)/2)*.79:0;
   this.rounds.push({x:origin.x+lane*v.z,y:origin.y,z:origin.z-lane*v.x,vx:vx*speed,vz:vz*speed,vy:v.y*speed,color:a.color,life:5,damage:a.damage})
  }
 }
 enemy(e,dt){
  const p=this.player;e.hurt=Math.max(0,e.hurt-dt);e.flash=Math.max(0,e.flash-dt);
  if(e.hp<=0){e.dead=Math.min(1,e.dead+dt*2.2);return}
  if(e.kind==='drone')e.y=1.2+.36*Math.sin(this.t*1.87+e.id);
  const dx=p.x-e.x,dz=p.z-e.z,dist=norm(dx,dz);
  if(!e.dash)e.dir=Math.atan2(-dx,-dz);
  if(this.ready>0)return;
  if(e.stun>0){e.stun-=dt;return}
  if(e.salvo){
   const a=e.salvo;
   if((a.left-=dt)<=0){
    a.goal={x:p.x,y:p.y+1.05,z:p.z};e.flash=.13;this.shoot(e,a);
    this.emit('enemy',a.origin,a.color);a.left+=.15;
    if(--a.remaining===0)e.salvo=null
   }
   return
  }
  if(e.dash>0){
   e.dash=Math.max(0,e.dash-dt);this.move(e,e.dx*e.dashSpeed*dt,e.dz*e.dashSpeed*dt);
   if(!e.impacted&&dist<1.48&&p.y<1.4){this.hurt(1,e);e.impacted=true}
   e.speed=1;return
  }
  if(e.action){e.speed=0;e.action.left-=dt;if(e.action.left<=0)this.release(e);return}
  const o={x:e.x,y:e.y+e.h*.63,z:e.z},v=rayTo(o,this.eye),blocked=blockRay(o,v,this.boxes,v.l,.06)<v.l;
  if(e.anchored){
   // The fixed unit can turn but cannot walk away from its base, even if crowded.
   if((e.cool-=dt)<=0&&!blocked&&dist<25)this.prepare(e,dist);
   return
  }
  const close=e.kind==='rusher'||e.kind==='revenant'||e.kind==='echo'||(e.kind==='proxy'&&e.phase);
  const prefer=close?2.6:e.boss?6.5:e.kind==='piercer'||e.kind==='mortar'?12:7.5;
  // The optic can see over low cover even when the chassis needs to walk around it.
  const approach=dist-prefer,feet={x:e.x,y:.1,z:e.z},dir={x:dx/dist,y:0,z:dz/dist};
  const detour=blocked||(approach>1&&(blockRay(feet,dir,this.boxes,approach,e.r+.06)<approach||
   (this.tower?.hp>0&&clip(feet,dir,this.towerBounds,approach,e.r+.06)<approach)));
  const goal=detour&&this.way?this.way(e):p;
  const l=norm(goal.x-e.x,goal.z-e.z),forward=blocked||dist>prefer+1?1:dist<prefer-1?-.6:0;
  const sx=(goal.x-e.x)/l,sz=(goal.z-e.z)/l,side=detour?0:e.side*(e.boss?.73:e.kind==='drone'?.86:.35)*Math.sin(this.t*1.45+e.id);
  const speed=(close?4.3:e.boss?3.3:e.kind==='drone'?3.5:2.25)*(this.diff===0?.72:1);
  this.move(e,(sx*forward+sz*side)*speed*dt,(sz*forward-sx*side)*speed*dt);e.speed=Math.min(1,Math.abs(forward)+Math.abs(side));
  if((e.cool-=dt)<=0&&!blocked&&dist<(close?12:22))this.prepare(e,dist);
 }
 step(dt,input){
  if(this.done||this.player.hp<=0)return;
  this.t+=dt;const p=this.player;this.ready=Math.max(0,this.ready-dt);
  for(const k of ['fire','slash','slashCD','burst','dash','dashCD','iframes','step'])p[k]=Math.max(0,p[k]-dt);
  if(p.reload){p.reload=Math.max(0,p.reload-dt);if(!p.reload)p.ammo=6}
  if(input.fire)this.action('fire');if(input.slice)this.action('slice');
  if(!p.ammo&&!p.fire&&!p.reload&&!p.slash)this.reload();
  if(this.trains){
   for(const b of this.boxes){const prev=b.x;
    b.x=Math.sin(this.t*.68+b.train*1.8)*1.75;
    if(Math.abs(p.y-b.h)<.02&&Math.abs(p.x-prev)<b.w/2+.35&&Math.abs(p.z-b.z)<b.d/2+.35){p.x+=b.x-prev;this.boarded=true}
   }
   this.coupler.x=this.boxes[2].x;
  }
  if(!(this.boss&&this.ready>0)){
   const f=input.forward||0,s=input.right||0,n=Math.max(1,Math.hypot(f,s)),x=(Math.cos(p.yaw)*s-Math.sin(p.yaw)*f)/n,z=(-Math.cos(p.yaw)*f-Math.sin(p.yaw)*s)/n;
   const k=1-Math.exp(-(p.ground?18:6)*dt);p.vx+=(x*6.5-p.vx)*k;p.vz+=(z*6.5-p.vz)*k;
   this.move(p,(p.dash?p.dx*23:p.vx)*dt,(p.dash?p.dz*23:p.vz)*dt);
   const old=p.y;p.vy-=18*dt;p.y+=p.vy*dt;let floor=0;
   for(const b of this.boxes)if(within(p.x,p.z,b,p.r-.005)&&old>=b.h-.025)floor=Math.max(floor,b.h);
   p.ground=p.y<=floor&&p.vy<=0;
   if(p.ground){p.y=floor;p.vy=0;p.jumps=2;if(!p.step&&Math.hypot(p.vx,p.vz)>1){this.emit('step');p.step=.31}}
   if(p.slash>.06)this.parry()
  }
  if(!this.clear&&!this.trains&&(!this.way||this.t>this.navTime)){this.path();this.navTime=this.t+.45}
  for(const e of this.foes){
   this.enemy(e,dt);if(e.hp<=0||e.anchored)continue;
   for(const b of [p,...this.foes]){
    if(b===e||b.hp<=0||b.y>e.h)continue;
    const k=norm(e.x-b.x,e.z-b.z),d=e.r+b.r+.1-k;
    if(d>0)this.move(e,(e.x-b.x)/k*d*.58,(e.z-b.z)/k*d*.58)
   }
  }
  this.rounds=this.rounds.filter(b=>{
   b.life-=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
   if(b.life<=0||b.y<0||Math.abs(b.x)>this.wide||Math.abs(b.z)>this.long||this.boxes.some(o=>o.h>=b.y&&within(b.x,b.z,o,.075)))return false;
   if(around(p,b)<.48&&b.y>p.y-.08&&b.y<p.y+p.h+.12){this.hurt(b.damage,b);return false}return true
  });
  this.zones=this.zones.filter(z=>{
   if(!z.active&&z.owner.hp<=0)return false;
   if((z.life-=dt)<=0&&!z.active){z.active=true;z.life=z.gas?3:.27;this.emit('impact',{x:z.x,y:.3,z:z.z},z.color)}
   if(z.active&&around(z,p)<z.r&&p.y<(z.gas?1.7:1.1))this.hurt(1,z);return z.life>0
  });
  if(p.hp<=0)return;
  for(const h of this.heals)if(!h.used&&p.hp<5&&around(p,h)<1.2&&p.y<1.25){p.hp++;h.used=true;this.emit('heal',h,0x45ffbb)}
  if(!this.clear&&!this.trains&&this.foes.every(e=>!e.hp)){
   this.clear=true;this.rounds=[];this.zones=[];this.emit('clear')
  }
  if(this.clear&&around(p,this.gate)<2.25)this.done=true;
 }
}
