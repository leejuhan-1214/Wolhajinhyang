import * as THREE from './vendor/three.module.js';

// Camera-space M-07 rig. Dimensions are in metres; all the hard surfaces are
// swept polygon profiles, baked into a pair of draw calls per moving part.
const V = THREE.Vector3;
const clamp = n => Math.max(0, Math.min(1, n || 0));
const ease = n => { const t = clamp(n); return t*t*(3-2*t); };
const TAU = 2*Math.PI;
const carbon = 0x15212d, black = 0x080f19, rubber = 0x202937, gunmetal = 0x374655;
const steel = 0x718392, silver = 0xa8bfca, ivory = 0xe3e1d6, white = 0xf4f2e9;
const red = 0xc33936, brass = 0xd49c51, aqua = 0x4efbec, ice = 0xd6ffff, amber = 0xffaa4d;

function group(parent) {
  const node = new THREE.Group();
  parent.add(node);
  return node;
}

function profiles(parent, materials) {
  const batches = new Map(), colors = new Map();
  function sweep(rows, color, light = 0, matrix) {
    const mat = materials[light];
    if (!batches.has(mat)) batches.set(mat, {vertices:[], rgb:[]});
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
  function finish() {
    const meshes=[];
    for(const [mat,b] of batches) {
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(b.vertices,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(b.rgb,3));
      g.computeVertexNormals();
      const mesh=new THREE.Mesh(g,mat);
      mesh.frustumCulled=false;
      parent.add(mesh);meshes.push(mesh);
    }
    return meshes;
  }
  return {plate,rod,sweep,finish};
}

// White enamel cuffs, a service stripe and staggered plates reveal the wrist
// articulation. The metallic digits wrap around the left side of the housing.
function makeArm(p, from, to, side) {
  const mix=(u,x=0,y=0)=>from.map((n,i)=>n+(to[i]-n)*u+(i===0?x:i===1?y:0));
  const band=(a,b,w,h,color,t=1)=>p.rod(mix(a),mix(b),w,h,color,t);
  band(-.65,.015,.139,.141,carbon,.91);
  band(0,.98,.117,.12,carbon,.68);
  band(.04,.58,.129,.128,gunmetal,.86);
  band(.09,.49,.131,.133,ivory,.88);
  band(.49,.54,.12,.121,red,.98);
  band(.55,.61,.113,.116,steel,.96);
  band(.61,.74,.103,.106,ivory,.94);
  band(.74,.765,.102,.101,brass);
  for(let i=0;i<4;i++)band(.775+i*.05,.81+i*.05,.092,.091,rubber,.96);
  p.rod(mix(.19,.034*side,.054),mix(.635,.029*side,.043),.021,.014,carbon,.76);
  p.rod(mix(.3,.034*side,.061),mix(.473,.031*side,.056),.006,.006,aqua,.9,1);
  p.rod(mix(.23,0,.064),mix(.46,0,.058),.025,.009,steel,.82);
  p.rod(mix(.24,0,.068),mix(.45,0,.063),.021,.006,carbon,.82);
  for(let i=0;i<3;i++){
    const u=.338+i*.036;
    p.rod(mix(u,-.008,.067),mix(u+.012,.008,.067),.003,.003,i===2?brass:silver);
  }
  p.rod(mix(.365,-.034*side,.057),mix(.46,-.032*side,.054),.012,.006,brass);
  p.rod(mix(.575,.002,.056),mix(.736,.002,.047),.023,.012,gunmetal,.8);
  p.rod(mix(.606,.002,.062),mix(.691,.002,.055),.006,.006,amber,.84,1);
  for(let i=0;i<3;i++){
    const u=.81+i*.055;
    p.rod(mix(u,.029*side,.029),mix(u+.038,.028*side,.028),.027,.023,gunmetal,.99);
  }
}

function supportHand(p) {
  makeArm(p,[-.55,-.213,.111],[-.123,-.075,-.33],-1);
  p.rod([-.13,-.077,-.309],[-.078,-.04,-.412],.082,.074,black,.92);
  p.rod([-.153,-.058,-.31],[-.113,-.018,-.382],.049,.04,gunmetal,.87);
  p.rod([-.171,-.05,-.319],[-.129,-.013,-.378],.021,.009,steel,.7);
  p.rod([-.168,-.044,-.321],[-.152,-.03,-.345],.012,.006,ivory,.8);
  p.rod([-.16,-.044,-.326],[-.143,-.023,-.353],.005,.005,red,.96);
  for(let i=0;i<4;i++){
    const z=-.354-i*.022, y=-.071+Math.sin(i*.95)*.007;
    p.rod([-.089,y+.008,z],[-.046,y-.009,z-.004],.023,.025,carbon,.89);
    p.rod([-.047,y-.009,z-.004],[.004,y-.002,z-.006],.022,.023,rubber,.87);
    p.plate(-.081,y+.005,z,.025,.021,.018,gunmetal,.004);
    p.plate(-.082,y+.011,z-.002,.021,.004,.011,steel,.001);
  }
  p.rod([-.114,-.035,-.355],[-.094,-.001,-.374],.033,.035,carbon,.88);
  p.rod([-.095,-.003,-.374],[-.078,.006,-.414],.027,.028,rubber,.85);
  p.rod([-.101,.007,-.378],[-.085,.016,-.41],.016,.012,steel,.78);
  p.plate(-.13,-.026,-.343,.021,.013,.025,red,.003);
}

function gripHand(p) {
  makeArm(p,[.159,-.203,.094],[.048,-.098,-.049],1);
  p.rod([.05,-.09,-.036],[.014,-.066,-.109],.085,.08,carbon,.9);
  for(let i=0;i<4;i++){
    const y=-.066-.019*i, z=-.124+.009*i;
    p.rod([.032,y,z],[-.025,y,z-.007],.022,.021,rubber,.96);
    p.rod([-.026,y,z-.008],[-.034,y+.002,z+.02],.019,.02,carbon,.88);
    p.plate(-.03,y+.003,z+.002,.013,.013,.017,gunmetal,.003);
  }
  p.rod([.028,-.086,-.042],[-.036,-.066,-.052],.031,.03,rubber,.91);
  p.rod([-.038,-.065,-.05],[-.053,-.047,-.101],.025,.027,carbon,.88);
  p.plate(-.042,-.052,-.079,.023,.018,.032,gunmetal,.003);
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
    b(0,y,0,.039,.012,.038,gunmetal,.004,0,i%2?.22:-.22);
    b(0,y,.019,.014,.007,.002,brass,.001);
  }
  b(0,-.183,0,.044,.025,.043,brass,.006);
  b(0,.051,0,.061,.022,.061,brass,.005);
  b(0,.066,0,.166,.02,.102,carbon,.007);
  b(0,.074,0,.154,.011,.099,brass,.004);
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
  makeArm(p,[.21,-.34,.055],[.043,-.071,.008],1);
  p.rod([.047,-.092,.011],[.033,-.041,.015],.069,.071,rubber,.93);
  b(.024,-.024,.016,.072,.09,.061,carbon,.016);
  b(.044,-.025,.048,.027,.051,.01,gunmetal,.005,0,.19);
  b(.043,-.018,.055,.007,.02,.005,steel,.001,0,.19);
  for(let i=0;i<4;i++){
    b(-.008,-.052+.022*i,.026,.06,.02,.028,rubber,.006);
    b(-.019,-.051+.022*i,.041,.027,.015,.006,gunmetal,.003);
    b(-.034,-.052+.022*i,.009,.017,.02,.034,carbon,.006);
  }
  rod([.046,-.046,.046],[-.005,.013,.047],.03,.031,gunmetal,.8);
}

