import * as T from './vendor/three.module.js';
const PI=Math.PI,TAU=2*PI, rand=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const canvas=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t};
function halo(c,x,y,r,col,opacity=1){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
  c.save();c.globalAlpha=opacity;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
}
function noise(c,w,h,r,strength){
 const img=c.getImageData(0,0,w,h),a=img.data;
 for(let i=0;i<a.length;i+=4){let d=(r()-.5)*strength;for(let j=0;j<3;j++)a[i+j]+=d}
 c.putImageData(img,0,0)
}
function skyline(){
 const r=rand(136);
 return canvas(4096,1408,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);
  for(const [v,col] of [[0,'#010613'],[.29,'#0d2133'],[.41,'#254e62'],[.51,'#80bbc0'],[.65,'#163246'],[1,'#050b14']])g.addColorStop(v,col);
  c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let i=0;i<1800;i++){c.fillStyle='rgba(175,221,255,'+r()*.5+')';c.fillRect(r()*w,r()*670,r()*2,r()*2)}
  c.save();c.scale(1,.22);
  for(let i=0;i<690;i++)halo(c,r()*w,1000+r()*2130,30+r()*240,r()<.6?'#081729':'#49748c',.06+r()*.32);
  c.restore();
  for(let l=0;l<4;l++){
   let x=0;
   while(x<w){
    const b=(7+r()*30)*(1+.35*l), y=719+l*37-(45+r()**2*(l===3?140:117))-(r()<.08?70:0);
    c.fillStyle=['#477081','#315766','#163947','#102739'][l];c.fillRect(x,y,b,h-y);
    c.fillRect(x+b*.1,y-6,b*.57,7);if(r()<.6){c.fillRect(x+b*.23,y-25,1,22);c.fillStyle='#fa6453';c.fillRect(x+b*.23,y-26,1.25,2)}
    c.fillStyle='#01091645';c.fillRect(x,y,b*.25,h-y);
    let color=r()<.14?'#ff8767':'#b7faff';
    for(let j=0;j<Math.min(60,(810-y)/3);j++){const n=r();if(n<.36)continue;c.fillStyle=color;c.globalAlpha=r()*.77;
      if(n>.85)c.fillRect(x+b*.31,y+4+j*3,b*.62,1);else for(let k=0;k<5;k++)if(r()<.32)c.fillRect(x+b*.32+k*b*.12,y+4+j*3,b*.08,1.2)}
    c.globalAlpha=1;x+=b+r()*2
   }
   if(l<3){c.fillStyle='#497e8827';c.fillRect(0,540,w,h-540)}
  }
  noise(c,w,h,r,4)
 });
}
function lunar(){
 const r=rand(941),t=canvas(1024,1024,(c,w,h)=>{
  halo(c,512,512,510,'#8aeaff',.52);halo(c,512,512,370,'#a0eaff',.7);
  c.save();c.beginPath();c.arc(512,512,217,0,TAU);c.clip();
  const g=c.createLinearGradient(380,350,650,730);g.addColorStop(0,'#f4ffff');g.addColorStop(.6,'#d5f6ff');g.addColorStop(1,'#6aafc5');c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let i=0;i<100;i++){
   let x=320+r()*400,y=300+r()*400;const col=r()>.5?'#5c9fb7':'#eefafa';
   for(let j=0;j<36;j++)halo(c,x+r()*60,y+r()*60,r()*42,col,.07+r()*.11)
  }
  noise(c,w,h,r,11);c.restore();c.globalCompositeOperation='destination-out';c.scale(1,.13);
  for(let i=0;i<120;i++)halo(c,r()*940,(300+r()*490)/.13,r()*190,'#000000',r()*.48)
 });return t;
}
function panelMap(type){
 const r=rand(771);return canvas(512,512,(c,w,h)=>{
 const floor=type==='deck';c.fillStyle=floor?'#46545e':'#65717b';c.fillRect(0,0,w,h);
 for(let i=0;i<(floor?6700:1700);i++){c.fillStyle=r()<.55?'#00071014':'#9bb0c91c';c.fillRect(r()*512,r()*512,1+r()*69,r()*3)}
 for(let y=0;y<512;y+=floor?256:512){
  const hh=floor?256:512;c.fillStyle='#14222d';c.fillRect(0,y,512,5);c.fillRect(0,y,5,hh);
  c.fillStyle='#93a3ad';c.fillRect(6,y+5,505,2);c.fillRect(6,y+5,2,hh-7);
  c.strokeStyle='#23323e';c.lineWidth=2;c.strokeRect(20,y+20,472,hh-40);
  for(const xx of [15,497])for(const yy of [14,hh-14]){c.fillStyle='#162128';c.fillRect(xx-3,y+yy-3,6,6)}
  if(floor){for(let i=0;i<18;i++){c.fillStyle='#14212b';c.fillRect(42+i*7,y+32,4,9)}}
  else{for(let i=0;i<5;i++){c.fillStyle='#24323b';c.fillRect(32,55+i*88,448,38);c.fillStyle='#90a4ac';c.fillRect(35,91+i*88,441,3)}}
 }
 noise(c,w,h,r,17)})
}
function litSign(label,color,bg='#071016'){
 const t=canvas(512,128,(c,w,h)=>{c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle=color;c.lineWidth=4;c.strokeRect(6,6,w-12,h-12);
 c.fillStyle=color;c.font='900 78px "Malgun Gothic",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(label,256,63,455);
 for(let y=4;y<128;y+=4){c.fillStyle='#01081332';c.fillRect(0,y,w,1)}});return t
}
const cube=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(.5,.5,1,12),plane=new T.PlaneGeometry(1,1);
const mats=new Map(), material=(hex,light=false)=>{
 const key=hex+':'+light;
 if(!mats.has(key))mats.set(key,light?new T.MeshBasicMaterial({color:hex}):new T.MeshStandardMaterial({color:hex,roughness:.69,metalness:.28}));
 return mats.get(key)
};
const glowTexture=canvas(128,128,(c)=>halo(c,64,64,64,'#ffffff'));
export function glow(color,w=1,h=w,opacity=.7){
 const s=new T.Sprite(new T.SpriteMaterial({color,map:glowTexture,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity,fog:false}));
 s.scale.set(w,h,1);return s
}
const dark=0x19232f,metal=0x384553,red=0xff533a,white=0xceffff;

