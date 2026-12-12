// Blackout Bureau | articulated mechanical actors. Model space: feet at zero, forward -Z.
// Each rigid panel is authored against its own pivot, then baked into two draw calls:
// a lit metal shell and an unlit optic batch. Geometry is shared between identical units.
import * as T from './vendor/three.module.js';

const TAU = Math.PI * 2, HALF = Math.PI / 2;
const black=0x0e151e, rubber=0x1d2631, steel=0x53616c, trim=0x98a7b2, bone=0xe3e3d9;
const designs = {
  // nominal height, armor, enamel, high-intensity color, frame width
  guard:    [1.93,0x43586a,0xb6c4ca,0xff5734,1.00],
  rusher:   [1.91,0x343d4a,0xe76535,0xff793c, .93],
  shield:   [2.00,0x414c59,0xeaaa3b,0xffbb38,1.11],
  heavy:    [2.05,0x354353,0x9b3c35,0xff422c,1.19],
  breaker:  [2.60,0x48515a,0xd99531,0xffcc55,1.27],
  warden:   [2.72,0x672836,0xd34444,0xff4268,1.13],
  hunter:   [2.53,0x522d38,0xdf653d,0xff9b45, .98],
  furnace:  [2.68,0x432331,0xb83f37,0xff702d,1.14],
  oracle:   [2.56,0x3d3a5e,0xa399da,0xb592ff, .95],
  weaver:   [2.66,0x394958,0xd5e3f0,0x75e9ff, .94],
  revenant: [2.70,0x384460,0xb4c6e4,0xf970ae,1.02],
  censor:   [2.66,0x2f253e,0x7e344c,0xff5078, .99],
  proxy:    [2.57,0x435856,0xcfd6c6,0xaeff71,1.03]
};
const templates = new Map();
const clamp = (v, lo=0, hi=1) => Math.max(lo,Math.min(v,hi));
const glyph = new T.Color(), v = new T.Vector3(), rot = new T.Euler();
const round = new Map();

