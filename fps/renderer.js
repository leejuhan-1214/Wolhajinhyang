import * as T from './vendor/three.module.js';
import {makeSky,makeStage,glow} from './scenery.js?v=cast3';
import {mount,loadCast} from './cast.js?v=cast3';
import {createOperative} from './operative.js';
import {createHostile} from './hostiles.js';
import {createViewmodel} from './viewmodel.js?v=skills4';
import {clamp,blockRay,look} from './battle.js?v=skills4';
import {stages} from './campaign.js?v=cast3';
const PI=Math.PI,vec=(...v)=>new T.Vector3(...v);
const modelFor=k=>mount(k,()=>k==='echo'||k==='player'?createOperative(k==='echo'):createHostile(k));
const actorHeight=(k,m)=>k==='player'||k==='echo'?1.88:m.height||2.5;
const box=new T.BoxGeometry(),ball=new T.IcosahedronGeometry(1,1),loop=new T.RingGeometry(.93,1,48),disk=new T.CircleGeometry(1,32);
const lit=new Map();
const plate=new T.CylinderGeometry(1,.73,.33,6),crystal=new T.OctahedronGeometry(1),
      collar=new T.RingGeometry(.875,1,6),crescent=new T.RingGeometry(.83,1,20,1,-1.26,2.52);