// The travelling decks use the same box centres as Battle.move(). Only the
// tracks are static; even the edge lamps stay locked to the visible roof.
function makeFreightCar(b,group,owned,block,wide){
 const {w,d,h,train}=b,x=w/2,z=d/2,car=new T.Group();
 car.name='freight-'+train;group.add(car);
 const steel=0x556c77,ink=0x101e2a,rust=0xae533a,gold=0xffb141;
 const paint=[0,0x346675,0x945137,0x735947][train], lamp=[0,0x60f7ff,0xff8b4c,0xffcb51][train];
 const radius=.248,axle=.315,rails=z-.23,track=wide*.89;
 for(let s of [-1,1]){
  block(0,.031,b.z+s*rails,track*2,.062,.11,steel);
  block(0,.066,b.z+s*rails,track*2,.008,.07,0x8d9ea2);
  for(let i=0;i<12;i++)block((i-5.5)*track/6,.027,b.z+s*rails,.14,.044,.43,ink);
 }
 const batches=[[],[],[]],transform=new T.Object3D();
 function part(col,px,py,pz,sx,sy,sz,groupIndex=0,rz=0){
  transform.position.set(px,py,pz);transform.scale.set(sx,sy,sz);
  transform.rotation.set(groupIndex===2?PI/2:0,0,rz);transform.updateMatrix();
  batches[groupIndex].push([transform.matrix.clone(),new T.Color(col)]);
 }
 part(ink,0,.445,0,w-.25,.25,d-.66);
 part(metal,0,.56,0,w-.08,.125,d-.14);
 part(paint,0,(h+.43)/2,0,w-.23,h-.65,d-.32);
 part(steel,0,h-.085,0,w-.038,.17,d-.048);
 const spans=[];
 for(const s of [-1,1]){
  // Three cars share one wheel profile but differ in cladding, lamps and vents.
  part(ink,0,h-.18,s*(z-.056),w-.1,.085,.08);
  part(lamp,0,h-.143,s*(z-.009),w*.56,.022,.016,1);
  for(const side of [-1,1]){
   const cx=side*(x-.65);
   part(ink,cx,axle,s*rails,radius*2,.25,radius*2,2);
   part(steel,cx,axle,s*(z-.091),.431,.044,.431,2);
   part(ink,cx,axle,s*(z-.063),.362,.026,.362,2);
   part(gold,cx,axle,s*(z-.019),.102,.028,.102,2);
   spans.push([cx,s*(z-.036)]);
   part(metal,side*(x-.145),(h+.43)/2,s*(z-.103),.23,h-.51,.18);
   part(ink,side*(x-.22),h-.32,s*(z-.061),.246,.169,.084);
   part(s===1?lamp:red,side*(x-.22),h-.32,s*(z-.012),.157,.082,.018,1);
   for(let k=0;k<5;k++)part(k%2?ink:gold,side*(x-.91+k*.12),h-.078,s*(z-.006),.096,.113,.009,0,-.47);
   // Recessed louvers and stacked service hatches on the ends of the carriage.
   for(let j=0;j<train+1;j++)part(ink,side*1.035,h-.295-j*.115,s*(z-.139),.68,.049,.05);
  }
  for(let j=0;j<4;j++){
   const pz=(j-1.5)*d*.22;
   part(ink,s*(x-.095),(h+.4)/2,pz,.093,h-.7,d*.206);
   part(paint,s*(x-.064),(h+.4)/2,pz,.075,h-.775,d*.181);
   part(steel,s*(x-.012),h-.272,pz,.021,.049,d*.161);
   part(ink,s*(x-.012),.55,pz,.023,.068,d*.124);
  }
  part(lamp,s*(x-.008),h-.127,0,.013,.03,d*.82,1);
 }
 // The black underframe reads as a single solid obstacle, not a crawl space.
 part(ink,0,.296,0,w-.52,.48,d-.97);
 for(const [i,parts] of batches.entries()){
  const mesh=owned(new T.InstancedMesh(i===2?cylinder:cube,material(0xffffff,i===1),parts.length));
  parts.forEach(([matrix,c],j)=>{mesh.setMatrixAt(j,matrix);mesh.setColorAt(j,c)});
  car.add(mesh);
 }
 const sign=owned(litSign(['','FREIGHT 01','FREIGHT 02','BRAKE 03'][train],['','#8ffbff','#ffcda5','#ffe17b'][train]));
 const plaque=owned(new T.MeshBasicMaterial({map:sign}));
 for(const s of [-1,1]){
  const m=new T.Mesh(plane,plaque);m.position.set(0,h-.401,s*(z-.028));m.rotation.y=s===1?0:PI;
  m.scale.set(1.22,.305,1);car.add(m);
 }
 const roof=owned(canvas(512,768,(c,width,height)=>{
  c.fillStyle='#1b2c34';c.fillRect(0,0,width,height);
  for(let j=0;j<6;j++){
   c.fillStyle=j%2?'#52636b':'#4b5e68';c.fillRect(39,5+126*j,434,124);
   c.strokeStyle='#293d46';c.lineWidth=3;c.strokeRect(51,16+126*j,410,102);
   c.fillStyle='#1a313e';for(const dx of [58,448])for(const dy of [23,103])c.fillRect(dx,dy+j*126,6,6);
  }
  for(const side of [0,width-34])for(let y=0;y<height;y+=58){
   c.fillStyle='#feb545';c.beginPath();c.moveTo(side,y);c.lineTo(side+34,y-26);c.lineTo(side+34,y+2);c.lineTo(side,y+28);c.fill();
  }
  c.fillStyle='#cbe5df';c.font='900 114px monospace';c.textAlign='center';c.fillText('0'+train,256,444);
  for(const y of [120,181,639]){
   c.beginPath();c.moveTo(162,y);c.lineTo(256,y-56);c.lineTo(350,y);c.lineTo(350,y+25);c.lineTo(256,y-31);c.lineTo(162,y+25);c.fill();
  }
  noise(c,width,height,rand(453+train),13);
 }));
 const top=new T.Mesh(plane,owned(new T.MeshStandardMaterial({map:roof,roughness:.49,metalness:.26})));
 top.name='freight-roof';top.rotation.x=-PI/2;top.position.y=h;top.scale.set(w,d,1);car.add(top);
 // The roof remains at the exact collision height and the lips nest beneath it.
 top.material.polygonOffset=true;top.material.polygonOffsetFactor=-1;top.material.polygonOffsetUnits=-2;
 const spokes=owned(new T.InstancedMesh(cube,material(0xb9c9cb),spans.length*3));
 spokes.name='wheel-spokes';spokes.instanceMatrix.setUsage(T.DynamicDrawUsage);spokes.frustumCulled=false;car.add(spokes);
 const spin=new T.Matrix4(),size=new T.Vector3(.346,.033,.023);
 let lastX=NaN;
 const move=()=>{
  if(lastX===b.x)return;
  car.position.set(b.x,0,b.z);lastX=b.x;
  // Wheel phase depends on travel, so reversing or stopping at the coupler
  // reverses or stops every spoke on precisely the same rendered frame.
  let i=0;
  for(const [px,pz] of spans)for(let k=0;k<3;k++){
   spin.makeRotationZ(-b.x/radius+k*PI/3).scale(size).setPosition(px,axle,pz);
   spokes.setMatrixAt(i++,spin);
  }
  spokes.instanceMatrix.needsUpdate=true;
 };
 move();return move;
}

