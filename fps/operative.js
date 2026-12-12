import * as THREE from './vendor/three.module.js';

// NIGHT HERON / M-07. All dimensions below are local millimetres. Each
// independently articulated piece is baked once, not one mesh per armour plate.
const designs = new Map();
const pi = Math.PI, sat = n => Math.max(0, Math.min(1, n));
const ease = n => (n = sat(n), n * n * (3 - 2 * n));
const mix = (a, b, t) => a + (b - a) * t;

function sculpt(echo) {
  const root = new THREE.Group(), buckets = new Map(), palette = new Map();
  const shell = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.53, metalness:.32, side:THREE.DoubleSide});
  const lamps = new THREE.MeshBasicMaterial({vertexColors:true, toneMapped:false, side:THREE.DoubleSide});
  const ink = echo ? 0x100e22 : 0x0b1421, rubber = echo ? 0x221c36 : 0x172737;
  const plate = echo ? 0x392e56 : 0x35485b, steel = echo ? 0x706187 : 0x617e91;
  const rim = echo ? 0xae9bce : 0xa4bec4, enamel = echo ? 0x69558b : 0xebe8d7;
  const ivory = echo ? 0x9b80bf : 0xfffae6, fold = echo ? 0x443563 : 0xb0c1be;
  const lining = echo ? 0x211631 : 0x526771, brass = echo ? 0xb594ee : 0xc49759;
  const wine = echo ? 0x6836a4 : 0x932733, red = echo ? 0x9961de : 0xeb5045;
  // Negative palette values are self-lit details. No extra lights or textures.
  const light = echo ? -0xc391ff : -0x6fe8fa, eye = echo ? -0x53ffbc : -0xff4536;
  function joint(name, parent, x=0, y=0, z=0) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x*.001, y*.001, z*.001);
    parent.add(g);
    buckets.set(g,[{p:[],c:[]},{p:[],c:[]}]);
    return g;
  }
  function poly(g,color,...pts) {
    const out = buckets.get(g)[color < 0 ? 1 : 0];
    if (!palette.has(color)) palette.set(color,new THREE.Color(Math.abs(color)));
    const c = palette.get(color);
    for (let i=1;i<pts.length-1;i++) {
      for (const p of [pts[0],pts[i],pts[i+1]]) {
        out.p.push(p[0]*.001,p[1]*.001,p[2]*.001);
        out.c.push(c.r,c.g,c.b);
      }
    }
  }
  // Varying centre, width, depth and corner cuts form a faceted shell.
  function hull(g,color,rows) {
    let last;
    for (const [y,x,z,w,d,k=.55] of rows) {
      const a=w*.5,b=d*.5;
      const ring=[[-a*k,-b],[a*k,-b],[a,-b*k],[a,b*k],[a*k,b],[-a*k,b],[-a,b*k],[-a,-b*k]]
        .map(([u,v])=>[x+u,y,z+v]);
      if (!last) poly(g,color,...ring);
      else for(let i=0;i<8;i++){
        const j=(i+1)%8;
        poly(g,color,last[i],ring[i],ring[j],last[j]);
      }
      last=ring;
    }
    poly(g,color,...last.reverse());
  }
  function band(g,c,x,y,z,w,h,d,k=.55) {
    hull(g,c,[[y-h/2,x,z,w,d,k],[y+h/2,x,z,w,d,k]]);
  }
  function bar(g,c,a,b,r,t=r,n=6) {
    const d=new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
    const u=new THREE.Vector3(Math.abs(d.x)<.8?1:0,Math.abs(d.x)<.8?0:1,0).cross(d).normalize();
    const v=new THREE.Vector3().crossVectors(d,u);
    function ring(p,radius) {
      return Array.from({length:n},(_,i)=>{
        const q=2*pi*i/n+pi/n,s=Math.sin(q)*radius,h=Math.cos(q)*radius;
        return [p[0]+u.x*s+v.x*h,p[1]+u.y*s+v.y*h,p[2]+u.z*s+v.z*h];
      });
    }
    const L=ring(a,r),R=ring(b,t);
    poly(g,c,...L); poly(g,c,...R.slice().reverse());
    for(let i=0;i<n;i++)poly(g,c,L[i],R[i],R[(i+1)%n],L[(i+1)%n]);
  }
  const hip=joint('hip',root,0,965,0);
  const chest=joint('chest',hip,0,65,0);
  const head=joint('mask',chest,0,595,-11);
  hull(hip,rubber,[[-84,0,0,188,159],[-10,0,0,322,207],[74,0,0,292,190]]);
  band(hip,ink,0,61,0,339,63,222);
  band(hip,steel,0,87,0,324,7,211);
  band(hip,brass,0,54,-114,87,53,21,.78);
  band(hip,ink,0,55,-127,65,32,6);
  band(hip,light,0,55,-132,26,5,5);
  for (const s of [-1,1]) {
    band(hip,plate,115*s,54,-86,69,76,56);
    band(hip,rubber,115*s,70,-112,56,23,12);
    band(hip,brass,115*s,68,-119,17,8,7);
    hull(hip,plate,[[-99,158*s,4,38,110],[-67,169*s,4,48,148],[27,147*s,2,56,163]]);
    poly(hip,steel,[s*165,22,-75],[s*189,-64,-53],[s*166,-88,-58],[s*144,4,-82]);
  }
  // Rib cage and exposed interlocking abdominal lamellae.
  hull(chest,ink,[[0,0,0,246,158],[210,0,0,268,185],[359,0,0,387,240],[460,0,0,384,218],[518,0,0,194,158]]);
  for(let i=0;i<4;i++){
    const y=33+44*i;
    hull(chest,i===3?steel:plate,[[y,0,-7,226+i*10,160+i*5],[y+30,0,-3,256+i*10,181+i*6],[y+36,0,-3,242+i*10,176+i*6]]);
    poly(chest,rubber,[-75,y+28,-99-i*3],[75,y+28,-99-i*3],[48,y+9,-96-i*3],[-48,y+9,-96-i*3]);
  }
  hull(chest,plate,[[189,0,-3,177,196],[256,0,-4,334,241],[367,0,-1,419,259],[450,0,-1,394,228],[492,0,0,264,188]]);
  for(const s of [-1,1]){
    poly(chest,steel,[s*9,367,-137],[s*145,424,-120],[s*187,364,-97],[s*135,301,-118],[s*14,267,-130]);
    poly(chest,plate,[s*13,360,-139],[s*130,400,-128],[s*173,361,-108],[s*126,317,-123],[s*13,293,-135]);
    for(let i=0;i<3;i++)poly(chest,ink,[s*66,272-i*17,-129+i*3],[s*146,303-i*17,-114+i*3],
      [s*140,291-i*17,-116+i*3],[s*63,261-i*17,-130+i*3]);
  }
  bar(chest,ink,[0,393,-139],[0,270,-137],11,6,5);
  bar(chest,light,[0,363,-150],[0,303,-146],4,1,4);
  // Crimson webbing, interrupted by the rib plate and brass clasp.
  poly(chest,wine,[-122,12,-105],[-84,15,-110],[136,399,-145],[91,399,-145]);
  poly(chest,brass,[-120,12,-107],[-114,12,-113],[99,399,-148],[91,399,-148]);
  band(chest,brass,-34,157,-129,58,31,16);
  band(chest,ink,-34,157,-138,33,12,5);
  band(chest,ink,0,531,0,130,153,139);
  for(let i=0;i<3;i++)band(chest,steel,0,530+22*i,0,144,9,148);

  // An asymmetric officer's mantle with cut bias, piping and a crescent pin.
  // Tail surfaces share vertices at each fold; the split remains open for the legs.
  hull(chest,lining,[[413,0,6,374,260],[500,0,8,293,213],[580,0,8,235,179]]);
  hull(chest,enamel,[[412,-29,10,411,271],[445,-18,10,465,257],[506,0,5,291,228],[578,0,12,239,190]]);
  band(chest,brass,0,575,12,247,7,193);
  for(const s of [-1,1]){
    const edge = s>0 ? 200 : 275;
    const len = s>0 ? -270 : -357;
    const top=[[s*7,505,114],[s*95,489,116],[s*202,448,83],[s*edge,408,35]];
    const mid=[[s*6,109,132],[s*123,86,150],[s*196,112,111],[s*edge,86,59]];
    const hem=[[s*34,len+72,236],[s*133,len,247],[s*228,len+32,194],[s*(edge+44),len+113,139]];
    for(let i=0;i<3;i++){
      const col=[fold,enamel,i===2?fold:ivory][i];
      poly(chest,col,top[i],top[i+1],mid[i+1],mid[i]);
      poly(chest,i===1?ivory:col,mid[i],mid[i+1],hem[i+1],hem[i]);
      const trim=j=>hem[j].map((x,k)=>mix(x,mid[j][k],.039)+(k===2?1:0));
      poly(chest,brass,hem[i],hem[i+1],trim(i+1),trim(i));
    }
  }
  poly(chest,ivory,[-274,416,-24],[-177,491,-90],[-58,524,-105],[8,456,-146],[-175,314,-132],[-259,328,-87]);
  poly(chest,fold,[-259,328,-87],[-175,314,-132],[8,456,-146],[-65,358,-151],[-190,280,-110]);
  poly(chest,brass,[-190,279,-112],[-67,353,-154],[15,452,-148],[7,461,-151],[-70,364,-158],[-196,290,-113]);
  poly(chest,enamel,[-77,364,-155],[-14,448,-148],[113,497,-91],[173,447,-109],[119,421,-138]);
  poly(chest,ivory,[-80,519,-106],[9,450,-151],[112,494,-99],[61,435,-150],[-37,408,-162]);
  bar(chest,brass,[-117,389,-145],[-117,389,-159],38,38,12);
  bar(chest,ink,[-117,389,-159],[-117,389,-162],31,31,12);
  for(let i=0;i<10;i++){
    const a=.55+i*.49,b=a+.49;
    const p=(a,r,x=0)=>[-117+Math.cos(a)*r+x,389+Math.sin(a)*r,-164];
    poly(chest,brass,p(a,24),p(b,24),p(b,20,6),p(a,20,6));
  }
  band(chest,light,-105,390,-166,5,8,2);

  // Jacket back: receiver, off-axis aerial, raised spine, unit stencil.
  hull(chest,rubber,[[149,29,158,118,67],[207,26,155,166,90],[430,20,147,169,100],[490,13,130,108,68]]);
  band(chest,steel,35,334,201,53,226,17);
  for(let i=0;i<6;i++)band(chest,ink,35,270+i*24,211,55,13,9);
  bar(chest,steel,[72,408,172],[102,577,212],15,6,5);
  bar(chest,light,[100,565,209],[103,584,213],6,5,5);
  band(chest,light,-23,358,202,7,101,6);

  // Ceramic night-heron helmet: a continuous keel, a recessed red monolens,
  // a swept pair of side vanes and separately cut lower jaw.
  hull(head,ink,[[8,0,-22,83,129],[47,0,-11,153,184],[124,0,-1,190,221],[182,0,2,178,186],[209,0,12,118,125]]);
  hull(head,enamel,[[129,0,-10,194,231,.58],[161,0,-6,202,234,.52],[210,0,11,157,185,.55],[230,0,23,101,132,.60],[235,0,31,69,68]]);
  poly(head,ivory,[-74,196,-72],[-39,224,-42],[39,224,-42],[74,196,-72],[26,138,-138],[-26,138,-138]);
  for(const s of [-1,1]){
    const p=(x,y,z)=>[x*s,y,z];
    poly(head,fold,p(16,138,-139),p(55,135,-125),p(99,151,-62),p(97,174,-34),p(63,190,-84));
    poly(head,ivory,p(0,134,-140),p(77,155,-107),p(89,144,-92),p(70,131,-117),p(0,122,-139));
    poly(head,ink,p(0,122,-137),p(69,132,-114),p(98,123,-61),p(87,92,-57),p(55,82,-101),p(0,84,-120));
    poly(head,eye,p(1,108,-137),p(65,120,-116),p(88,121,-88),p(64,107,-116),p(1,94,-137));
    poly(head,-0xfff6de,p(1,104,-138),p(43,112,-124),p(42,108,-124),p(1,100,-138));
    poly(head,enamel,p(6,18,-88),p(57,35,-83),p(87,93,-74),p(56,90,-109),p(8,80,-126));
    poly(head,fold,p(8,78,-126),p(22,24,-104),p(6,17,-90),p(0,22,-120),p(0,87,-129));
    for(let j=0;j<3;j++)poly(head,ink,p(29+j*9,78,-119+j*3),p(35+j*9,80,-117+j*3),p(29+j*9,58,-111+j*3),p(24+j*9,56,-112+j*3));
    bar(head,plate,p(74,120,5),p(103,120,5),54,50,8);
    bar(head,ivory,p(101,120,5),p(111,120,5),42,36,8);
    bar(head,ink,p(110,120,5),p(115,120,5),21,20,8);
    bar(head,eye,p(115,120,5),p(117,120,5),9,9,8);
    const tip=p(117,236,204);
    poly(head,ivory,p(87,145,3),p(100,186,-4),tip,p(102,164,99));
    poly(head,fold,p(79,177,6),p(100,186,-4),tip,p(86,182,109));
    poly(head,steel,p(102,164,99),tip,p(91,163,122),p(79,120,53));
    poly(head,plate,p(99,150,23),p(113,179,106),p(103,149,70));
  }
  band(head,ink,0,61,-126,13,45,13);
  band(head,brass,0,24,-114,30,12,18);
  band(head,steel,0,106,111,89,62,17);
  band(head,eye,0,111,121,54,7,3);
  for(let j=0;j<3;j++)band(head,plate,0,66+j*14,90,104,9,25);

  for(const s of [-1,1]){
    const thigh=joint('thigh'+s,hip,100*s,0,0);
    const shin=joint('shin'+s,thigh,0,-451,0);
    const boot=joint('boot'+s,shin,0,-438,0);
    hull(thigh,rubber,[[-431,0,2,94,101],[-335,0,3,121,141],[-163,0,1,172,186],[-42,0,0,145,166]]);
    hull(thigh,plate,[[-347,0,-17,105,123],[-218,s*7,-14,151,165],[-108,s*5,-9,167,179],[-69,s*2,0,134,155]]);
    poly(thigh,steel,[s*37,-304,-76],[s*63,-217,-85],[s*38,-136,-101],[s*32,-220,-99]);
    band(thigh,ink,0,-181,0,177,31,200);
    band(thigh,brass,70*s,-181,-46,31,19,37);
    bar(thigh,steel,[s*39,-280,42],[s*41,-427,21],11,8);
    band(thigh,ink,0,-368,0,118,34,123);
    bar(shin,ink,[-68,0,0],[68,0,0],66,66,10);
    bar(shin,steel,[s*61,0,0],[s*76,0,0],48,36,10);
    bar(shin,ink,[s*76,0,0],[s*79,0,0],24,24,8);
    bar(shin,light,[s*79,0,0],[s*81,0,0],9,9,8);
    hull(shin,steel,[[-81,0,-49,62,72],[-17,0,-49,128,104],[45,0,-43,103,69]]);
    poly(shin,plate,[-51,12,-102],[0,30,-97],[51,12,-102],[16,-57,-96],[-16,-57,-96]);
    hull(shin,rubber,[[-428,0,3,81,88],[-203,0,15,127,146],[-79,0,8,119,144],[-21,0,1,78,88]]);
    hull(shin,plate,[[-372,0,-6,89,85],[-188,s*5,5,137,155],[-104,0,3,126,133],[-70,0,-6,89,93]]);
    poly(shin,steel,[-39,-117,-68],[39,-117,-68],[29,-206,-76],[4,-349,-53],[-22,-229,-78]);
    poly(shin,rim,[s*34,-126,-70],[s*43,-132,-68],[s*22,-247,-67]);
    bar(shin,light,[s*68,-172,-23],[s*59,-234,-31],4,2,4);
    for(let i=0;i<2;i++)bar(shin,i?steel:ink,[s*29,-214,56],[s*28,-423,30],i?8:13,i?6:12);
    band(shin,ink,0,-386,0,105,35,106);
    band(shin,steel,0,-374,0,110,9,110);
    hull(boot,ink,[[-100,0,-56,128,284,.72],[-70,0,-56,132,283,.70],[-53,0,-48,122,257]]);
    hull(boot,plate,[[-70,0,-56,126,274],[-37,0,-64,123,250],[-7,0,-25,109,158],[27,0,2,97,112]]);
    band(boot,steel,0,-53,-146,120,35,100,.67);
    band(boot,light,0,-57,-197,38,5,4);
    band(boot,ink,0,-28,-66,130,24,48);
    band(boot,brass,49*s,-27,-68,37,21,36);
    for(let i=0;i<4;i++)band(boot,rubber,0,-95,-150+i*63,131,13,32,.75);

    const arm=joint('arm'+s,chest,223*s,421,0);
    const fore=joint('fore'+s,arm,0,-302,0);
    const hand=joint('hand'+s,fore,0,-269,0);
    bar(arm,rubber,[0,0,0],[0,-286,0],75,45,9);
    hull(arm,plate,[[-96,0,0,136,141],[-13,12*s,0,177,173],[49,3*s,2,140,152],[68,0,2,101,110]]);
    hull(arm,s<0?enamel:steel,[[-53,22*s,0,143,180],[7,24*s,0,159,190],[56,6*s,0,136,163],[71,0,0,105,115]]);
    band(arm,s>0?brass:fold,22*s,-51,0,147,10,185);
    band(arm,ink,25*s,-4,-92,69,24,13);
    band(arm,light,25*s,-4,-101,40,8,6);
    band(arm,s>0?wine:plate,0,-136,0,135,73,139);
    band(arm,s>0?red:steel,0,-115,0,137,14,141);
    band(arm,s>0?red:steel,0,-162,0,136,7,141);
    if(s>0)for(let i=0;i<3;i++)bar(arm,ivory,[69,-148,-23+i*18],[69,-127,-13+i*18],3,3,4);
    band(arm,plate,0,-215,0,105,61,111);
    bar(fore,ink,[-55,0,0],[55,0,0],58,58,8);
    bar(fore,steel,[49*s,0,0],[61*s,0,0],39,28,8);
    bar(fore,brass,[60*s,0,0],[64*s,0,0],13,12,8);
    hull(fore,plate,[[-244,0,0,87,86],[-184,6*s,-5,111,112],[-81,8*s,0,134,140],[-36,2*s,2,106,103]]);
    poly(fore,steel,[-39,-58,-64],[37,-58,-64],[42,-112,-70],[0,-222,-53],[-36,-157,-65]);
    bar(fore,light,[s*25,-85,-71],[s*20,-164,-65],4,3,4);
    band(fore,rubber,0,-223,0,109,48,110);
    band(fore,brass,0,-240,0,110,12,112);
    band(hand,ink,0,-26,0,82,85,84);
    band(hand,plate,s*28,-26,0,35,66,76);
    for(let i=0;i<4;i++){
      const z=-32+i*21;
      band(hand,steel,s*9,-65,z,52,35,17);
      band(hand,rubber,-s*15,-67,z,35,33,18);
    }
    bar(hand,plate,[-30*s,-10,-26],[-35*s,-41,-37],16,13);
  }
  // Inert, stylised props, nested under the same wrist and hip pivots as the rig.
  const sheath=joint('saya',hip,-206,23,-35);
  sheath.rotation.set(.47,-.105,-.05);
  for(let i=0;i<7;i++){
    const point=k=>[0,k*k*.76,k*135];
    bar(sheath,i===6?steel:ink,point(i),point(i+1),23-i*1.3,22-i*1.3,8);
    if(i===0||i===1||i===5)bar(sheath,brass,point(i),[0,i*i*.76,i*135+17],25-i,25-i,8);
  }
  const mount=joint('boundHilt',sheath);
  const grip=g=>{
    bar(g,brass,[0,0,-8],[0,0,5],49,49,10);
    bar(g,rubber,[0,0,-234],[0,0,-8],16,18,8);
    for(let i=0;i<8;i++)bar(g,i%3?wine:brass,[0,0,-23-i*27],[0,0,-31-i*27],18,18,6);
    bar(g,brass,[0,0,-242],[0,0,-228],19,18,8);
  };
  grip(mount);
  const blade=joint('blade',root.getObjectByName('hand1'),0,-46,-84);
  const hilt=joint('drawnHilt',blade);hilt.rotation.y=pi;grip(hilt);
  for(let i=0;i<9;i++){
    const point=(j,k)=>[0,j*j*.73+k,-j*105];
    poly(blade,ivory,point(i,0),point(i+1,0),point(i+1,i===8?0:22),point(i,22));
    poly(blade,light,point(i,-6),point(i+1,-6),point(i+1,2),point(i,2));
    bar(blade,steel,point(i,18),point(i+1,i===8?1:18),4,2,4);
  }
  joint('bladeTip',blade,0,59,-945);
  const caster=joint('caster',root.getObjectByName('hand1'),0,-40,0);
  band(caster,ink,0,57,-94,72,89,335);
  band(caster,steel,0,78,-91,87,49,297);
  band(caster,rubber,0,52,-252,88,90,106);
  bar(caster,plate,[0,61,-252],[0,61,-395],39,36,8);
  bar(caster,brass,[0,61,-393],[0,61,-405],38,38,8);
  bar(caster,ink,[0,61,-406],[0,61,-409],29,29,8);
  bar(caster,light,[0,61,-410],[0,61,-412],13,13,8);
  for(const s of [-1,1]){
    band(caster,light,43*s,81,-91,5,7,118);
    for(let i=0;i<3;i++)band(caster,ink,44*s,63,-186+i*16,5,22,8);
  }
  joint('muzzle',caster,0,61,-413);
  for(const [joint,b] of buckets)for(let i=0;i<b.length;i++){
    const {p,c}=b[i];if(!p.length)continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,i?lamps:shell);
    m.name=joint.name+(i?'_light':'_shell');
    m.castShadow=!i;m.receiveShadow=!i;
    joint.add(m);
  }
  return {root,shell,lamps,count:0};
}

