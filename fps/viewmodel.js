import * as THREE from './vendor/three.module.js';

// Camera-space M-07 rig. Dimensions are in metres; all the hard surfaces are
// swept polygon profiles, baked into a pair of draw calls per moving part.
const V = THREE.Vector3;
const clamp = n => Math.max(0, Math.min(1, n || 0));
const ease = n => { const t = clamp(n); return t*t*(3-2*t); };
const TAU = 2*Math.PI;
const carbon = 0x282832, black = 0x0f1019, rubber = 0x211f27, gunmetal = 0x47434a;
const steel = 0x777078, silver = 0xcbc8c4, ivory = 0xe3d9c9;
const red = 0x742733, brass = 0xb98956, gilt = 0xedc994, aqua = 0x5de9e3, ice = 0xd6ffff, amber = 0xffbb5c;

function group(parent) {
  const node = new THREE.Group();
  parent.add(node);
  return node;
}

function profiles(parent, materials) {
  const batches = new Map(), colors = new Map();
  function sweep(rows, color, light = 0, matrix) {
    const mat = materials[light];
    if (!batches.has(mat)) batches.set(mat, {vertices:[], rgb:[], sheets:[]});
    const {vertices, rgb} = batches.get(mat);
    if (!colors.has(color)) colors.set(color, new THREE.Color(color));
    const c = colors.get(color);
    const rings = rows.map(([x,y,z,w,h,r]) => {
      const a = w/2, b = h/2, d = Math.min(r, a*.92, b*.92);
      return [[-a+d,-b],[a-d,-b],[a,-b+d],[a,b-d],[a-d,b],[-a+d,b],[-a,b-d],[-a,-b+d]]
        .map(([u,v]) => {
          const p = new V(x+u,y+v,z);
          return matrix ? p.applyMatrix4(matrix) : p;
        });
    });
    const tri = (a,b,d,k=1) => {
      vertices.push(a.x,a.y,a.z,b.x,b.y,b.z,d.x,d.y,d.z);
      for(let i=0;i<3;i++) rgb.push(c.r*k,c.g*k,c.b*k);
    };
    const first = rings[0], last = rings[rings.length-1];
    for(let i=1;i<7;i++) {
      tri(first[0],first[i+1],first[i]); tri(last[0],last[i],last[i+1]);
    }
    for(let k=1;k<rings.length;k++) {
      const a=rings[k-1], b=rings[k];
      for(let i=0;i<8;i++) {
        const j=(i+1)%8, shade = light ? 1 : [ .76,.9,1,1.12,1.06,1.2,1,.88 ][i];
        tri(a[i],a[j],b[j],shade); tri(a[i],b[j],b[i],shade);
      }
    }
  }
  function plate(x,y,z,w,h,l,color,r=.003,light=0,rz=0) {
    const rad = Math.min(r,w*.42,h*.42), q = Math.min(rad*.36,l*.26);
    const loc = rz ? new THREE.Matrix4().makeRotationZ(rz).setPosition(x,y,z) : null;
    if(loc){ x=0;y=0;z=0; }
    const rows=[[x,y,z-l/2+q,w,h,rad],[x,y,z+l/2-q,w,h,rad]];
    if(q>0.00055 && !light) {
      rows.unshift([x,y,z-l/2,w-q*2,h-q*2,rad*.75]);
      rows.push([x,y,z+l/2,w-q*2,h-q*2,rad*.75]);
    } else {rows[0][2]-=q;rows[1][2]+=q;}
    sweep(rows,color,light,loc);
  }
  function rod(p, end, w, h, color, taper=1, light=0) {
    const start=new V(...p), ray=new V(...end).sub(start), length=ray.length();
    const rot = new THREE.Quaternion().setFromUnitVectors(new V(0,0,1),ray.normalize());
    const mx = new THREE.Matrix4().makeRotationFromQuaternion(rot).setPosition(start);
    const b = Math.min(w,h)*.28;
    sweep([[0,0,0,w,h,b],[0,0,length,w*taper,h*taper,b*taper]],color,light,mx);
  }
  // A sheet made from rows of points. Adjacent rows share vertices, so the
  // light slides across the curved metal instead of breaking at each facet.
  function shell(rows, color, closed=false) {
    const mat=materials[0];
    if(!batches.has(mat))batches.set(mat,{vertices:[],rgb:[],sheets:[]});
    batches.get(mat).sheets.push({rows,color,closed});
  }
  function finish() {
    const meshes=[];
    for(const [mat,b] of batches) {
      const g=new THREE.BufferGeometry();
      if(b.sheets.length){
        // Keep the hard creases of the original sweeps independent.
        const index=Array.from({length:b.vertices.length/3},(_,i)=>i);
        for(const {rows,color,closed} of b.sheets){
          const offset=b.vertices.length/3, cols=rows[0].length;
          const c=new THREE.Color(color);
          for(let j=0;j<rows.length;j++){
            for(let i=0;i<cols;i++){
              const p=rows[j][i];
              b.vertices.push(p.x,p.y,p.z);b.rgb.push(c.r,c.g,c.b);
              if(j===rows.length-1||(!closed&&i===cols-1))continue;
              const a=offset+j*cols+i,d=offset+j*cols+(i+1)%cols;
              index.push(a,a+cols,d+cols,a,d+cols,d);
            }
          }
        }
        g.setIndex(index);
      }
      g.setAttribute('position',new THREE.Float32BufferAttribute(b.vertices,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(b.rgb,3));
      g.computeVertexNormals();
      const mesh=new THREE.Mesh(g,mat);
      mesh.frustumCulled=false;
      parent.add(mesh);meshes.push(mesh);
    }
    return meshes;
  }
  return {plate,rod,sweep,shell,finish};
}

// Curved M-07 vambrace. u runs from the elbow to the wrist; a is measured
// from the top of the forearm. Each leaf has a bronze lip, shadow gap and a
// separately lofted ridge. The wrap, fasteners and cuffs follow the same arc.
function makeArm(p, from, to, side) {
  const start=new V(...from), axis=new V(...to).sub(start);
  const x=new V(0,.85,1).cross(axis).normalize(), up=axis.clone().cross(x).normalize();
  const at=(u,r,a)=>start.clone().addScaledVector(axis,u)
    .addScaledVector(x,r*Math.sin(a)).addScaledVector(up,r*Math.cos(a)*.91);
  const pt=(u,r,a)=>at(u,r,a).toArray();
  const ring=(u,r)=>Array.from({length:24},(_,i)=>at(u,r,TAU*i/24));
  const sleeve=(rings,color)=>p.shell(rings.map(pair=>ring(...pair)),color,true);
  const band=(u,v,r,t,color)=>sleeve([[u,r-.004],[u+.003,r],[v-.003,t],[v,t-.004]],color);
  sleeve([[-.58,.081],[.18,.068],[.37,.064],[.57,.058],[.75,.049],[.96,.039],[1.04,.032]],black);
  for(const u of [.235,.327]){
    const r=.073-.018*(u-.235);
    band(u,u+.074,r,r-.001,red);
    for(const a of [.008,.061])band(u+a,u+a+.007,r+.0005,r+.0005,0xb05c50);
    const edge=(v,a)=>pt(u+v,r+.001,a*side);
    for(const a of [-.07,.31])p.rod(edge(.001,a),edge(.073,a),.004,.004,brass);
    for(const v of [.002,.072])p.rod(edge(v,-.07),edge(v,.31),.004,.004,gilt);
    p.rod(edge(.038,-.07),edge(.038,.14),.003,.003,gilt);
  }
  sleeve([[.395,.061],[.41,.071],[.57,.066],[.745,.055],[.864,.048],[.874,.042]],carbon);
  // Overlapping curved scales meet in a chevron along the hand.
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const u=.4+i*.137, rad=.073-i*.007;
    function row(k,h){
      return Array.from({length:13},(_,j)=>{
        const f=s>0?j/12:1-j/12;
        const pos=u+.172*k+.068*(1-f);
        const r=rad-.008*k+Math.sin(f*Math.PI)*.005+h;
        return at(pos,r,s*(.025+f*1.85+.19*(1-k)));
      });
    }
    p.shell([row(0,-.006),row(.05,.002),row(.9,.001),row(.95,.002)],i===1?0x35333b:0x413e45);
    p.shell([row(.95,.002),row(.98,.001),row(1,-.004)],brass);
    p.shell([row(.98,.0005),row(.99,.0005)],gilt);
  }
  for(const s of [-1,1]){
    const a=.65*s;
    p.rod(pt(.515,.077,a),pt(.586,.073,.46*s),.0023,.0023,brass,.28);
    p.rod(pt(.782,.062,a),pt(.795,.049,a),.008,.008,gilt,.68);
  }
  // Raised taper with two fine gold inlays running down the spine.
  const ridge=(u,r,w)=>[-1,-.78,0,.78,1].map((f)=>at(u,r+(1-Math.abs(f))*.006,w*f));
  const spine=[ridge(.452,.076,.015),ridge(.614,.073,.31),ridge(.784,.063,.17),ridge(.863,.052,.008)];
  p.shell(spine,gunmetal);
  for(const j of [0,4])p.shell(spine.map(row=>{
    const e=row[j].clone().addScaledVector(up,.0007), q=e.clone().lerp(row[2],.11);
    return j?[q,e]:[e,q];
  }),brass);
  // Inset lozenge on the dorsal ridge, echoing the mantle clasps.
  const pin=pt(.63,.079,0);
  for(const s of [-1,1]){
    const l=pt(.601,.078,.101*s);
    p.rod(l,pin,.0028,.0028,gilt,.8);
    p.rod(l,pt(.564,.081,0),.0028,.0028,brass,.78);
  }
  p.rod(pt(.6,.078,0),pt(.6,.081,0),.006,.006,brass,.83);
  band(.852,.883,.054,.052,brass);
  band(.875,.884,.053,.053,gilt);
  for(let i=0;i<4;i++){
    const u=.888+i*.026,r=.0465-i*.0011;
    band(u,u+.02,r,r-.0005,i===1?gunmetal:carbon);
  }
  band(.987,1.011,.044,.043,brass);
}