function build(kind) {
  const [height,coat,paint,light,w] = designs[kind];
  const boss = height > 2.1, mage = kind==='weaver'||kind==='censor';
  const hover = kind==='warden'||kind==='furnace'||mage;
  const bulk = kind==='heavy'||kind==='breaker', siege=kind==='breaker'||kind==='furnace';
  const runner = kind==='rusher', knight=kind==='revenant', doc=kind==='proxy';
  const hasShield = kind==='shield'||kind==='hunter'||knight;
  const nodes=[], arrays=[0,1].map(()=>({p:[],c:[],i:[],t:[]}));
  function pivot(name,parent,x,y,z) {
    const id=nodes.length, ref=nodes[parent];
    nodes.push({id,name,parent,x,y,z, X:x+(ref?.X||0),Y:y+(ref?.Y||0),Z:z+(ref?.Z||0)});
    return id;
  }
  function fill(b,col,pts,tri,x,y,z,rx=0,ry=0,rz=0,lit=false) {
    const a=arrays[+lit], n=nodes[b], off=a.p.length/3;
    glyph.setHex(col); rot.set(rx,ry,rz,'YXZ');
    for(let j=0;j<pts.length;j+=3) {
      v.set(pts[j],pts[j+1],pts[j+2]).applyEuler(rot);
      a.p.push(n.X+x+v.x,n.Y+y+v.y,n.Z+z+v.z);
      a.c.push(glyph.r,glyph.g,glyph.b);a.i.push(b,0,0,0);
    }
    for(const i of tri)a.t.push(i+off);
  }
  // Eight-sided armor lofts: stations are [height, width, depth, lateral rake, forward rake].
  function loft(b,c,x,y,z,rows,rx=0,ry=0,rz=0,lit=false,cut=.18) {
    const pts=[],tri=[];
    for (const [h,width,depth,dx=0,dz=0] of rows) {
      const u=width*.5,d=depth*.5,corner=Math.min(width,depth)*cut;
      for(const [px,pz] of [[-u+corner,-d],[u-corner,-d],[u,-d+corner],[u,d-corner],[u-corner,d],[-u+corner,d],[-u,d-corner],[-u,-d+corner]])
        pts.push(px+dx,h,pz+dz);
    }
    for(let l=0;l<rows.length-1;l++)for(let j=0;j<8;j++){
      const i=l*8+j,k=l*8+(j+1)%8;tri.push(i,i+8,k+8,i,k+8,k);
    }
    const end=8*(rows.length-1);
    for(let k=1;k<7;k++)tri.push(0,k,k+1,end,end+k+1,end+k);
    fill(b,c,pts,tri,x,y,z,rx,ry,rz,lit);
  }
  function panel(b,c,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,lit=false){
    loft(b,c,x,y,z,[[-sy*.5,sx,sz],[sy*.5,sx,sz]],rx,ry,rz,lit);
  }
  function lamp(b,c,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
    panel(b,c,x,y,z,sx,sy,sz,rx,ry,rz,true);
  }
  // Low-poly hub; axis defaults to +Z. The optic stack is visible at gameplay distance.
  function disc(b,c,x,y,z,r,len,rx=0,ry=0,lit=false,sides=10) {
    let cache=round.get(sides);
    if(!cache) {
      const pts=[],tri=[];
      for(let k=0;k<2;k++)for(let j=0;j<sides;j++)
        pts.push(Math.cos(TAU*j/sides),Math.sin(TAU*j/sides),k-.5);
      for(let j=0;j<sides;j++){const k=(j+1)%sides;tri.push(j,k,k+sides,j,k+sides,j+sides);}
      for(let j=1;j<sides-1;j++)tri.push(0,j+1,j,sides,sides+j,sides+j+1);
      cache={pts,tri};round.set(sides,cache);
    }
    fill(b,c,cache.pts.map((n,i)=>n*(i%3===2?len:r)),cache.tri,x,y,z,rx,ry,0,lit);
  }
  function optic(b,x,y,z,r,c=light){
    disc(b,black,x,y,z,r,.044);disc(b,steel,x,y,z-.026,r*.79,.016);
    disc(b,c,x,y,z-.036,r*.56,.012,0,0,true);
    disc(b,0xfff4d4,x,y,z-.044,r*.23,.006,0,0,true);
  }
  function rim(b,c,x,y,z,r,width,segments,lit=false,skip=0) {
    for(let j=0;j<segments;j++){
      if(skip && j%skip===0)continue;
      const a=j*TAU/segments;
      panel(b,c,x+Math.sin(a)*r,y+Math.cos(a)*r,z,2*r*Math.tan(Math.PI/segments)*.96,width,width,0,0,-a,lit);
    }
  }
  // Neutral pose has straight bones; each limb is separately weighted and articulated.
  const base=pivot('base',-1,0,0,0), pelvis=pivot('pelvis',base,0,.97,0);
  const torso=pivot('torso',pelvis,0,.102,0), head=pivot('head',torso,0,.558,-.024);
  const pack=pivot('pack',torso,0,.332,.14);
  loft(pelvis,rubber,0,0,0,[[-.072,.295*w,.195],[.05,.366*w,.23],[.14,.27*w,.19]]);
  panel(pelvis,coat,0,.058,0,.39*w,.069,.262);
  panel(pelvis,steel,0,.06,-.133,.121,.067,.028);
  lamp(pelvis,light,0,.06,-.15,.066,.011,.005);
  // Flexible abdomen below a layered convex cuirass, with floating clavicles.
  loft(torso,black,0,0,0,[[0,.261*w,.17],[.18,.292*w,.20],[.284,.39*w,.224]]);
  for(let i=0;i<3;i++)panel(torso,i===2?steel:coat,0,.055+.063*i,-.094,.238*w+.025*i,.047,.051,-.1);
  loft(torso,coat,0,0,0,[[.16,.295*w,.192],[.345,.484*w,.294,0,-.011],[.473,.478*w,.257],[.527,.328*w,.216]]);
  for(const s of [-1,1]){
    loft(torso,bulk?paint:steel,s*.129*w,0,-.104,[[.279,.132*w,.093,-s*.022,-.008],
      [.414,.209*w,.119,0,-.005],[.477,.192*w,.083,0,.01]],0,-s*.18,-s*.049);
    panel(torso,paint,s*.137*w,.442,-.166,.17*w,.033,.023,0,-s*.17,s*.16);
    lamp(torso,light,s*.14*w,.379,-.173,.079,.012,.014,0,-s*.18,s*.16);
    panel(pelvis,coat,s*.194*w,-.01,.005,.065,.182,.202,0,0,s*.13);
    panel(pelvis,black,s*.154*w,.01,-.114,.079,.117,.038);
    panel(pelvis,trim,s*.154*w,.026,-.136,.054,.016,.007);
  }
  optic(torso,0,.33,-.16,kind==='furnace'?.145:boss?.082:.055);
  panel(pack,rubber,0,.011,.05,.305*w,.335,.14);
  for(const s of [-1,1]){
    panel(pack,coat,.125*w*s,.021,.115,.074,.297,.095);
    lamp(pack,light,.125*w*s,.032,.165,.023,.17,.015);
  }
  disc(torso,black,0,.548,0,.083,.146,HALF);
  // Crown and cheeks frame a recessed, uninterrupted slit on the patrol models.
  loft(head,rubber,0,0,0,[[.003,.118,.126,0,-.034],[.063,.18,.20,0,-.031],[.176,.185,.211],[.215,.159,.171]]);
  loft(head,knight||kind==='weaver'?bone:coat,0,0,.003,[[.108,.194,.222,0,-.006],[.184,.221,.252,0,-.009],
    [.235,.179,.204,0,.002],[.247,.127,.153,0,.001]]);
  panel(head,black,0,.126,-.124,.19,.065,.051,.08);
  lamp(head,kind==='guard'||kind==='shield'?0xff482b:light,0,.129,-.152,.154,.024,.013);
  lamp(head,0xfff3cb,0,.129,-.16,.053,.009,.004);
  if(kind!=='weaver' && !doc){
    loft(head,steel,0,0,-.122,[[.019,.064,.049],[.083,.12,.061,0,-.003],[.099,.092,.04]]);
    for(let k=0;k<3;k++)panel(head,black,0,.043+.016*k,-.156,.051+.008*k,.007,.004);
  }
  for(const s of [-1,1]){
    disc(head,black,.098*s,.116,.003,.062,.042,0,HALF);
    disc(head,paint,.12*s,.116,.003,.04,.009,0,HALF);
    panel(head,paint,s*.081,.072,-.085,.04,.104,.069,-.15,-s*.2,-s*.24);
  }
  if(!mage&&!doc)panel(head,paint,0,.182,-.136,.205,.027,.055,-.15);
  if(kind==='guard'){
    panel(head,steel,.105,.224,.041,.017,.164,.024,.13);
    lamp(head,light,.105,.299,.052,.02,.011,.022);
  }
  // Two-link legs with tracked boots on the breaker. Hover units have a segmented
  // skirt and thrusters instead; there are no hidden humanoid feet under the armor.
  if(!hover)for(const s of [-1,1]){
    const hip=pivot('hip'+s,pelvis,s*.109*w,-.014,0);
    const knee=pivot('knee'+s,hip,0,-.427,0);
    const foot=pivot('foot'+s,knee,0,-.42,0);
    panel(hip,rubber,0,-.213,0,.132*w,.411,.128);
    loft(hip,coat,0,0,-.015,[[-.376,.126*w,.12],[-.29,.174*w,.177],[-.11,.193*w,.189],[-.069,.155*w,.147]]);
    panel(hip,paint,s*.072*w,-.21,-.046,.037,.18,.11,.02,0,-.035*s);
    panel(hip,steel,0,-.3,-.099,.127,.021,.024);
    disc(knee,black,0,0,0,.083,.174*w,0,HALF);
    disc(knee,trim,s*.092*w,0,0,.043,.011,0,HALF);
    loft(knee,bulk?paint:steel,0,0,-.082,[[-.096,.097,.055],[-.014,.157*w,.108],[.055,.133*w,.083]]);
    panel(knee,rubber,0,-.24,.008,.108*w,.347,.126);
    loft(knee,coat,0,0,.009,[[-.38,.125*w,.145],[-.293,.144*w,.171],[-.146,.177*w,.206,0,.009],[-.077,.155*w,.163]]);
    loft(knee,steel,0,0,-.081,[[-.36,.068,.04],[-.162,.122*w,.063],[-.108,.094,.061]]);
    lamp(knee,light,s*.027,-.215,-.113,.012,.092,.011);
    panel(foot,black,0,-.081,-.049,.163*w,.047,.296);
    loft(foot,coat,0,0,-.01,[[-.064,.167*w,.288,0,-.044],[.011,.163*w,.226,0,-.02],[.071,.129*w,.147]]);
    panel(foot,steel,0,-.034,-.163,.14*w,.037,.066,.22);
    if(kind==='breaker'){
      panel(foot,black,s*.1,-.018,0,.146,.15,.464);
      for(let i=-2;i<=2;i++)disc(foot,steel,s*.18,-.028,i*.085,.046,.027,0,HALF);
      for(let i=-3;i<=3;i++)panel(foot,paint,s*.105,-.078,i*.066,.155,.027,.026);
    }
  }
  if(hover) {
    const veil = kind==='furnace'||mage;
    loft(pelvis,rubber,0,0,0,[[-.33,.15,.132],[-.1,.32*w,.24],[.04,.33*w,.22]]);
    for(const s of [-1,1]) {
      loft(pelvis,coat,.145*s,0,0,[[-.473,.139,.179,.104*s,.043],[-.12,.209,.276,.022*s,0],[.045,.165,.24]]);
      disc(pelvis,steel,.238*s,-.458,.041,.084,.106,HALF);
      disc(pelvis,light,.238*s,-.523,.041,.061,.04,HALF,0,true);
      lamp(pelvis,light,.20*s,-.25,-.113,.023,.244,.018,-.11,0,.23*s);
    }
    for(let i=0;i<(veil?7:3);i++){
      const t=i-(veil?3:1), x=t*(veil?.079:.16);
      const b=pivot('tail'+i,pelvis,x,-.017,veil?.114:.04);
      const bottom=veil?-.795+.056*(i%3):-.58+.043*(i%2);
      loft(b,i%2?coat:paint,0,0,0,[[bottom,.015,.025,x*.65,.21],[bottom+.155,.079,.041,x*.56,.19],[-.14,.103,.075],[-.04,.106,.072]]);
      lamp(b,light,x*.52,bottom+.156,.168,.014,.166,.011,-.28,0,.17*t);
    }
  }

  const armed=!runner&&!knight&&!mage&&!doc;
  for(const s of [-1,1]){
    const side=s===1, gun=side&&armed;
    const a=pivot('arm'+s,torso,s*.286*w,.42,0), f=pivot('fore'+s,a,0,-.318,0);
    disc(a,black,0,0,0,.104,.168,0,HALF);
    panel(a,rubber,0,-.145,0,.123,.3,.13);
    loft(a,coat,0,0,0,[[-.273,.121,.125],[-.193,.137,.17],[-.043,.151,.157]]);
    loft(a,paint,s*.024,0,0,[[-.104,.214*w,.232,s*.014,0],[.047,.215*w,.244],[.121,.135*w,.192,-s*.013,0]]);
    panel(a,coat,s*.035,.011,-.106,.164*w,.055,.051);
    lamp(a,light,s*.035,.012,-.135,.106*w,.014,.007);
    for(let i=0;i<2;i++)panel(a,i?trim:rubber,s*.014,-.15-i*.027,0,.151,.018,.174);
    disc(f,black,0,0,0,.071,.149,0,HALF);
    disc(f,steel,s*.077,0,0,.041,.015,0,HALF);
    loft(f,coat,0,0,0,[[-.306,.117,.13],[-.227,.141,.146],[-.104,.17,.187],[-.029,.147,.147]]);
    panel(f,steel,s*.064,-.152,0,.05,.224,.113,0,0,-s*.08);
    panel(f,black,0,-.302,0,.131,.05,.14);
    panel(f,rubber,0,-.37,-.013,.107,.133,.112);
    for(let j=0;j<4;j++)panel(f,steel,0,-.331-.028*j,-.067,.099,.022,.032);
    panel(f,coat,-s*.048,-.349,-.049,.04,.077,.07,.27);
    if(gun){
      // Fictional energy focus: recessed glow held between asymmetric armor prongs.
      const rad=bulk?.111:.076;
      disc(f,black,.054,-.292,.066,rad,.41,HALF);
      disc(f,steel,.054,-.417,.066,rad*1.12,.19,HALF);
      disc(f,rubber,.054,-.517,.066,rad,.02,HALF);
      disc(f,light,.054,-.533,.066,rad*.64,.019,HALF,0,true);
      disc(f,0xfff4df,.054,-.546,.066,rad*.29,.009,HALF,0,true);
      for(const k of [-1,1]){
        panel(f,coat,.054+k*rad,-.329,.066,.039,.451,rad*1.4);
        lamp(f,light,.054+k*(rad+.021),-.336,.068,.008,.19,.023);
      }
    }
    if(runner){
      loft(f,paint,.082*s,0,0,[[-.692,.013,.02,.038*s,-.159],[-.37,.051,.102,.011*s,-.041],[-.107,.056,.097]]);
      lamp(f,light,.112*s,-.47,-.115,.019,.41,.023,.39,0,s*.06);
    }
    if(knight&&side){
      const blade=pivot('saber',f,0,-.367,-.026);
      panel(blade,paint,0,0,-.064,.259,.052,.054);
      panel(blade,steel,0,0,.02,.041,.047,.296);
      loft(blade,bone,0,0,-.082,[[-.983,.009,.006],[-.795,.058,.024],[0,.078,.04]],HALF);
      lamp(blade,light,0,0,-.551,.019,.044,.874);
    }
  }

  if(hasShield) {
    const b=pivot('buckler',torso,-.257,.039,-.434);
    if(kind==='shield') {
      loft(b,coat,0,0,0,[[-.549,.444,.08],[-.414,.66,.118],[.431,.66,.14],[.545,.499,.092]]);
      for(const s of [-1,1]){
        panel(b,paint,.28*s,.002,-.063,.068,.863,.066);
        panel(b,rubber,.115*s,-.119,-.082,.153,.56,.044);
        lamp(b,light,.115*s,-.123,-.11,.031,.42,.017);
      }
      panel(b,black,0,.278,-.086,.449,.1,.031);lamp(b,light,0,.278,-.107,.374,.021,.016);
      panel(b,paint,0,-.441,-.062,.417,.063,.054);
    } else {
      const r=knight?.333:.391;
      disc(b,black,0,0,0,r,.08,0,0,false,16);
      disc(b,paint,0,0,-.051,r*.93,.057,0,0,false,16);
      disc(b,coat,0,0,-.094,r*.79,.045,0,0,false,16);
      rim(b,light,0,0,-.128,r*.69,.022,18,true,3);
      for(let j=0;j<(knight?6:8);j++){
        const a=TAU*j/(knight?6:8);
        panel(b,knight?steel:paint,Math.sin(a)*r*.48,Math.cos(a)*r*.48,-.119,.061,r*.42,.038,0,0,-a);
      }
      optic(b,0,0,-.149,r*.296);
    }
  }
  if(siege)for(const s of [-1,1]){
    const rack=pivot('rack'+s,pack,.315*s,.201,.054);
    const num=kind==='furnace'?3:2;
    for(let j=0;j<num;j++){
      const x=(j-(num-1)/2)*.157*s, y=.039-(j%2)*.059;
      panel(rack,coat,x,y,0,.148,.163,.439,-.16);
      panel(rack,paint,x,y+.013,-.135,.152,.165,.045,-.16);
      disc(rack,rubber,x,y-.033,-.226,.069,.059);
      disc(rack,light,x,y-.033,-.259,.041,.012,0,0,true);
    }
  }
  if(kind==='warden'){
    // Six independent flight vanes fold out from the shoulder turbine.
    for(const s of [-1,1])for(let i=0;i<3;i++){
      const b=pivot('wing'+s+':'+i,pack,s*(.244+.114*i),.146-.13*i,.155);
      loft(b,paint,0,0,0,[[-.142,.079,.117],[.071,.174,.179],[.441-.05*i,.099,.153],[.527-.05*i,.024,.053]]);
      lamp(b,light,0,.197,-.091,.028,.26,.019);
      panel(b,steel,0,.04,-.09,.095,.036,.025);
    }
    for(const s of [-1,1])panel(head,paint,s*.113,.199,-.044,.034,.235,.052,.3,0,-s*.61);
  }
  if(kind==='rusher'||kind==='hunter'||knight){
    for(const s of [-1,1]){
      loft(head,paint,s*.088,.13,.01,[[0,.068,.101],[.058,.068,.102,.026*s,.04],[.169,.011,.017,.073*s,.165]]);
    }
    if(knight)loft(head,steel,0,.16,.01,[[0,.057,.193],[.142,.039,.162],[.25,.011,.048,0,.051]]);
  }
  if(kind==='oracle'||mage){
    const halo=pivot('halo',torso,0,.552,.248);
    const crystal=kind==='weaver', count=kind==='oracle'?6:crystal?7:9;
    rim(halo,steel,0,0,0,.378,.025,36);
    rim(halo,light,0,0,-.018,.354,.011,36,true,3);
    for(let j=0;j<count;j++){
      const t=TAU*(j+(crystal?.5:0))/count, r=.44;
      loft(halo,paint,r*Math.sin(t),r*Math.cos(t),0,[[-.096,.019,.042],[.009,.091,.076],[.127,.009,.021]],0,0,-t);
      lamp(halo,light,r*Math.sin(t),r*Math.cos(t),-.043,.032,.07,.012,0,0,-t);
    }
    if(crystal){
      loft(head,bone,0,0,-.14,[[.002,.064,.054],[.105,.17,.061],[.209,.177,.054],[.233,.125,.035]]);
      lamp(head,0x267795,0,.137,-.173,.018,.149,.009);
      panel(head,black,0,.122,-.178,.125,.017,.01);
    } else if(kind==='censor'){
      loft(head,0x1e1d2a,0,0,.04,[[-.05,.361,.276],[.13,.302,.25],[.29,.208,.214,0,-.062],[.345,.063,.09,0,-.071]]);
      panel(head,black,0,.104,-.126,.207,.223,.045);
      lamp(head,light,0,.12,-.153,.026,.17,.018);
      lamp(head,light,0,.119,-.154,.112,.019,.02);
    }
  }
  if(doc){
    for(const s of [-1,1]){
      optic(head,.054*s,.128,-.144,.058,light);
      panel(head,black,s*.05,.032,-.115,.056,.073,.068);
      for(let j=0;j<2;j++){
        const x=s*(.177+j*.112), y=.181-j*.064;
        disc(pack,steel,x,y,.035,.066,.479,HALF);
        disc(pack,light,x,y+.048,.035,.069,.223,HALF,0,true);
        for(const k of [-1,1])disc(pack,black,x,y+.046+k*.138,.035,.076,.046,HALF);
      }
      loft(pelvis,bone,s*.173,0,.043,[[-.477,.155,.123,s*.114,.077],[-.201,.151,.128,s*.049,.036],[.059,.106,.132]]);
    }
    panel(head,bone,0,.222,-.015,.232,.077,.257);
    lamp(head,light,0,.221,-.149,.079,.017,.011);
    lamp(head,light,0,.221,-.149,.017,.059,.012);
  }
  const batches=arrays.map(a=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(a.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(a.c,3));
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(a.i,4));
    const weights=new Float32Array(a.i.length);for(let i=0;i<weights.length;i+=4)weights[i]=1;
    g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
    g.setIndex(a.t);g.computeVertexNormals();
    return g;
  });
  return {nodes,batches,height,hover,mage,runner,knight,armed,hasShield,bulk,siege};
}