export function makeStage(id,room,act,boxes,wide,long,menu=false){
 const group=new T.Group(),r=rand(4908+id*75),accent=menu?0x39e1ff:act.color;
 const trains=[];
 const disposables=[], batched=new Map(),add=(obj,x,y,z)=>{group.add(obj);obj.position.set(x,y,z);return obj};
 const owned=o=>{disposables.push(o);return o};
 function block(x,y,z,w,h,d,col,light=false,rz=0,ry=0,geom=cube){
  const mat=col.isMaterial?col:material(col,light), key=geom.id+':'+mat.id;
  if(!batched.has(key))batched.set(key,{geom,mat,matrices:[]});
  const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(0,ry,rz));m.scale(new T.Vector3(w,h,d));m.setPosition(x,y,z);batched.get(key).matrices.push(m)
 }
 const flare=(x,y,z,col,s=1,amp=.6)=>{const sprite=glow(col,s,s,amp);owned(sprite.material);add(sprite,x,y,z)};
 function sign(label,x,y,z,w,color='#b6fbff',ry=0){
 const tex=owned(litSign(label,color)),m=owned(new T.MeshBasicMaterial({map:tex})),mesh=add(new T.Mesh(plane,m),x,y,z);mesh.scale.set(w,w*.25,1);mesh.rotation.y=ry
 }
 const deck=owned(panelMap('deck')),wall=owned(panelMap('wall'));deck.wrapS=deck.wrapT=T.RepeatWrapping;
 deck.repeat.set(wide*2/3,long*2/3);
 const topMat=owned(new T.MeshStandardMaterial({map:deck,metalness:.37,roughness:.51,color:menu?0x889fae:0xc1cdda}));
 const side=owned(new T.MeshStandardMaterial({color:0x90aaba,map:wall,roughness:.63,metalness:.4}));
 const floor=add(new T.Mesh(plane,topMat),0,0,0);floor.scale.set(wide*2,long*2,1);floor.rotation.x=-PI/2;
 const rib=(x,y,z,w,h,d,col)=>block(x,y,z,w,h,d,col,true);
 // Wet deck reflections and embedded luminous runway marks.
 for(const s of [-1,1]){
  for(let i=0;i<long*2-1;i+=2.6){
   rib(s*(wide-1.22),.012,i-long+1,.055,.014,1.94,accent);
   rib(s*(wide-1.39),.012,i-long+1,.04,.013,1.94,metal);
  }
  for(let i=-long+1;i<long;i+=4.15){const x=s*(wide-.18);
   block(x,.58,i,.15,1.18,.18,dark);rib(x,1.13,i,.17,.082,.2,red);
   block(x,.98,i,.12,.12,4.2,metal);block(x,.52,i,.075,.065,4.2,metal);
  }
 }
 function tower(x,z,w,h,d,n){
  const a=r()<.36?red:accent;
  block(x,h/2-8,z,w,h+16,d,dark);block(x,h*.47,z,w*1.05,h*.85,d*1.04,metal);
  block(x,h*.54,z+d*.53,w*.83,h*.64,.14,dark);
  for(let l=1;l<Math.min(h,32);l++){
   if(r()<.27)continue;
   rib(x,l,z+d*.55,w*.83,.05,.04,r()<.38?a:0x487c8b);
   if(l%3===0)block(x,l-.14,z+d*.54,w*1.02,.16,.3,dark)
  }
  for(const s of [-1,1]){block(x+s*w*.48,h/2,z+d*.54,.18,h,.3,dark);
   rib(x+s*w*.44,h*.73,z+d*.55,.04,h*.48,.1,a)}
  block(x,h+.41,z,w*.72,1,d*.7,metal);block(x,h+2.2,z,.11,4,.11,dark);
  rib(x,h+4.18,z,.14,.2,.14,red);flare(x,h+4.18,z,red,1.4);
  if(n%3===0)sign(['중앙국','야간 운송','백야','기록 보존','회수국'][n%5],x,h*.59,z+d*.56,w*.98,n%2?'#ff6256':'#7ffffa')
 }
 const back=-long-(menu?5:12);
 for(let i=0;i<(menu?18:30);i++){
  const x=(r()-.5)*(menu?54:120),z=back-r()*24;
  // The moon stays legible behind the operative and above the far gate.
  const bearing=x/(Math.abs(z)+(menu?3.5:long-3));
  if(menu&&bearing>-.21&&bearing<.6)continue;
  const height=3+r()**1.7*(menu?9:29);
  tower(x,z,2+r()*4,!menu&&bearing>.07&&bearing<.52?Math.min(height,8):height,2+r()*3,i);
 }
 for(const s of [-1,1]){
  for(let i=0;i<7;i++)tower(s*(wide+6+r()*12),i*7-long-6,3+r()*5,6+r()*20,4,i+1);
  if(!menu)for(let i=-2;i<3;i++){
    const z=i*(long*.42),x=s*(wide+.7),h=5.4+(i%2+1)*2.5;
    block(x,h/2,z,1.4,h,1.5,metal);block(x-s*.69,h/2,z,.14,h-.5,.86,dark);
    rib(x-s*.79,h/2,z,.055,h-.85,.11,accent);block(x,h,z,2.4,.4,1.9,dark);
    if(i%2===0)sign(act.code,x-s*.8,3.2,z,2.65,'#c4ffff',-s*PI/2)
  }
 }
 // Suspended power lines and a long elevated rail viaduct.
 function cable(from,to,sag){
  const a=new T.Vector3(...from),b=new T.Vector3(...to),mid=a.clone().lerp(b,.5);mid.y-=sag;
  const mesh=new T.Mesh(owned(new T.TubeGeometry(new T.QuadraticBezierCurve3(a,mid,b),20,.031,4,false)),material(0x0a151e));group.add(mesh)
 }
 for(let i=0;i<4;i++)cable([-wide-1,(menu?6:9)+i*.3,-long*.76],[wide+1,(menu?5:11)+i*.28,-long*.96],3+i*.45);
 if(menu){
  for(let x=-10;x<=10;x+=1.8){
   block(x,.35,-4.75,.095,.7,.12,metal);block(x,.63,-4.75,1.84,.075,.12,dark);
   if(Math.abs(x)>.4)rib(x,.68,-4.72,.19,.035,.16,red)
  }
  block(0,-.14,-4.8,21,.35,.4,dark);block(-2.6,1,-3.2,1.65,2,1.5,side);
  rib(-2.6,1.87,-2.43,1.34,.048,.035,red);
  for(let i=0;i<12;i++)rib(.7+i*.27,.014,-.72,.085,.009,.55,i%2?0xb29557:0x43505a);
  for(let i=0;i<2;i++){const x=i?3.4:-3.35;
    block(x,1.3,-1.8,.16,2.6,.16,dark);rib(x,2.3,-1.7,.11,.45,.05,red);flare(x,2.4,-1.62,red,.86)}
  for(let i=0;i<70;i++){const s=i%2?1:-1,rx=s*(2.1+r()*.64),rz=r()*2-1;
   rib(rx,.007,rz,.035+r()*.086,.003,.02+r()*.025,s>0?0x895049:0x386775)}
  block(0,-.31,-8,45,.66,1.9,dark);
 }else{
  for(const b of boxes){
   if(id===9&&b.train){trains.push(makeFreightCar(b,group,owned,block,wide));continue}
   const {x,z,w,d,h}=b;
   block(x,h/2,z,w,h,d,side);block(x,h-.068,z,w+.024,.138,d+.024,metal);
   for(const s of [-1,1]){
    const zz=z+s*(d/2+.02);rib(x,h-.18,zz,w*.76,.036,.02,b.h>2?accent:0xd9ac60);
    for(const q of [-1,1])block(x+q*(w/2-.07),h/2,zz,.12,h,.059,dark)
   }
   if(w>1.9&&h>1.16)sign('M–'+String(10+id),x,h*.53,z+d*.5+.04,Math.min(1.4,w*.56),'#b4cccf')
  }
  const theme=Math.floor(id/8);
  const zone=String(id%8+1).padStart(2,'0');
  for(const s of [-1,1]){
   block(s*(wide*.5+1),.02,0,.08,.012,2*long,metal);
   for(let i=0;i<long*2-3;i+=3)rib(s*2,.012,long-i-2,.045,.02,1.5,0x79929f);
   for(let i=0;i<4;i++){
    const x=(wide+1.75)*s,z=(i-1.5)*long*.52;
    if(theme===0){block(x,6,z,.75,12,.9,0x9c663b);block(x-s*2,11.4,z,6,.65,.9,0x986540);
     block(x-s*4.3,8.9,z,.073,5,.073,dark);block(x-s*4.3,6.2,z,.4,.55,.45,red)}
    if(theme===1){block(x,3,z,3,10,3,metal,false,0,0,cylinder);for(let j=0;j<5;j++)rib(x,1.7*j,z,3.08,.15,3.08,0xff5b19)}
    if(theme===2){for(const n of [0,1,2])block(x,n*3,z,1.5,3.1,1.8,side);
     block(s*wide/2,10,z,.58,wide*1.22,.65,metal,false,s*.99);rib(x-s,4,z,.15,7.6,.11,0xbf8aff)}
    if(theme===3){block(x,7,z,.45,14,.47,metal);for(let j=0;j<6;j++){block(x,5+j*1.2,z,3.2-j*.32,.15,.39,metal);rib(x,5+j*1.2,z+.23,2.9-j*.3,.035,.06,0xff424c)}}
    if(theme===4){block(x,5,z,2.28,10,1.7,metal,false,0,PI*.26);rib(x-s*1.2,5,z,.22,9.5,.22,accent)}
   }
  }
  const finish=-long+.15;block(0,2.45,finish,7.2,4.9,.32,dark);
  block(0,2,finish+.24,5,4, .18,side);sign('0'+(theme+1)+'  /  '+zone,0,4.02,finish+.4,3.15,'#e3fbff');
  for(const s of [-1,1]){block(1.92*s,1.7,finish+.53,.56,3.4,.55,metal);rib(s*1.82,1.7,finish+.84,.08,3.25,.11,accent)}
  const ring=new T.Mesh(owned(new T.TorusGeometry(1.15,.038,6,48)),owned(new T.MeshBasicMaterial({color:red})));
  add(ring,0,1.64,finish+.8);group.userData.gate=ring;
  if(room===3||room===7)for(let i=0;i<3;i++){
    const tor=new T.Mesh(owned(new T.TorusGeometry(5+i*1.3,.11,5,64)),material(i===1?accent:metal,i===1));
    add(tor,0,5.5,finish-1.7);tor.rotation.y=(i-1)*.16
  }
 }
 for(const {geom,mat,matrices} of batched.values()){
  const batch=owned(new T.InstancedMesh(geom,mat,matrices.length));matrices.forEach((m,i)=>batch.setMatrixAt(i,m));group.add(batch)
 }
 return {root:group,gate:group.userData.gate,updateTrain(t){for(const move of trains)move(t)},dispose(){group.removeFromParent();for(const o of disposables)o.dispose()}}
}
export function makeSky(scene){
 const tex=skyline(),geo=new T.CylinderGeometry(100,100,216,96,1,true);
 const sky=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.BackSide,map:tex,fog:false,depthWrite:false}));sky.renderOrder=-20;scene.add(sky);
 const moon=new T.Sprite(new T.SpriteMaterial({map:lunar(),transparent:true,depthWrite:false,fog:false,opacity:.95}));moon.renderOrder=-15;scene.add(moon);
 const rain=new T.BufferGeometry(),r=rand(1235),p=new Float32Array(920*6);
 for(let i=0;i<p.length;i+=6){p[i]=r()*26-13;p[i+1]=r()*18-7;p[i+2]=r()*26-13}
 const attr=new T.BufferAttribute(p,3);rain.setAttribute('position',attr);
 const streaks=new T.LineSegments(rain,new T.LineBasicMaterial({color:0x8cd3ec,transparent:true,opacity:.23,depthWrite:false}));streaks.frustumCulled=false;scene.add(streaks);
 return (dt,cam,menu,aspect,stage)=>{
  sky.position.copy(cam.position);sky.material.color.set([0xffffff,0xffb599,0xe6bdff,0xffc4c9,0xabfff3][stage]);
  const v=Math.tan(cam.fov*PI/360);
  moon.position.copy(cam.position).add(new T.Vector3(menu?60*v*aspect*(aspect<1?.19:.46):17,menu?60*v*.35:24,-60));moon.scale.setScalar(menu?60*v*2.56:43);
  if(menu)moon.position.y-=1.8;
  moon.material.color.set(stage===1?0xffac87:0xffffff);
  streaks.position.copy(cam.position);streaks.visible=menu||stage!==2;
  if(!streaks.visible)return;
  for(let i=0;i<p.length;i+=6){
   const speed=12+i%13;if((p[i+1]-=dt*speed)<-7){p[i+1]+=18;p[i]=r()*26-13}
   p[i]-=dt*speed*.09;p[i+3]=p[i]+.024;p[i+4]=p[i+1]+.24;p[i+5]=p[i+2]
  }attr.needsUpdate=true;
 }
}