// Three articulated phalanges with a separate dorsal plate and pivot caps.
function digit(p,joints,r,lift) {
  const top=new V(...lift).normalize();
  for(let j=0;j<joints.length-1;j++){
    const a=new V(...joints[j]),b=new V(...joints[j+1]),size=r*(1-j*.094);
    const crown=(t,d)=>a.clone().lerp(b,t).addScaledVector(top,size*d).toArray();
    p.rod(crown(-.12,0),crown(1.1,0),size,size,rubber,.9);
    p.rod(crown(.08,.37),crown(.84,.37),size*.71,size*.46,j?carbon:gunmetal,.9);
    p.rod(crown(.02,.35),crown(.02,.62),size*.37,size*.37,j?brass:gilt,.8);
  }
}

function supportHand(p) {
  makeArm(p,[-.55,-.213,.111],[-.154,-.074,-.303],-1);
  p.rod([-.165,-.077,-.289],[-.09,-.041,-.404],.079,.069,black,.99);
  // Fluted metacarpals and the four fingers curl under the fore-end.
  for(let i=0;i<4;i++){
    const z=-.352-i*.022,y=-.065+Math.sin(i*.96)*.006;
    const a=[-.168+.008*i,-.061+.005*i,-.298-.004*i];
    const b=[-.105+.007*i,y+.007,z];
    p.rod(a,b,.019,.032,i%2?carbon:gunmetal,.79);
    p.rod([a[0]-.008,a[1]+.009,a[2]],[b[0]-.008,b[1]+.009,z],.003,.003,brass,.36);
    digit(p,[b,[-.055,y-.014,z-.009],[-.012,y-.014,z-.012],[.024,y+.005,z-.016]],.022,[0,-1,.28]);
  }
  digit(p,[[-.142,-.04,-.311],[-.11,-.005,-.356],[-.091,.011,-.397],[-.075,.009,-.424]],.032,[-.6,1,.25]);
  p.rod([-.169,-.039,-.311],[-.134,-.011,-.375],.038,.014,carbon,.39);
  p.rod([-.171,-.032,-.309],[-.134,-.008,-.373],.004,.004,brass,.36);
}

