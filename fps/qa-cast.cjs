// Node-only cast regression: use the shipped buffers and CPU skinning, not WebGL.
const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');
const {join} = require('node:path');
const {createHash} = require('node:crypto');

(async () => {
  const [T, {unpack,bindCast}, {roster}, {heights}] = await Promise.all(
    ['vendor/three.module','cast','campaign','battle'].map(name=>import('./'+name+'.js')));
  const poses = [
    {time:0},
    {time:.2,speed:1,strafe:-.4,aim:.19},
    {time:.45,windup:1,shoot:.75,aim:-.21},
    {time:.8,slash:.51,phase:1,hurt:.3},
    {time:1.1,dead:.9}
  ];
  assert.equal(roster.length,22);
  assert.deepEqual(new Set(roster.map(r=>r.kind)),new Set(Object.keys(heights)));
  const unique = new Set();
  let triangles=0;
  for(const {kind} of roster){
    const read=ext=>readFile(join(__dirname,'cast',kind+'.'+ext));
    const [data,image]=await Promise.all([read('mesh'),read('webp')]);
    assert.equal(image.toString('ascii',0,4),'RIFF',kind+' missing image header');
    assert.equal(image.toString('ascii',8,12),'WEBP',kind+' invalid texture');
    assert.equal(image.readUInt32LE(4)+8,image.length,kind+' truncated texture');
    for(const asset of [data,image]){
      const key=createHash('sha256').update(asset).digest('hex');
      assert(!unique.has(key),kind+' duplicates an earlier asset');
      unique.add(key);
    }
    const model=unpack(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
    const g=model.g, tex=new T.Texture(), rig=bindCast(kind,{...model,tex});
    const mesh=rig.root.getObjectByProperty('isSkinnedMesh',true);
    assert(mesh && mesh.material.map===tex,kind+' missing textured skin');
    assert.equal(rig.height,heights[kind]);
    const count=g.attributes.position.count;
    assert(count && g.index.count && g.index.count%3===0,kind+' missing triangles');
    assert(g.index.array.every(i=>i<count),kind+' out-of-bounds triangle');
    triangles+=g.index.count/3;
    for(const [name,size] of Object.entries({position:3,normal:3,uv:2,sideMap:3,skinIndex:4,skinWeight:4})){
      const attr=g.attributes[name];
      assert(attr && attr.count===count && attr.itemSize===size && attr.array.every(Number.isFinite),
        kind+' invalid '+name);
    }
    const {uv,sideMap,skinIndex,skinWeight}=g.attributes;
    const unit=v=>v>=0 && v<=1;
    assert(uv.array.every(unit)&&sideMap.array.every(unit),kind+' samples outside its texture');
    assert(skinIndex.array.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.skeleton.bones.length),kind+' bad bone index');
    assert(skinWeight.array.every(unit),kind+' bad bone weight');
    let front=0,back=0,profile=0;
    for(let i=0;i<count;i++){
      if(uv.getX(i)<1/3)front++;
      if(uv.getX(i)>2/3)back++;
      if(sideMap.getZ(i)>.5 && sideMap.getX(i)>1/3 && sideMap.getX(i)<2/3)profile++;
      const sum=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i);
      assert(Math.abs(sum-1)<1e-5,kind+' unbalanced skin weights');
    }
    assert(Math.min(front,back,profile)>count*.05,kind+' missing turnaround view');
    const posesSeen=new Set();
    for(const pose of poses){
      rig.update(1/24,pose);
      rig.root.updateMatrixWorld(true);
      mesh.skeleton.update();
      assert(mesh.skeleton.boneMatrices.every(Number.isFinite),kind+' invalid bone transform');
      mesh.computeBoundingBox();
      const box=mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
      assert(!box.isEmpty()&&[...box.min,...box.max].every(Number.isFinite),kind+' invalid posed bounds');
      if(pose===poses[0]){
        const size=box.getSize(new T.Vector3());
        assert(Math.abs(size.y-rig.height)<rig.height*.1,kind+' incorrect scale');
        assert(Math.min(size.x,size.z)>size.y*.1,kind+' flat geometry');
      }
      posesSeen.add(mesh.skeleton.boneMatrices.join(','));
    }
    assert(posesSeen.size>=3,kind+' does not animate');
    rig.dispose();tex.dispose();g.dispose();
  }
  console.log('FPS cast: '+roster.length+' meshes, '+triangles+' triangles, 3-view maps, '+roster.length*poses.length+' poses PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
