// Rest-space coordinates: unit height, +Y up, -Z forward. One shared indexed mesh
// per character. All three photographic views are texture coordinates on the skin.
import * as T from './vendor/three.module.js';
import {heights} from './battle.js?v=cast3';
const bank=new Map(),loader=new T.TextureLoader();
const file=(id,ext)=>new URL('./cast/'+id+'.'+ext+'?v=3', import.meta.url).href;
export const atlasURL=k=>file(k,'webp');
export function unpack(data){
 const [v,f,shoulder,wrist,hip,arm,leg,h]=new Uint32Array(data,0,8);
 if(data.byteLength<32+20*v+2*f||!v||!f||v>=65536)throw Error('Invalid cast geometry');
 const packed=new Int16Array(data,32,10*v),g=new T.BufferGeometry();
 const p=new Float32Array(v*3),uv=new Float32Array(v*2),depth=new Float32Array(v*3);
 const bones=new Uint16Array(v*4),weights=new Float32Array(v*4);
 for(let j=0;j<v;j++){
   const i=j*10,o=j*4;
   for(let k=0;k<3;k++){
    p[j*3+k]=packed[i+k]/16384;depth[j*3+k]=packed[i+5+k]/16384;
   }
   uv[j*2]=packed[i+3]/16384;uv[j*2+1]=packed[i+4]/16384;
   bones[o]=packed[i+8];bones[o+1]=bones[o]+1;
   weights[o+1]=packed[i+9]/16384;weights[o]=1-weights[o+1];
 }
 for(const [id,array,size] of [['position',p,3],['uv',uv,2],['sideMap',depth,3],['skinIndex',bones,4],['skinWeight',weights,4]])g.setAttribute(id,new T.BufferAttribute(array,size));
 g.setIndex(new T.BufferAttribute(new Uint16Array(data,32+v*20,f),1));
 g.computeVertexNormals();
 const start=32+v*20+2*f;
 const meta=new Uint32Array(data,start,15),edges=new Uint32Array(data,start+60);
 const [w,h0]=meta,interior=new Uint8Array(w*h0);
 for(let i=0;i<edges.length;i+=2)interior.fill(255,edges[i],edges[i+1]);
 const cover=new T.DataTexture(interior,w,h0,T.RedFormat);
 cover.magFilter=T.LinearFilter;cover.minFilter=T.LinearMipMapLinearFilter;cover.generateMipmaps=true;cover.needsUpdate=true;
 return {g,meta,cover,shoulder:1-shoulder/1000,wrist:1-wrist/1000,hip:1-hip/1000,arm:arm/h,leg:leg/(h*2)};
}
export async function loadCast(kind){
 if(!Object.hasOwn(heights,kind))throw Error('Unknown frame '+kind);
 let entry=bank.get(kind);
 if(!entry){
  entry={refs:0};
  bank.set(kind,entry);
  const src=fetch(file(kind,'mesh')).then(r=>{if(!r.ok)throw Error(kind+' '+r.status);return r.arrayBuffer()}).then(unpack);
  entry.ready=Promise.all([src,loader.loadAsync(atlasURL(kind))]).then(([spec,tex])=>{
   tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
   entry.model={...spec,tex};
   return entry;
  }).catch(err=>{bank.delete(kind);throw err});
 }
 entry.used=performance.now();
 return entry.ready;
}
function prune(){
 const unused=[...bank].filter(([,r])=>r.model&&!r.refs).sort((a,b)=>a[1].used-b[1].used);
 while(unused.length>4){
   const [key,r]=unused.shift();bank.delete(key);r.model.cover.dispose();r.model.tex.dispose();r.model.g.dispose();
 }
}
export function bindCast(kind,{g,tex,meta,cover,shoulder,wrist,hip,arm,leg}){
 const root=new T.Group(), body=new T.Group(),j=[],height=heights[kind];
 root.name='실사형 / '+kind;root.add(body);
 const flying=['oracle','weaver','censor','drone','furnace','warden'].includes(kind);
 const anchored=kind==='turret'||kind==='mortarTurret';
 const fixed=anchored||kind==='breaker';
 const melee=['revenant','rusher','mutant','hunter','echo','player'].includes(kind);
 const joint=(id,parent,x,y,z=0)=>{
  const b=j[id]=new T.Bone();b.position.set(x,y,z);
  if(parent!==null)b.position.sub(j[parent].userData.pivot);
  b.userData.pivot=new T.Vector3(x,y,z);
  (j[parent]||body).add(b)
 };
 joint(0,null,0,hip);joint(1,0,0,shoulder+.014);
 for(const s of [1,-1]){
  const a=s>0?2:4;
  joint(a,0,s*arm,shoulder-.028);
  joint(a+1,a,s*(arm+.012),(shoulder+wrist)*.5);
  joint(a+4,null,s*leg,hip);joint(a+5,a+4,s*leg,hip*.505)
 }
 joint(10,null,0,hip,.022);joint(11,10,0,.26);
 body.updateMatrixWorld(true);
 const skeleton=new T.Skeleton(j);
 const material=new T.MeshStandardMaterial({map:tex,metalness:.105,roughness:.64,side:T.DoubleSide});
 const [w,h,front,rear,side,span,y0,y1,y2,h1,h2,xf,xb,xmin,xmax]=meta;
 const facing={value:0};
 const inverse=new T.Matrix4(),eye=new T.Vector3();
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{
   facing,frontUV:{value:new T.Vector4(front/w,y0/h,-span/w,-span/h)},
   rearUV:{value:new T.Vector4(rear/w,y1/h,span/w,-h1/h)},
   sideUV:{value:new T.Vector4(side/w,y2/h,-span/w,-h2/h)},
   limits:{value:new T.Vector4(xf/w,xb/w,xmin/w,xmax/w)},
   coverage:{value:cover}
  });
  shader.vertexShader='varying vec3 rest;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nrest = position;');
  shader.fragmentShader=`
   varying vec3 rest;
   uniform vec4 frontUV,rearUV,sideUV,limits;
   uniform float facing;
   uniform sampler2D coverage;
   vec4 sampleSurface(sampler2D atlas,vec2 coord){
     return vec4(texture2D(atlas,vec2(coord.x,1.-coord.y)).rgb,texture2D(coverage,coord).r);
   }
  `+shader.fragmentShader.replace('#include <map_fragment>',`
    vec4 ax = facing > 0. ? rearUV : frontUV;
    vec2 major = ax.xy+rest.xy*ax.zw;
    vec2 minor = sideUV.xy+rest.zy*sideUV.zw;
    vec4 mainTex = sampleSurface(map,major);
    vec4 depthTex = sampleSurface(map,minor);
    if((facing>0. && major.x<limits.y)||(facing<=0. && major.x>limits.x))mainTex.a=0.;
    if(minor.x<limits.z||minor.x>limits.w)depthTex.a=0.;
    float k=1.-smoothstep(.44,.79,abs(facing));
    float mask=mix(mainTex.a,depthTex.a,k);
    if(mask<.44)discard;
    vec3 skin=mix(mainTex.rgb,depthTex.rgb,depthTex.a*k/mask);
    diffuseColor.rgb *= skin;
  `).replace('#include <emissivemap_fragment>',`
    totalEmissiveRadiance += skin * (0.58 + max(0.,max(skin.r,max(skin.g,skin.b))-.45)*.38);
    diffuseColor.rgb*=.68;
  `);
 };
 const mesh=new T.SkinnedMesh(g,material);
 mesh.onBeforeRender=(r,scene,camera)=>{
  inverse.copy(mesh.matrixWorld).invert();
  if(camera.isOrthographicCamera)eye.set(0,0,1).transformDirection(camera.matrixWorld).transformDirection(inverse);
  else eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse);
  facing.value=eye.z/Math.max(.0001,Math.hypot(eye.z,eye.x));
 };
 mesh.bind(skeleton,new T.Matrix4());
 mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.48,0),.98);
 mesh.castShadow=mesh.receiveShadow=true;body.add(mesh);body.scale.setScalar(height);
 let step=0,pace=0,lean=0;
 function update(dt,state={}){
  const t=state.time||0,fire=state.shoot||0,swing=Math.sin(Math.PI*(state.slash||0)),hurt=state.hurt||0;
  const dead=state.dead||0,aim=state.aim||0;
  pace+=((state.speed||0)-pace)*(1-Math.exp(-12*dt));
  step+=dt*(6+pace*5.8);lean+=((state.windup||0)-lean)*(1-Math.exp(-13*dt));
  const stride=flying||fixed?0:Math.sin(step)*pace;
  const bob=flying?.043+.017*Math.sin(t*2.75):Math.abs(stride)*.018;
  const act=swing*(melee?1:.4),aiming=fire+lean*.52;
  body.rotation.x=-dead*1.49;
  body.position.y=(bob-dead*.06)*height;
  j[0].rotation.set(-pace*(kind==='rusher'?.2:.083)+hurt*.108-aim*.16-.085*act+.045*fire+.009*Math.sin(2.3*t),-.072*stride+act*.29+.071*lean,dead*.28);
  j[1].rotation.set(aim*.72+.025*Math.sin(t*1.6)+.047*pace,.042*Math.sin(t*.8)+stride*.07,.08*hurt);
  j[10].rotation.set(-.034*pace-.02*Math.abs(stride),-.04*stride,0);
  for(const s of [1,-1]){
   const a=s>0?2:4;
   const phase=s*stride,bend=pace*Math.max(0,-s*Math.cos(step))*.79;
   j[a+4].rotation.x=phase*.46+bend*.27;
   j[a+5].rotation.x=-bend;
   j[a].rotation.set(-phase*.37+(s>0?act*1.33+aiming*.74:act*.43)+hurt*.085,0,s*(.009*Math.sin(t*2.8)+act*.16+aiming*.11));
   j[a+1].rotation.x=pace*.23+.43*act+.43*aiming;
  }
  material.emissive.setRGB(hurt*.52+fire*.068,hurt*.106,.045*hurt);
 }
 update(0);
 return {root,height,update,dispose(){root.removeFromParent();material.dispose();skeleton.dispose()}};
}
export function mount(kind,backup){
 const root=new T.Group();
 let rig,entry,gone=false;
 const ready=loadCast(kind).then(asset=>{
  if(gone)return;
  entry=asset;entry.refs++;
  rig=bindCast(kind,entry.model);
  root.add(rig.root);
  root.userData.loaded=kind;
 }).catch(error=>{
  if(gone)return;
  console.warn('Using offline frame',kind,error);
  rig=backup();root.add(rig.root);
 }).finally(prune);
 return {root,ready,height:heights[kind],update(dt,state){rig?.update(dt,state)},dispose(){
  gone=true;rig?.dispose();root.removeFromParent();if(entry)entry.refs--;prune()
 }};
}