function gripHand(p) {
  makeArm(p,[.159,-.203,.094],[.048,-.098,-.049],1);
  p.rod([.05,-.09,-.036],[.014,-.066,-.109],.085,.08,carbon,.9);
  for(let i=0;i<4;i++){
    const y=-.066-.019*i, z=-.124+.009*i;
    digit(p,[[.032,y,z],[-.025,y,z-.007],[-.034,y+.002,z+.02],[-.031,y+.004,z+.035]],.021,[-1,0,-.2]);
  }
  digit(p,[[.028,-.086,-.042],[-.036,-.066,-.052],[-.053,-.047,-.101]],.031,[-1,0,.15]);
}

function receiver(p) {
  const {plate:b,rod,sweep}=p;
  // A stepped octagonal reactor body, with an interrupted ceramic exoshell.
  sweep([[0,0,-.568,.1,.093,.024],[0,0,-.492,.122,.109,.022],
    [0,0,-.287,.126,.114,.022],[0,-.004,-.238,.162,.135,.023],
    [0,-.004,-.042,.17,.142,.023],[0,-.006,.011,.146,.117,.023]],carbon);
  b(0,-.051,-.357,.081,.041,.233,black,.012);
  b(0,-.088,-.089,.052,.1,.064,black,.009);
  for(let i=0;i<5;i++) b(0,-.073-i*.015,-.107+i*.006,.06,.006,.051,gunmetal,.002);
  for(const s of [-1,1]){
    b(.056*s,.006,-.418,.027,.058,.197,gunmetal,.01);
    b(.071*s,.007,-.416,.006,.028,.145,black,.002);
    b(.0745*s,.01,-.421,.003,.006,.134,aqua,.0005,1);
    for(let i=0;i<4;i++){
      b(.065*s,-.006,-.462+i*.033,.017,.078,.008,carbon,.005);
      b(.072*s,.011,-.462+i*.033,.007,.014,.008,steel,.002);
    }
    sweep([[.056*s,.016,-.296,.016,.066,.005],[.079*s,.018,-.247,.032,.082,.009],
      [.085*s,.014,-.114,.031,.078,.008],[.08*s,.013,-.083,.019,.06,.005]],steel);
    b(.089*s,.012,-.184,.023,.059,.121,ivory,.007);
    b(.093*s,-.015,-.182,.013,.017,.132,gunmetal,.003);
    b(.093*s,.024,-.092,.019,.045,.037,red,.004);
    for(let i=0;i<2;i++)rod([.103*s,.03,-.104+i*.01],[.103*s,.012,-.098+i*.01],.002,.003,ivory);
    for(let i=0;i<5;i++) {
      const z=-.23+i*.022;
      rod([.101*s,.034,z],[.101*s,.002,z+.013],.005,.009,carbon);
    }
    b(.069*s,-.045,-.163,.024,.013,.188,black,.004);
    b(.052*s,.055,-.159,.035,.024,.192,gunmetal,.007);
    for(let i=0;i<6;i++)b(.054*s,.067,-.228+i*.026,.027,.006,.01,steel,.002);
    b(.044*s,.069,-.092,.008,.005,.041,amber,.001,1);
    // Narrow wedge-shaped fin at the front, not a flat metal tube.
    sweep([[.038*s,.009,-.615,.016,.039,.006],[.057*s,.014,-.564,.025,.066,.006],
      [.064*s,.013,-.513,.028,.058,.006],[.056*s,.012,-.495,.022,.047,.006]],gunmetal);
    b(.066*s,.018,-.533,.011,.018,.041,steel,.003);
    b(.065*s,.01,-.518,.012,.007,.026,aqua,.002,1);
    b(.032*s,.05,-.426,.016,.018,.193,steel,.005);
    b(.025*s,.059,-.411,.005,.004,.169,aqua,.001,1);
    b(.025*s,.058,-.535,.014,.024,.04,carbon,.004);
    b(.025*s,.071,-.535,.007,.004,.025,amber,.001,1);
  }
  for(const [z,w,h,c] of [[-.6,.091,.077,black],[-.59,.098,.087,steel],[-.58,.101,.088,aqua],[-.566,.108,.096,carbon],[-.502,.123,.107,black],[-.493,.124,.108,brass]]){
    b(0,0,z,w,h,c===aqua?.005:.012,c,.025,c===aqua?1:0);
  }
  // Ceramic shoulder plates, ridged cap and recessed status panel.
  b(0,.05,-.296,.12,.021,.064,gunmetal,.006);
  b(0,.058,-.281,.117,.022,.018,ivory,.006);
  b(0,.062,-.182,.055,.018,.149,black,.005);
  for(let i=0;i<7;i++)b(0,.073,-.239+i*.018,.046,.007,.009,gunmetal,.002);
  b(0,.074,-.174,.005,.006,.103,aqua,.001,1);
  b(0,-.003,-.049,.173,.136,.048,gunmetal,.026);
  b(0,-.004,-.031,.177,.133,.025,ivory,.025);
  b(0,-.004,-.012,.163,.123,.023,black,.021);
  b(0,-.003,-.001,.158,.117,.018,gunmetal,.019);
  b(0,-.005,.009,.138,.098,.012,carbon,.017);
  b(0,.003,.016,.103,.067,.009,steel,.011);
  b(0,.003,.021,.098,.062,.006,black,.009);
  b(0,.004,.025,.087,.051,.004,0x102230,.005);
  for(const s of [-1,1]){
    b(.059*s,.011,.018,.006,.039,.005,black,.002);
    b(.059*s,.018,.021,.003,.016,.002,aqua,.001,1);
    for(const y of [-.029,.034]){
      b(.057*s,y,.019,.009,.009,.006,steel,.003);
      b(.057*s,y,.0225,.006,.002,.002,black,.0005,0,.65*s);
    }
  }
  for(let i=0;i<6;i++)b(-.028+i*.011,-.04,.016,.007,.007,.006,black,.001);
  b(0,.061,-.058,.065,.024,.055,black,.007);
  b(0,.076,-.056,.055,.009,.024,steel,.003);
  for(const s of [-1,1]){
    b(.026*s,.081,-.06,.012,.023,.027,gunmetal,.004);
    b(.025*s,.088,-.045,.006,.005,.004,aqua,.001,1);
  }
  // Brass moon crest on the casing, cyan tracking chevron on the readout.
  b(-.021,.007,.028,.004,.017,.002,aqua,.001,1,.63);
  b(-.021,-.004,.028,.004,.014,.002,aqua,.001,1,-.63);
  b(-.031,.002,.028,.003,.012,.002,brass,.001,1);
  b(-.006,.002,.028,.002,.034,.002,0x477687,.0004,1);
}