function sweepPose(node,p,aspectScale){
  const strike=ease((p-.135)/.59), draw=ease(p/.185), lower=ease((p-.67)/.32);
  const arc=Math.sin(strike*Math.PI);
  node.position.set((.29-.48*strike)*aspectScale,-.19-.48*(1-draw)-.47*lower+.045*arc,-.39-.074*arc);
  node.rotation.set(-.58+.24*arc,.16-.31*strike,-1.12+2.92*strike+.13*lower,'ZXY');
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
  return (p,aspectScale)=>{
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
  let phase=0, previous=-1, elapsed=0;
  function update(dt,state={}) {
    const speed=clamp(state.speed), recoil=clamp(state.shoot), cut=clamp(state.slash), charge=clamp(state.burst);
    const reload=clamp(state.reload), strafe=Math.max(-1,Math.min(1,state.strafe || 0));
    elapsed+=Math.max(0,dt||0);
    const t=Number.isFinite(state.time)?state.time:elapsed;
    const aspectScale=Math.min(1,Math.max(.42,(state.aspect||1.778)/1.38));
    const n=Math.max(0,Math.min(9,Math.floor(state.ammo??6)));
    if(n!==previous) {if(previous>=0)display[previous].visible=false;display[n].visible=true;previous=n;}
    phase+=Math.min(.066,dt||0)*(6+4.5*speed);
    const walk=Math.sin(phase)*speed, lift=Math.sin(phase*2)*speed;
    const dip=ease(cut/.17)*(1-ease((cut-.71)/.29)), roll=Math.sin(Math.PI*reload);
    const drift=Math.sin(t*2.6)*.002;
    gun.visible=dip<.965;
    gun.position.set((.229+walk*.011-strafe*.014-.072*roll)*aspectScale,
      -.163+drift+lift*.007+recoil*.014-.48*dip-.038*roll-.048*charge,
      -.392+recoil*.038-.048*(1-aspectScale)-.045*roll);
    gun.rotation.set(.074+.011*lift+.108*recoil-.18*roll+.008*Math.sin(t*1.35)-.018*(state.pitch||0),
      .164*aspectScale+.012*walk+.034*roll,-.044-.025*walk-.05*strafe+.023*recoil+.68*roll,'YXZ');
    gun.scale.setScalar(.82+.18*aspectScale);
    fore.position.set(-.021*roll,-.122*roll,.119*roll+.009*recoil);
    fore.rotation.x=-.18*roll;
    power.position.z=.057*recoil+.039*roll;
    power.position.y=.066*roll;
    flash.visible=recoil>.55 && gun.visible;
    flash.scale.setScalar(.28+recoil*.88);flash.rotation.z=t*20;
    blade.visible=cut>0&&cut<1;
    if(blade.visible)sweepPose(blade,cut,aspectScale);
    ribbon(cut,aspectScale);
  }
  update(0);
  return {root,update};
}
