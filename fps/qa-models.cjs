// Run with "node fps/qa-models.cjs". No canvas, DOM, GPU or external packages.
const assert = require('node:assert/strict');

(async () => {
  const [T, {createOperative}, {createViewmodel}, {createHostile}, {chooseAttack}] =
    await Promise.all(['vendor/three.module', 'operative', 'viewmodel', 'hostiles', 'tactics']
      .map(name => import('./' + name + '.js')));
  const ordinary = ['guard', 'rusher', 'shield', 'heavy'];
  const bosses = ['breaker', 'warden', 'hunter', 'furnace', 'oracle', 'weaver', 'revenant', 'censor', 'proxy'];
  const types = new Set(['volley', 'ring', 'meteor', 'dash', 'beam', 'blink', 'guard', 'gas']);
  const poses = [{}, {speed:1, strafe:-.5, shoot:1, aim:.3, ammo:2},
    {slash:.49, speed:.5, phase:1, hurt:.45, aspect:.65}, {dead:1, reload:.6, ammo:0}];
  function testRig(name, actor, firstPerson=false) {
    const snapshots = new Set();
    for (const pose of poses) {
      actor.update(1/24, pose);
      actor.root.updateMatrixWorld(true);
      const bounds = new T.Box3();
      const transforms = [];
      let count=0;
      actor.root.traverseVisible(o => {
        assert(o.matrixWorld.elements.every(Number.isFinite), name+' invalid pose');
        transforms.push(...o.matrixWorld.elements);
        if (!o.isMesh) return;
        count++;
        const g=o.geometry;
        assert(g.attributes.position.count>0 && g.attributes.position.array.every(Number.isFinite), name+' invalid vertices');
        if (o.isSkinnedMesh) {
          o.skeleton.update();
          assert(o.skeleton.boneMatrices.every(Number.isFinite), name+' malformed skin');
          o.computeBoundingBox();
        } else g.computeBoundingBox();
        bounds.union((o.isSkinnedMesh ? o.boundingBox : g.boundingBox).clone().applyMatrix4(o.matrixWorld));
      });
      assert(count && !bounds.isEmpty() && [...bounds.min, ...bounds.max].every(Number.isFinite), name+' empty model');
      if (pose===poses[0] && !firstPerson) assert(bounds.max.y>1.68 && bounds.max.y<3.55, name+' invalid standing scale');
      snapshots.add(transforms.join(','));
    }
    assert(snapshots.size>=3, name+' does not animate');
    actor.dispose?.();
  }
  testRig('M-07',createOperative());
  testRig('Echo-00',createOperative(true));
  testRig('first-person',createViewmodel(),true);
  for (const kind of [...ordinary, ...bosses]) testRig(kind,createHostile(kind));

  let samples=0;
  for (const kind of [...ordinary, ...bosses, 'echo']) {
    const seen = new Set();
    for (let i=0;i<24;i++) for (const phase of [0,1]) for (const d of [.5,5,30]) {
      const attack=chooseAttack(kind,i,phase,d);
      assert.deepEqual(attack,chooseAttack(kind,i,phase,d),kind+' nondeterministic cue');
      const {type,count,speed,spread,windup,cooldown,color,damage,text}=attack;
      assert(types.has(type) && typeof text==='string' && text.trim(), kind+' missing telegraph');
      assert([count,speed,windup,cooldown,damage].every(v=>Number.isFinite(v)&&v>0), kind+' invalid timing');
      assert(Number.isInteger(count) && Number.isInteger(color) && color>=0 && color<=0xffffff);
      assert(Number.isFinite(spread) && spread>=0 && spread<=Math.PI*2);
      seen.add(type);samples++;
    }
    if (!ordinary.includes(kind)) assert(seen.size>=3,kind+' needs distinct attack types');
  }
  console.log('FPS: 16 animated rigs, '+samples+' deterministic enemy attack samples PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