function swordModel(p) {
  // Covered tang and an angular circular guard. A shallow swept taper and a
  // separately modelled illuminated edge give the blade a continuous outline.
  const {plate:b,rod}=p;
  rod([0,-.182,0],[0,.066,0],.035,.035,black);
  for(let i=0;i<12;i++){
    const y=-.168+i*.018;
    b(0,y,0,.039,.012,.038,i%2?red:0x4f1925,.004,0,i%2?.22:-.22);
    b(0,y,.019,.014,.007,.002,brass,.001);
  }
  b(0,-.183,0,.044,.025,.043,brass,.006);
  b(0,.051,0,.061,.022,.061,brass,.005);
  b(0,.066,0,.166,.02,.102,carbon,.023);
  b(0,.074,0,.154,.011,.099,brass,.019);
  b(0,.087,0,.051,.019,.026,steel,.003);
  for(const side of [-1,1])b(.062*side,.069,.051,.023,.008,.004,aqua,.001,1);
  const curve=t=>.05*t*t;
  for(let i=0;i<16;i++){
    const a=i/16,b=(i+1)/16, w=.043-a*.015;
    const x=curve(a), nx=curve(b), y=.087+.89*a, ny=.087+.89*b;
    const taper=i===15?.08:.993;
    rod([x,y,0],[nx,ny+.0006,0],w,.011,steel,taper);
    rod([x-w*.16,y,.006],[nx-w*.16,ny+.0006,.006],w*.55,.004,silver,taper);
    rod([x-w*.49,y,.004],[nx-w*.49,ny+.0006,.004],.008,.01,ice,taper,1);
    rod([x+w*.09,y,.008],[nx+w*.09,ny+.0006,.008],.004,.003,aqua,taper,1);
  }
  p.rod([.051,-.078,.011],[.033,-.037,.015],.071,.075,rubber,.93);
  b(.024,-.024,.016,.072,.09,.061,carbon,.016);
  for(let i=0;i<4;i++){
    const y=-.055+i*.023;
    digit(p,[[.031,y,.028],[-.013,y,.034],[-.034,y,.012],[-.031,y,-.013]],.022,[0,0,1]);
    p.rod([.054,-.063+i*.014,.036],[.045,y,.047],.015,.015,gunmetal,.74);
  }
  digit(p,[[.05,-.054,.036],[.024,-.018,.051],[-.005,.011,.049],[-.034,.021,.032]],.031,[0,0,1]);
}