function basic(color,alpha=1){
 const key=color+':'+alpha;if(!lit.has(key))lit.set(key,new T.MeshBasicMaterial({color,opacity:alpha,side:T.DoubleSide,transparent:alpha<1,depthWrite:alpha===1}));
 return lit.get(key);
}
function shadow(scale=1){
 const g=new T.Group();
 for(const [r,o] of [[1,.15],[.8,.19],[.56,.29],[.4,.35]]){
  const m=new T.Mesh(disk,basic(0x000308,o));m.rotation.x=-PI/2;m.scale.set(r*.66*scale,r*.4*scale,1);m.position.y=.017+.003*r;g.add(m)
 }return g;
}
function shine(scene){
 const hemi=new T.HemisphereLight(0xc3e5ff,0x776778,1.65);scene.add(hemi);
 const key=new T.DirectionalLight(0xffecdb,2.28);key.position.set(-4,7,3);scene.add(key);
 const rim=new T.DirectionalLight(0x69dfff,2.72);rim.position.set(1,3,-4);scene.add(rim);
 const red=new T.DirectionalLight(0xff5640,1.1);red.position.set(4,.3,1);scene.add(red);
 return {hemi,key,rim,red}
}
export function buildRenderer(quality=1){
 const canvas=document.getElementById('world'),fx=document.getElementById('fx'),c=fx.getContext('2d');
 const gl=new T.WebGLRenderer({canvas,antialias:!matchMedia('(pointer:coarse)').matches,powerPreference:'high-performance',alpha:false});
 gl.autoClear=false;gl.outputColorSpace=T.SRGBColorSpace;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.035,185),lights=shine(scene);
 scene.add(cam);scene.background=new T.Color(0x071724);scene.fog=new T.FogExp2(0x224159,.032);
 const vmScene=new T.Scene(),vCam=new T.PerspectiveCamera(68,1,.035,4),vm=createViewmodel();shine(vmScene);vmScene.add(vCam);vCam.add(vm.root);
 const sky=makeSky(scene),effects=new T.Group();scene.add(effects);
 let w,h,A,stage,featured,featureShadow,preview=false,photoH=1.88,clock=0,combat=null;
 let rigs=[],aids=[],boxes=[],particles=[],traces=[],decals=[],pools=new Map(),feedback={};
 let pink=new T.PointLight(0xff3422,4,5);scene.add(pink);
 const hudV=vec(),point=vec(),aim=vec();
 function resize(q=quality){
  quality=q;w=innerWidth;h=innerHeight;A=w/h;
  const ratio=Math.min(devicePixelRatio,Math.sqrt(2200000/(w*h)))*q;
  gl.setPixelRatio(ratio);gl.setSize(w,h,false);
  fx.width=w;fx.height=h;cam.aspect=vCam.aspect=A;cam.updateProjectionMatrix();vCam.updateProjectionMatrix();
 }
 resize();window.addEventListener('resize',()=>resize());
 function clean(){
  if(stage)stage.dispose();
  featured?.dispose();featureShadow?.removeFromParent();featured=null;
  for(const a of rigs){a.rig.dispose();a.shadow.removeFromParent()}
  for(const a of aids)a.removeFromParent();
  rigs=[];aids=[];decals=[];particles=[];traces=[];feedback={};combat=null;
  for(const pool of pools.values())for(const o of pool.items)o.visible=false
 }
 function select(kind){
  featured?.dispose();featureShadow?.removeFromParent();
  featured=modelFor(kind);photoH=actorHeight(kind,featured);featureShadow=shadow(photoH*.68);
  scene.add(featured.root,featureShadow);
  return featured.ready
 }
 function lobby(){
  clean();stage=makeStage(0,0,stages[0],[],9,5,true);scene.add(stage.root);select('player');
  scene.fog.color.setHex(0x173448);scene.fog.density=.04;lights.rim.color.setHex(0x86ebff);
  return featured.ready
 }
 function portrait(dt,v){
  clock+=dt;
  const small=A<1,view=v.viewer;
  const z=3.5,scale=(small?(view?.59:.64):view?.75:.83)*v.zoom;
  cam.fov=36;cam.position.set(0,1.09,z);cam.rotation.set(view?-.087:-.049,0,0);
  const frame=2*z*Math.tan(PI/10);
  const finalH=frame*scale;
  const x=frame*A*(small?(view?.05:.125):.187)+v.mx*.038;
  const y=small?view?.32:.08:0;
  featured.root.scale.setScalar(finalH/photoH);
  featured.root.position.set(x,y,0);featureShadow.position.set(x,y,0);
  featured.root.rotation.y=v.turn+(view?0:Math.sin(clock*.43)*.05+v.mx*.12);
  pink.position.set(x+1.4,.7,-.5);
  const fire=v.pose==='attack'&&clock%3,move=v.pose==='run';
  featured.update(dt,{time:clock,speed:move?.94:0,shoot:fire&&fire<1.2?Math.max(0,1-(fire%.4)*3.5):0,slash:fire>1.6&&fire<2.3?(fire-1.6)/.7:0,aim:0,hurt:0,dead:0,strafe:0,phase:0});
  cam.updateProjectionMatrix();sky(dt,cam,true,A,0);draw(false)
 }
 function attach(e){
  const rig=modelFor(e.kind),shade=shadow(e.boss?1.48:1);scene.add(rig.root,shade);
  rigs.push({e,rig,shadow:shade,kind:e.kind})
 }
 function play(world){
  clean();combat=world;const a=Math.floor(world.index/8);
  scene.fog.color.setHex([0x25465a,0x482729,0x35294c,0x342134,0x16373b][a]);scene.fog.density=.027;
  lights.rim.color.setHex(world.act.color);pink.position.set(-6,3,-4);
  stage=makeStage(world.index,world.index%8,world.act,world.boxes,world.wide,world.long);scene.add(stage.root);
  for(const e of world.foes)attach(e);
  for(const health of world.heals){
   const g=new T.Group();scene.add(g);aids.push(g);
   for(const s of [0,1]){const mesh=new T.Mesh(box,basic(0x74ffc1));mesh.scale.set(.125,.49,.12);mesh.rotation.z=s*PI/2;g.add(mesh)}
   g.add(glow(0x3affbc,1.4,1.4,.35));g.position.set(health.x,1,health.z)
  }
  const pending=rigs.map(r=>r.rig.ready);
  if(world.boss==='proxy')pending.push(loadCast('mutant').catch(()=>{}));
  return Promise.all(pending)
 }
 function primitive(name,g,mat){
  if(!pools.has(name))pools.set(name,{i:0,items:[]});
  const p=pools.get(name);
  if(!p.items[p.i]){const m=new T.Mesh(g,mat);effects.add(m);p.items.push(m)}
  const m=p.items[p.i++];m.visible=true;m.material=mat;return m
 }
 function beam(a,b,tint,r,opacity){
  const m=primitive('line',box,basic(tint,opacity)),l=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
  m.position.set((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);m.scale.set(r,r,l);m.lookAt(b.x,b.y,b.z)
 }
 function circle(x,y,z,r,color,fill=false){
  const m=primitive(fill?'disk':'ring',fill?disk:loop,basic(color,fill?.24:.9));m.position.set(x,y,z);m.scale.setScalar(r);m.rotation.x=-PI/2
 }
 function orb(a,r,tint,opacity=1,shape=ball){
  const m=primitive('orb'+shape.id,shape,basic(tint,opacity));
  m.position.copy(a);m.scale.setScalar(r);m.rotation.set(0,0,0);return m
 }
 function halo(a,r,tint,angle=0,shape=loop,alpha=.85){
  const m=orb(a,r,tint,alpha,shape);
  m.quaternion.copy(cam.quaternion);m.rotateZ(angle);return m
 }
 function props(e,t){
  if(e.hp<=0)return;
  for(const a of e.panels||[]){
   const h=orb(a,1,0x253548,1,plate);h.scale.set(.23,1.4,.24);h.rotation.z=.25;
   const lamp={x:a.x,y:a.y-.02,z:a.z};
   const v=vec().subVectors(cam.position,lamp).normalize();
   lamp.x+=v.x*.26;lamp.y+=v.y*.26;lamp.z+=v.z*.26;
   halo(lamp,.32,a.color,t*2,collar);
   orb(lamp,.12+a.flash*.19,0xff705c);
   if(e.action?.type==='panels')beam(e.action.origin,lamp,a.color,.016,.45)
  }
  for(const q of e.fins||[]){
   const v=vec().copy(q).lerp(cam.position,.74/Math.max(1.8,cam.position.distanceTo(q)));
   orb(v,q.r,0xffed80,1,crystal).rotation.y=t*4;
   halo(v,q.r*1.65,q.color,-t*2,collar)
  }
  if(e.clasp)orb(e.clasp,e.clasp.r,e.clasp.color,1,crystal);
  if(e.kind==='hunter'||e.kind==='shield'){
   const mirror=e.kind==='hunter',back=mirror&&(e.reflectBreak>0||e.claspBroken);
   const tint=mirror?(back?0xf45b34:0x78faff):e.guard?0xffcd36:0xff4639;
   const offset=back?-.47:mirror?.66:.49;
   const o={x:e.x-offset*Math.sin(e.dir),y:e.y+e.h*.51,z:e.z-offset*Math.cos(e.dir)};
   const r=mirror?1.09:.74;
   for(const geom of [collar,disk]){
    const m=orb(o,r,tint,geom===disk?.12:.74,geom);
    m.rotation.set(0,e.dir,PI/6,'YXZ');m.scale.y*=1.12
   }
  }
  if(e.barrier>0||e.action?.type==='mirror'){
   const o={x:e.x,y:e.y+e.h*.5,z:e.z};
   orb(o,e.h*.62,0x9651ef,.23);
   halo(o,e.h*.62,0xd2a3ff,t,collar)
  }
  if(e.burn>0)for(let i=0;i<6;i++){
   const a=t*4+i*2.4;
   orb({x:e.x+Math.cos(a)*e.r,z:e.z+Math.sin(a)*e.r,y:e.y+.15+(t*2+i*.31)%1.4},.12,i%2?0xff5127:0xffca5d,.9,crystal).scale.y=.24
  }
 }
 function signs(s,t){
  const boss=s.leader;
  if(boss?.icefield)orb({x:0,y:.025,z:0},1,0xc1f2ff,.25,box).scale.set(s.wide*2,.012,s.long*2);
  for(const q of boss?.snow||[])circle(q.x,.034,q.z,q.r,0xc7f6ff,true);
  for(const a of s.fx){
   const k=1-a.life/a.duration,r=a.r;
   if(a.form==='core'){
    orb(a,r,a.color,.72);orb(a,r*.72,0xffb457);halo(a,r*1.26,a.color,t*2,collar)
   }else if(a.form==='ring')circle(a.x,a.y,a.z,r*(.2+.8*k),a.color);
   else if(a.form==='thrust')beam(a,a.end,a.color,.09,.92);
   else{
    const size=r*Math.min(1,.4+4*k);
    halo(a,size,a.color);halo(a,size*.94,a.color,-t*2,collar);
    halo(a,size*.72,a.color,t*3,collar);halo(a,size*.29,0xfff6dc);
    halo(a,size,a.color,t,disk,.13)
   }
  }
 }
 function flash(event,pos,tint,to){
  const t=combat?.t||0;
  if(event==='trace'){
   const v=vec(.21,-.145,-.73).applyQuaternion(cam.quaternion).add(cam.position);
   traces.push({a:v,b:pos,t,tint,life:.085,width:.018})
  }
  if(event==='beam')traces.push({a:pos,b:to,t,tint,life:.32,width:combat?.boss==='warden'?2.12:combat?.boss==='breaker'?1.04:.27});
  if(['hurt','hit','parry','clear','burst','dash'].includes(event))feedback[event]=t;
  if(!['hit','parry','kill','impact','burst','heal'].includes(event)||!pos)return;
  for(let j=0;j<(event==='kill'?32:12);j++){
   const ang=Math.random()*PI*2,spd=1+Math.random()*4;
   particles.push({t,x:pos.x,y:(pos.y||.8),z:pos.z,vx:Math.sin(ang)*spd,vz:Math.cos(ang)*spd,vy:Math.random()*6,tint,life:.16+Math.random()*.37})
  }
 }
 function renderCombat(dt){
  const s=combat,p=s.player,t=s.t;
  for(const pool of pools.values())pool.i=0;
  const speed=Math.min(1,Math.hypot(p.vx,p.vz)/6.5),fire=clamp((p.fire-.16)/.23,0,1);
  cam.fov=68+(p.dash>0?4*Math.sin(p.dash/.18*PI):0);
  cam.position.set(p.x,p.y+1.6+(p.ground?Math.sin(t*13)*.018*speed:0),p.z);
  cam.rotation.set(p.pitch,p.yaw,0,'YXZ');cam.updateProjectionMatrix();cam.updateMatrixWorld();
  sky(dt,cam,false,A,Math.floor(s.index/8));stage.updateTrain?.(t);
  stage.gate.material.color.setHex(s.clear?0x65ffcf:0xff503e);stage.gate.scale.setScalar(1+.045*Math.sin(t*4));
  if(s.trains){
   const m=primitive('coupler',box,basic(0xffc743));m.position.copy(s.coupler);m.scale.set(.34,1.3,.34);circle(m.position.x,2.33,m.position.z,.8,0xffc743)
  }
  if(s.boss==='censor'){
   for(const e of s.foes)if(e.summoned&&e.hp>0&&!rigs.some(slot=>slot.e===e))attach(e);
   rigs=rigs.filter(slot=>{
    if(!slot.e.summoned||slot.e.dead<1)return true;
    slot.rig.dispose();slot.shadow.removeFromParent();return false
   })
  }
  signs(s,t);
  for(const slot of rigs){
   const {e,shadow:sh}=slot;
   if(e.kind==='proxy'&&e.phase&&!e.injecting&&slot.kind!=='mutant'){
    slot.rig.dispose();slot.kind='mutant';slot.rig=modelFor('mutant');scene.add(slot.rig.root)
   }
   const rig=slot.rig;
   rig.root.visible=sh.visible=e.dead<1;if(!rig.root.visible)continue;
   rig.root.position.set(e.x,e.y,e.z);rig.root.rotation.y=e.dir;sh.position.set(e.x,.005,e.z);
   props(e,t);
   const swing=e.barrage||e.sequence||e.action?.type==='wave'||e.injecting;
   rig.update(dt,{time:t+e.id*.6,speed:e.speed,shoot:Math.min(1,e.flash*5),slash:swing?.08+.84*((t*3.88)%1):e.dash>0?.49:e.action?.type==='dash'?.36*(1-e.action.left/e.action.windup):0,hurt:e.hurt/.17,dead:e.dead,aim:Math.atan2(p.y+1.3-e.y-e.h*.7,Math.hypot(p.x-e.x,p.z-e.z)),strafe:e.side,phase:+e.phase,windup:e.action?1-e.action.left/e.action.windup:0});
   if(e.action){
    const a=e.action,progress=1-a.left/a.windup;
    circle(e.x,.035,e.z,e.r+.15+.38*progress,a.type==='guard'?0x6bffff:a.color);
    if(a.type==='beam'||(a.type==='dash'&&e.boss))beam(a.origin,a.end,a.color,.02+progress*.035,.68);
    if(a.width){
     beam(a.origin,a.end,a.color,a.width*2,.12);
     halo(a.origin,1.35-progress*.91,a.color,t*5,collar)
    }
    const offset=e.kind==='turret'?1:.4;
    const m=primitive('glint',ball,basic(a.color));m.position.set(e.x-Math.sin(e.dir)*offset,e.y+e.h*.65,e.z-Math.cos(e.dir)*offset);m.scale.setScalar(.04+progress*(a.width?.45:.19));
    if(e.kind==='turret')halo(m.position,.61-.32*progress,a.color,-t*4,collar)
   }
  }
  for(const a of s.rounds){
   if(a.form==='wave'){
    halo(a,.94,a.color,PI/2+t*.75,crescent);halo(a,.84,0xffffff,PI/2+t*.75,crescent)
   }else if(a.form==='flask'){
    orb(a,.19,a.color,1,crystal).rotation.x=t*6;
    orb({...a,y:a.y+.18},.075,0xeeffef,1,box).scale.y=.19
   }else if(a.form==='debris'){
    const stone=orb(a,.39,a.color);stone.scale.y=.27;stone.rotation.set(t*4,0,t*2)
   }else if(a.form==='fireball'||a.form==='missile'||a.form==='shell'){
    orb(a,.265,a.color,.57);orb(a,.163,0xfff9c1)
   }else orb(a,.142,a.color);
   beam(a,{x:a.x-a.vx*.05,y:a.y-a.vy*.05,z:a.z-a.vz*.05},a.color,.054,.66)
  }
  for(const a of s.zones){
   circle(a.x,.044,a.z,a.r,a.color);circle(a.x,.038,a.z,a.r,a.color,true);
   if(a.active&&a.gas){const m=primitive('cloud',ball,basic(0xadff5e,.22));m.position.set(a.x,.52,a.z);m.scale.set(a.r,1.24,a.r)}
   else if(a.active)beam({...a,y:0},{...a,y:3.4},a.color,.78,.68);
   else if(!a.gas&&!a.shell&&a.y<8){
    if(a.ice)orb(a,.47,a.color,.86,crystal).scale.y=.93;
    else{orb(a,.35,a.color,.74);orb(a,.22,0xffddae)}
    beam(a,{...a,y:a.y+1.23},a.color,.14,.53)
   }
  }
  if(p.burst>1.35)circle(p.x,p.y+.062,p.z,(1.8-p.burst)*20,0x62ffef);
  for(const [i,m] of aids.entries()){m.visible=!s.heals[i].used;m.position.y=.79+Math.sin(t*2+i)*.085;m.rotation.y=t*1.9}
  particles=particles.filter(o=>{
   const k=t-o.t;if(k>o.life)return false;
   const m=primitive('spark',box,basic(o.tint));m.position.set(o.x+k*o.vx,o.y+k*o.vy-k*k*9,o.z+k*o.vz);m.scale.set(.036,.054,.024);m.rotation.set(k*4,k*3,k*7);return true
  });
  traces=traces.filter(tr=>{
   if(t-tr.t>tr.life)return false;
   beam(tr.a,tr.b,tr.tint,tr.width,.84);
   if(tr.width>.5)beam(tr.a,tr.b,0xffefcf,tr.width*.58,.93);
   return true
  });
  for(const pool of pools.values())for(let j=pool.i;j<pool.items.length;j++)pool.items[j].visible=false;
  vm.update(dt,{time:t,speed:p.ground?speed:0,shoot:fire,pitch:p.pitch,strafe:(p.vx*Math.cos(p.yaw)-p.vz*Math.sin(p.yaw))/6.5,slash:p.slash?1-p.slash/.37:0,reload:p.reload?1-p.reload/1.23:0,burst:Math.max(0,(p.burst-1.38)/.42),ammo:p.ammo,aspect:A,flame:s.index>=24});
  draw(true);overlay(s)
 }
 function draw(play){
  c.clearRect(0,0,w,h);gl.clear();gl.render(scene,cam);
  if(play){gl.clearDepth();gl.render(vmScene,vCam)}
 }
 function overlay(s){
  const p=s.player,t=s.t,U=clamp(h/750,.73,1.4),age=k=>t-(feedback[k]??-90);
  const hurt=Math.max(0,1-age('hurt')/.55),wave=Math.max(0,1-age('burst')/.42);
  if(hurt||wave){
   const g=c.createRadialGradient(w/2,h/2,h*.15,w/2,h/2,w*.57);g.addColorStop(0,'#03132000');g.addColorStop(1,hurt?'rgba(251,30,17,'+hurt+')':'rgba(64,255,244,'+wave+')');
   c.fillStyle=g;c.fillRect(0,0,w,h)
  }
  c.save();c.translate(w/2,h/2);c.scale(U,U);c.lineWidth=1.8;c.shadowColor='#000';c.shadowBlur=3;
  const hit=age('hit')<.195||age('parry')<.19;c.strokeStyle=hit?'#ff7253':'#d5fffb';
  c.fillStyle='#edfefd';c.fillRect(-1.45,-1.45,2.9,2.9);
  const gap=6+Math.max(p.fire-.18,0)*33;
  if(hit)c.rotate(PI/4);
  for(let i=0;i<4;i++){c.beginPath();c.moveTo(gap,0);c.lineTo(gap+6,0);c.stroke();c.rotate(PI/2)}
  c.restore();
  const drawTarget=(obj,yy,gate)=>{
   hudV.set(obj.x,yy,obj.z).project(cam);const ex=(hudV.x+1)*w/2,ey=(1-hudV.y)*h/2;
   const col=gate?'#79ffe2':obj.guard?'#ffc83f':'#ff715f';
   if(hudV.z<0||hudV.z>1||ex<4||ex>w-4||ey<0||ey>h){
    if(!gate&&!obj.boss&&Math.hypot(obj.x-p.x,obj.z-p.z)>14)return;
    const ang=Math.atan2(obj.x-p.x,p.z-obj.z)+p.yaw;
    c.save();c.translate(w/2,h/2);c.rotate(ang);c.translate(0,-Math.min(h*.27,w*.32));
    c.fillStyle=col;c.beginPath();c.moveTo(0,-6);c.lineTo(6,4);c.lineTo(-6,4);c.closePath();c.fill();c.restore();return
   }
   const length=point.set(obj.x,yy-.35,obj.z).distanceTo(cam.position);
   if(!gate&&blockRay(cam.position,aim.copy(point).sub(cam.position).normalize(),s.boxes,length)<length-.1)return;
   c.save();c.translate(ex,ey);c.scale(U,U);c.fillStyle=col;c.textAlign='center';c.shadowColor='#000';c.shadowBlur=4;
   if(gate){c.font='bold 16px sans-serif';c.fillText(s.trains?'◆  연결기':'◇  다음 구역',0,-5)}
   else{const width=clamp(630/length,21,75);c.fillStyle='#000a';c.fillRect(-width/2-1,-2,width+2,5);c.fillStyle=col;c.fillRect(-width/2,-1,width*obj.hp/obj.max,3);
    if(obj.action){
     c.font='bold 13px sans-serif';
     if(obj.inverted){c.rotate(PI);c.fillText(obj.action.text,0,17)}
     else c.fillText(obj.boss?obj.action.text:'!',0,-8)
    }}
   c.restore()
  };
  for(const e of s.foes)if(e.hp>0)drawTarget(e,e.y+e.h+.22,false);
  if(s.clear||s.trains)drawTarget(s.clear?s.gate:s.coupler,s.clear?2.25:4,true);
 }
 return {resize,lobby,select,portrait,play,renderCombat,flash}
}