export function createHostile(kind='guard'){
  if(!Object.hasOwn(designs,kind))kind='guard';
  if(!templates.has(kind))templates.set(kind,build(kind));
  const rig=templates.get(kind), root=new T.Group(), bones=[], j={};
  root.name='Bureau / '+kind;
  for(const n of rig.nodes){
    const joint=new T.Bone();joint.name=n.name;joint.position.set(n.x,n.y,n.z);
    (bones[n.parent]||root).add(joint);bones.push(joint);j[n.name]=joint;
  }
  root.updateMatrixWorld(true);
  const skeleton=new T.Skeleton(bones);
  const shell=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.54,metalness:.37});
  const optic=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  for(const [index,material] of [shell,optic].entries()){
    const m=new T.SkinnedMesh(rig.batches[index],material);
    m.bind(skeleton,new T.Matrix4());
    m.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.62);
    m.castShadow=!index;m.receiveShadow=!index;root.add(m);
  }
  const scale=rig.height/1.88;
  root.scale.setScalar(scale);
  let clock=0,phase=0;
  function update(dt=0,state={}){
    const speed=clamp(state.speed||0), hurt=clamp(state.hurt||0), dead=clamp(state.dead||0);
    const shot=clamp(state.shoot||0), slash=clamp(state.slash||0), swing=Math.sin(slash*Math.PI);
    const turn=clamp(state.strafe||0,-1,1), aim=clamp(state.aim||0,-1,1);
    const hot=state.phase?1:0;
    clock+=dt;const t=state.time??clock;
    phase+=dt*(5+speed*7);
    const stride=Math.sin(phase)*speed, stomp=Math.abs(stride);
    const floating=rig.hover, berserk=kind==='proxy'&&hot;
    j.base.rotation.x=-dead*1.37;
    j.base.position.y=dead*.18;
    j.pelvis.position.y=.97+(floating?.043*Math.sin(2.7*t):-.048*stomp-.008*Math.sin(t*3))-dead*.22;
    j.pelvis.rotation.y=stride*.085;
    j.torso.rotation.set(-.038-speed*(rig.runner?.34:.135)+.12*hurt+.075*shot-aim*.28-.14*swing,
      -.15*stride-.11*turn+.64*Math.sin(slash*TAU)*swing,-.094*turn+.06*hurt);
    j.head.rotation.set(.024+.045*speed+aim*.76+.019*Math.sin(1.9*t)+hurt*.24,
      .067*stride+.049*Math.sin(1.21*t),.06*turn);
    shell.emissive.setRGB(hurt*.64+.01*hot,hurt*.13,hurt*.08);
    optic.color.setScalar(1+.08*Math.cos(4*t)+shot*.85+hot*.15);
    for(const s of [-1,1]){
      const a=j['arm'+s], f=j['fore'+s], step=s*stride;
      if(!floating){
        const bend=.17+speed*.2+Math.max(0,-s*Math.cos(phase))*.7*speed;
        j['hip'+s].rotation.set(.104+step*.51+bend*.36,0,s*(.063+speed*.022)+turn*.19);
        j['knee'+s].rotation.x=-bend;
        j['foot'+s].rotation.set(-.104-step*.32+bend*.64,0,-s*.063);
      }
      if(s===1&&rig.armed){
        a.rotation.set(.31+shot*.19+aim*.4+.58*swing+step*.063,-.19,-.063);
        f.rotation.set(1.20+aim*.28-.1*shot-.43*swing,0,0);
      }else if(s===-1&&rig.hasShield){
        a.rotation.set(.38,.07,-.13);f.rotation.set(1.35,0,-.14);
      }else{
        const raise=rig.mage?.37+shot*.27:berserk?.45:rig.knight?.28:0;
        a.rotation.set(.02-step*.58+raise+swing*(s>0?1.48:.45),s*.145,
          s*(rig.mage?.65:berserk?.47:.17)+s*.1*shot);
        f.rotation.set(.339+speed*.427+.34*swing+.23*shot,0,0);
        a.scale.setScalar(berserk?1.28:1);
      }
      if(rig.siege)j['rack'+s].rotation.x=aim*.24-.065+shot*.13;
      if(kind==='warden')for(let i=0;i<3;i++){
        const b=j['wing'+s+':'+i];
        b.rotation.z=-s*(.32+.39*i+.09*Math.sin(t*2+i)+shot*.31+hot*.11);
        b.rotation.x=.28+Math.sin(t*2.1+s+i)*.11;
      }
    }
    if(j.buckler){
      j.buckler.rotation.set(.065+hurt*.16,.165+.25*swing,.08*Math.cos(t*2));
      j.buckler.position.x=-.245+.023*Math.sin(phase)*speed-.14*swing;
    }
    if(j.saber)j.saber.rotation.x=.08+.91*swing;
    if(j.halo)j.halo.rotation.z=t*(kind==='censor'?-.29:.23)+shot*.057;
    if(floating)for(let i=0;i<7;i++){
      const b=j['tail'+i];if(!b)break;
      b.rotation.set(-speed*.46-.079*Math.sin(t*3+i),0,.05*Math.cos(t*2.8+i));
    }
  }
  update();
  return {root,update,height:rig.height,dispose(){root.removeFromParent();skeleton.dispose();shell.dispose();optic.dispose();}};
}