function sweepPose(node,p,aspectScale){
  const strike=ease((p-.13)/.54), draw=ease(p/.225), lower=ease((p-.6)/.29);
  const arc=Math.sin(strike*Math.PI);
  node.position.set((.23-.42*strike+.09*lower)*aspectScale,
    -.11-.69*(1-draw)-.43*lower+.025*arc-.064*strike,-.442-.084*arc);
  node.rotation.set(-.86+.43*arc,.14-.29*strike,-.88+2.61*strike+.44*lower,'ZXY');
  node.updateMatrix();
}

function makeTrail(parent) {
  const points=19, verts=new Float32Array(points*6), colors=[], indices=[];
  for(let i=0;i<points;i++){
    const t=1-i/(points-1);
    colors.push(.02,.26,.47,0,.1,.94,1,.54*t*t);
    const n=i*2;
    if(i>0) indices.push(n-2,n-1,n,n,n-1,n+1);
  }
  const geo=new THREE.BufferGeometry();
  const attr=new THREE.BufferAttribute(verts,3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position',attr);geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
  geo.setIndex(indices);
  const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,side:THREE.DoubleSide,
    depthWrite:false,blending:THREE.AdditiveBlending,fog:false,toneMapped:false}));
  mesh.frustumCulled=false;parent.add(mesh);
  const sample=new THREE.Object3D(), v=new V();
  let fiery=false;
  return (p,aspectScale,flame)=>{
    if(fiery!==!!flame){
      fiery=!!flame;
      const attr=geo.attributes.color;
      for(let i=0;i<points;i++){
        if(fiery){attr.setXYZ(i*2,.82,.06,.01);attr.setXYZ(i*2+1,1,.42,.036)}
        else{attr.setXYZ(i*2,.02,.26,.47);attr.setXYZ(i*2+1,.1,.94,1)}
      }
      attr.needsUpdate=true;
    }
    mesh.visible=p>.155 && p<.88;
    if(!mesh.visible)return;
    for(let i=0;i<points;i++) {
      const u=i/(points-1);
      sweepPose(sample,Math.max(.13,p-u*.145),aspectScale);
      v.set(0,.186+u*.27,-.014).applyMatrix4(sample.matrix).toArray(verts,i*6);
      v.set(.034,.96-u*.41,-.012).applyMatrix4(sample.matrix).toArray(verts,i*6+3);
    }
    mesh.material.opacity=(1-ease((p-.64)/.24))*ease((p-.15)/.17); attr.needsUpdate=true;
  };
}