export function createOperative(echo=false) {
  echo=!!echo;
  if(!designs.has(echo)) designs.set(echo,sculpt(echo));
  const source=designs.get(echo);
  source.count++;
  const root=source.root.clone(true);
  root.name=echo?'Echo-00':'M-07';
  const find=n=>root.getObjectByName(n);
  const hip=find('hip'), chest=find('chest'), mask=find('mask');
  const caster=find('caster'),blade=find('blade'),mount=find('boundHilt');
  const parts=[-1,1].map(s=>({s,thigh:find('thigh'+s),shin:find('shin'+s),boot:find('boot'+s),
    arm:find('arm'+s),fore:find('fore'+s),hand:find('hand'+s)}));
  let phase=0, clock=0, moving=0, raised=0, disposed=false;
  function update(dt=0, state={}) {
    dt=Math.min(.1,Math.max(0,dt));
    clock+=dt;
    const t=Number.isFinite(state.time)?state.time:clock;
    const dead=ease(state.dead||0), hurt=sat(state.hurt||0);
    const shot=sat(state.shoot||0), slash=sat(state.slash||0);
    const strafe=Math.max(-1,Math.min(1,state.strafe||0));
    const aim=Math.max(-1,Math.min(1,state.aim||0));
    moving=mix(moving,sat(state.speed||0),1-Math.exp(-14*dt));
    raised=shot>raised?shot:mix(raised,shot,1-Math.exp(-6*dt));
    const run=moving*(1-dead), fire=raised*(1-dead), cut=Math.sin(pi*slash);
    const draw=ease(slash/.21)*ease((1-slash)/.21), swing=ease((slash-.17)/.56);
    phase=(phase+dt*(6.2+5.4*run)*Math.min(1,run*5))%(2*pi);
    const breath=Math.sin(t*2.2+(echo?1:0)), step=Math.sin(phase)*run;
    const height=.967+.003*breath-run*(.079+.032*Math.cos(phase*2))-.065*cut-.028*hurt;
    hip.position.set(.012*step-.058*dead,mix(height,.165,dead),-.057*cut+.045*hurt+.05*dead);
    hip.rotation.set(.11*dead,.075*step+.18*draw*(1-2*swing),dead*1.4);
    chest.rotation.set(-.057-.28*run-.14*cut+.103*shot+.11*hurt+aim*.18-.31*dead,
      -.23*step+.22*fire+draw*(.74-1.42*swing),-.045*step-.12*strafe+.09*hurt+.006*breath);
    mask.rotation.set(.082+.21*run+.014*breath+aim*.73-.09*shot-.18*hurt-.34*dead,
      -.72*chest.rotation.y+.04*Math.sin(t*.9),-.35*chest.rotation.z);
    blade.visible=slash>.12&&slash<.89;
    caster.visible=!blade.visible;mount.visible=!blade.visible;
    for(const {s,thigh,shin,boot,arm,fore,hand} of parts) {
      // Inverse knee solve: the support foot shares a fixed floor with its mate;
      // only the recovery step rises. Preserve the heel as the foot rolls.
      const c=Math.cos(phase)*s,lift=Math.max(0,Math.sin(phase)*s);
      const z=.063*s*(1-run)+.336*c*run-.077*s*cut;
      const x=.057*s+.074*strafe*c*run;
      const y=height-.101-.198*lift*lift*run;
      const a=Math.hypot(y,x),distance=Math.min(.8888,Math.hypot(a,z));
      const bend=Math.acos(Math.max(-1,Math.min(1,(distance*distance-.451**2-.438**2)/(2*.451*.438))));
      const pitch=Math.atan2(-z,a)+Math.atan2(.438*Math.sin(bend),.451+.438*Math.cos(bend));
      const spread=Math.atan2(x,y);
      thigh.rotation.set(mix(pitch,.35+s*.2,dead),0,mix(spread,.15*s,dead),'ZXY');
      shin.rotation.x=mix(-bend,-.68,dead);
      boot.rotation.set(bend-pitch-.46*run*lift*c,-s*.095,-spread,'XZY');
      const right=s===1;
      const upper=.046-.59*c*run-.21*run+.03*breath;
      const elbow=(right?.32:.43)+.61*run;
      const armPitch=mix(upper,right?1.17+aim*.85:.66+aim*.64,fire);
      const elbowPitch=mix(elbow,right?.48:.86,fire);
      arm.rotation.set(mix(armPitch,right?.52+.86*Math.sin(swing*pi):-.46,draw)-.08*dead,
        mix((right?.11:-.28)*fire,right?1.14-2.27*swing:-.54,draw),
        s*(.125+.047*run+.14*fire)+draw*(right?.08:.04)+s*dead*.26,'YXZ');
      fore.rotation.set(mix(elbowPitch,right?1.16-.88*swing:.82,draw),0,-s*(.06+(right?.12:.75)*fire));
      hand.rotation.set(-arm.rotation.x-fore.rotation.x+mix(-.95+.2*run+.28*c*run,aim*.85+.1*shot,fire),
        0,-arm.rotation.z-fore.rotation.z,'ZXY');
      if(right&&draw>0)hand.rotation.x=mix(hand.rotation.x,.55-.83*swing-arm.rotation.x-fore.rotation.x,draw);
    }
  }
  function dispose() {
    if(disposed)return;
    disposed=true;
    root.removeFromParent();
    if(--source.count===0){
      source.root.traverse(o=>o.geometry?.dispose());
      source.shell.dispose();source.lamps.dispose();designs.delete(echo);
    }
  }
  update(0);
  return {root,update,dispose,head:mask,muzzle:find('muzzle'),bladeTip:find('bladeTip')};
}