export function createViewmodel() {
  const root = new THREE.Group(); root.name='M-07 · first person';
  const gun=group(root), fore=group(gun), blade=group(root), power=group(gun), flash=group(gun);
  const materials=[
    new THREE.MeshStandardMaterial({vertexColors:true,metalness:.34,roughness:.47,emissive:0x060910,fog:false}),
    new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false,fog:false})
  ];
  const body=profiles(gun,materials);
  receiver(body);gripHand(body);body.finish();
  const cuff=profiles(fore,materials);supportHand(cuff);cuff.finish();
  const sword=profiles(blade,materials);swordModel(sword);sword.finish();
  // The forearm pivots about the wrist, not the sword's axis. It stays
  // connected to the right shoulder even at full cross-body extension.
  const swordArm=group(root), vambrace=profiles(swordArm,materials);
  makeArm(vambrace,[0,0,.405],[0,0,0],1);
  vambrace.finish();
  const elbow=new V();
  const ribbon=makeTrail(root);
  const cell=profiles(power,materials);
  cell.plate(0,.053,-.373,.042,.046,.141,carbon,.007);
  cell.plate(0,.075,-.373,.027,.009,.124,gunmetal,.003);
  cell.plate(0,.08,-.373,.009,.004,.108,aqua,.001,1);
  cell.plate(0,.074,-.306,.025,.009,.014,brass,.003);cell.finish();
  const bloom=profiles(flash,materials);
  for(let i=0;i<8;i++){
    const f=i*TAU/8+.1,r=i%2?.074:.133;
    bloom.rod([0,0,0],[Math.cos(f)*r,Math.sin(f)*r,-.049],.031,.022,i%2?aqua:ice,.015,1);
  }
  bloom.finish();flash.position.set(0,0,-.625);
  const digits=[0x3f,6,0x5b,0x4f,0x66,0x6d,0x7d,7,0x7f,0x6f];
  const display=Array.from({length:10},(_,number)=>{
    const holder=group(gun), meter=profiles(holder,materials), color=number>1?aqua:0xff6445;
    const x=.017,y=.003,z=.028;
    [[0,.015], [.01,.0075], [.01,-.0075], [0,-.015],[-.01,-.0075],[-.01,.0075],[0,0]].forEach(([dx,dy],j)=>{
      if(digits[number] & (1<<j)) meter.plate(x+dx,y+dy,z,dx?.004:.018,dx?.012:.004,.002,color,.001,1);
    });
    for(let n=0;n<Math.min(number,6);n++)meter.plate(-.028+n*.011,-.04,.019,.005,.004,.002,color,.001,1);
    meter.finish();holder.visible=false;return holder;
  });
  let phase=0, previous=-1, elapsed=0, stride=0, lean=0;
  function update(dt,state={}) {
    const recoil=clamp(state.shoot), cut=clamp(state.slash), charge=clamp(state.burst);
    // Exponential lag eases strafes and landings without delaying attacks.
    const follow=1-Math.exp(-17*Math.max(0,dt||0));
    stride+=(clamp(state.speed)-stride)*follow;
    lean+=(Math.max(-1,Math.min(1,state.strafe||0))-lean)*follow;
    const speed=stride, reload=clamp(state.reload), strafe=lean;
    elapsed+=Math.max(0,dt||0);
    const t=Number.isFinite(state.time)?state.time:elapsed;
    const aspectScale=Math.min(1,Math.max(.42,(state.aspect||1.778)/1.38));
    const n=Math.max(0,Math.min(9,Math.floor(state.ammo??6)));
    if(n!==previous) {if(previous>=0)display[previous].visible=false;display[n].visible=true;previous=n;}
    phase+=Math.min(.066,dt||0)*(6+4.5*speed);
    const walk=Math.sin(phase)*speed, lift=Math.sin(phase*2)*speed;
    const dip=ease(cut/.145)*(1-ease((cut-.708)/.292)), roll=ease(reload/.29)*(1-ease((reload-.64)/.36));
    const drift=Math.sin(t*2.6)*.002;
    const kick=recoil*recoil*(1+.33*Math.sin(Math.PI*recoil));
    const settle=Math.sin(Math.PI*recoil)*(.95-recoil);
    const portrait=1-aspectScale;
    gun.visible=dip<.965;
    gun.position.set((.243+walk*.011-strafe*.014-.072*roll)*aspectScale,
      -.153+drift+lift*.007+kick*.014-.48*dip+.009*roll-.048*charge-.034*portrait,
      -.392+kick*.038-.093*portrait-.045*roll);
    gun.rotation.set(.074+.011*lift+.112*kick-.018*settle-.065*roll+.008*Math.sin(t*1.35)-.018*(state.pitch||0),
      .158*aspectScale+.012*walk+.034*roll,-.044-.025*walk-.05*strafe+.023*kick+.39*roll-.073*charge,'YXZ');
    gun.scale.setScalar(.82+.18*aspectScale);
    const rack=ease((reload-.28)/.21)*(1-ease((reload-.5)/.18));
    const slide=.027*Math.sin(Math.PI*recoil)+.122*rack;
    fore.position.set(-.022*roll,-.02*roll,.017*roll+slide);
    fore.rotation.x=-.052*roll;
    power.position.z=.051*recoil+.094*rack;
    power.position.y=.019*roll;
    flash.visible=recoil>.71 && gun.visible;
    flash.scale.setScalar(.14+.92*ease((recoil-.71)/.29));flash.rotation.z=t*20;
    blade.visible=cut>0&&cut<1;
    swordArm.visible=blade.visible;
    if(blade.visible){
      sweepPose(blade,cut,aspectScale);
      swordArm.position.set(.044,-.067,.008).applyMatrix4(blade.matrix);
      elbow.set(.385*aspectScale,-.54,-.112);
      swordArm.lookAt(elbow);
      swordArm.scale.z=elbow.distanceTo(swordArm.position)/.405;
    }
    ribbon(cut,aspectScale,state.flame);
  }
  update(0);
  return {root,update};
}
