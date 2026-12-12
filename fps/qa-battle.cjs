// Run the shipped FPS simulation and campaign data without a renderer or DOM.
const assert = require('node:assert/strict');
(async () => {
  globalThis.window = globalThis;
  await import('../story-data.js');
  const {Battle, blockRay, look, modes, heights} = await import('./battle.js');
  const {stages, briefing, roster} = await import('./campaign.js');
  const dt=1/60, room=(i,d=1,emit)=>new Battle(i, stages[Math.floor(i/8)],d,emit);
  const advance=(b,n=1,keys={})=>{for(let k=0;k<n;k++)b.step(dt,keys);};
  const bullet=(p,dz=0)=>({x:p.x,y:p.y+1,z:p.z+dz,vx:0,vy:0,vz:0,damage:1,life:2});
  function visible(b,e) {
    const a=b.eye, x=e.x-a.x, y=e.y+e.h*.77-a.y, z=e.z-a.z, length=Math.hypot(x,y,z);
    return -z>length*.8 && blockRay(a,{x:x/length,y:y/length,z:z/length},b.boxes,length)>=length;
  }
  function walk(b,x,z) {
    const p=b.player;
    for(let i=0;i<540&&!b.done;i++){
      const dx=x-p.x,dz=z-p.z;
      if(Math.hypot(dx,dz)<.2)break;
      b.step(dt,{forward:-dz,right:dx});
    }
  }
  function train(b) {
    const p=b.player;
    b.action('slice');advance(b,30);
    assert(!b.clear&&!b.boarded,'a remote slash cannot complete the train');
    for(let i=0;i<900&&b.trains;i++){
      const target=b.boxes.find(o=>o.h>p.y+.025&&p.z>o.z-2.5)||b.boxes[2];
      const next=b.boxes.find(o=>o.h>p.y+.05&&o.z<p.z-.1);
      if(p.ground&&next&&p.z-next.z<6.8)b.action('jump');
      if(!p.ground&&p.vy<=.5&&p.jumps>0)b.action('jump');
      if(p.y>=1.9&&p.z< -7.1&&p.ground)b.action('slice');
      b.step(dt,{forward:p.z> -8.88?1:0,right:Math.max(-1,Math.min(1,(target.x-p.x)*.77))});
    }
    assert(b.boarded&&!b.trains&&b.clear,'board moving train and cut coupling using ordinary inputs');
  }
  const allKinds=new Set(roster.map(r=>r.kind)), seen=new Set();
  assert.equal(stages.length,5);assert.equal(modes.length,4);
  assert.equal(roster.length,22);assert.equal(allKinds.size,22);
  assert.deepEqual(new Set(Object.keys(heights)),allKinds);
  const deployed=modes.map(()=>new Set(['player']));
  for(let i=0;i<40;i++) {
    assert(briefing(i).some(line=>line.text&&line.speaker),'missing room transmission '+i);
    for(let d=0;d<4;d++) {
      const b=room(i,d);assert.equal(b.player.hp,5);
      if(i===9){assert(b.trains&&b.foes.length===0);continue;}
      assert(b.foes.some(e=>visible(b,e)),'no visible opening target in '+i+'/'+d);
      for(const e of b.foes) {
        deployed[d].add(e.kind);
        assert(allKinds.has(e.kind)&&e.hp>0&&e.h>1.65,'invalid roster entry');
        assert(Math.abs(e.x)+e.r<b.wide&&Math.abs(e.z)+e.r<b.long,'off-map actor');
        assert(!b.boxes.some(o=>Math.abs(e.x-o.x)<o.w/2+e.r && Math.abs(e.z-o.z)<o.d/2+e.r),'embedded actor '+i);
      }
      if(b.boss==='proxy'){
        const e=b.foes[0];
        b.action('jump');b.prepare(e,8);
        assert(b.zones.length>0);
        b.hit(e,Math.ceil(e.max*.5));
        assert(e.phase&&e.h===heights.mutant&&!b.scored&&!b.zones.length,'invalid mutant transition');
        assert.equal(e.kind,'proxy');assert.equal(e.hp,Math.floor(e.max*.5));
        b.prepare(e,6);assert.equal(e.action.type,'dash','transformed phase opens with a charge');
        deployed[d].add('mutant')
      }
    }
    const b=room(i),p=b.player;
    if(b.boss){
      seen.add(b.boss);const e=b.foes[0],before=[p.ammo,e.x,e.z,e.hp];
      advance(b,12,{fire:true,forward:1});
      assert.deepEqual([p.ammo,e.x,e.z,e.hp],before,'boss dialogue protects both sides');
      b.action('jump');assert.equal(b.ready,0);
    }
    if(b.trains)train(b);
    else {
      // Exercise the damage/kill path directly to isolate each room's gate logic
      // from aiming skill. Live shot, blade, burst and death are covered below.
      advance(b);assert(!b.clear&&!b.done);
      for(const e of b.foes){b.hit(e,e.hp);b.hit(e,10);}
      advance(b);assert.equal(b.scored,b.total);assert(b.clear&&!b.done);
      walk(b,b.wide-1,b.long-3);
      walk(b,b.wide-1,-b.long+1.1);
    }
    walk(b,0,-b.long+1.6);
    assert(b.done,'could not reach cleared exit '+i);
    const stopped=b.t;advance(b,5,{fire:true});assert.equal(b.t,stopped);
  }
  assert.equal(seen.size,10);assert(seen.has('echo')&&briefing(40).length);
  for(const [i,units] of deployed.entries())assert.deepEqual(units,allKinds,'missing character in '+modes[i]);
  {
    // Exercise real timers with a stationary target, including pursuit around low cover.
    for(let i=0;i<40;i++){
      const b=room(i,0);if(b.trains||b.boss)continue;
      const anchor=b.tower&&[b.tower.x,b.tower.z];
      b.player.iframes=30;
      advance(b,1320);
      for(const e of b.foes){
        assert(e.cycle>0,'no attacks: '+i+' / '+e.kind);
        assert(Number.isFinite(e.x+e.y+e.z+e.dir),'invalid pose: '+i+' / '+e.kind);
      }
      if(anchor)assert.deepEqual([b.tower.x,b.tower.z],anchor,'tower moved');
    }
  }
  function isolate(index,kind){
    const b=room(index,2),e=b.foes.find(f=>f.kind===kind);
    assert(e,'missing foe: '+kind);
    b.boxes=[];b.foes=[e];b.ready=0;b.player.iframes=10;
    Object.assign(e,{x:0,z:b.player.z-9,dir:Math.PI});
    b.prepare(e,9);
    return [b,e]
  }
  {
    const [b,e]=isolate(1,'machinegun');
    b.release(e);assert.equal(b.rounds.length,1);
    advance(b,12);assert.equal(b.rounds.length,2);
    advance(b,18);assert.equal(b.rounds.length,4);
    assert(b.rounds[0].z>b.rounds[3].z,'burst must be staggered');
  }
  {
    const [b,e]=isolate(2,'drone');
    e.y=1.55;b.player.pitch=-.1;b.action('fire');
    assert.equal(e.hp,1,'empty air below a drone must not register a hit');
    b.player.pitch=.09;b.player.fire=0;b.action('fire');assert.equal(e.hp,0,'drone must fall to a single hit');
  }
  {
    const [b,e]=isolate(5,'piercer');
    assert.equal(e.action.type,'beam');assert(e.action.windup>=1);
    b.player.iframes=0;b.player.x+=2;b.release(e);
    assert.equal(b.player.hp,5,'evading the marked beam should work');
  }
  {
    const [b,e]=isolate(6,'turret');
    b.release(e);assert.equal(b.rounds.length,5);
    assert.equal(new Set(b.rounds.map(r=>r.x)).size,5,'five parallel lanes');
    const [shells]=isolate(10,'mortarTurret');
    assert.equal(shells.zones.length,3);assert.equal(new Set(shells.zones.map(z=>z.life)).size,3);
    const [single]=isolate(4,'mortar');assert.equal(single.zones.length,1);
  }
  {
    const [b,e]=isolate(11,'hunter');
    assert.equal(e.action.type,'guard');b.action('fire');
    assert.equal(e.hp,e.max);assert.equal(e.action,null);assert.equal(b.rounds.length,1);
    advance(b,26);b.action('fire');assert(e.hp<e.max,'reflection should leave an opening');
  }
  {
    const b=room(0),p=b.player,e=b.foes[0];assert.equal(look(p).z,-1);
    b.action('fire');assert.equal(p.ammo,5);assert(e.hp<e.max);
    b.action('fire');assert.equal(p.ammo,5,'no double shot during cooldown');
    b.action('reload');advance(b,80);assert.equal(p.ammo,6);
    b.action('jump');advance(b,10,{forward:1});b.action('jump');advance(b,4);
    assert(p.y>1&&!p.ground&&p.jumps===0&&p.z<b.long-3);
    b.action('dash');const z=p.z;advance(b,6);assert(p.z<z-1.7);
  }
  {
    const b=room(0),p=b.player,e=b.foes[0],hp=e.hp;
    b.boxes.push({x:p.x,z:p.z-4,w:3,d:1,h:3});b.action('fire');
    assert.equal(e.hp,hp,'full-height cover stops player fire');
    Object.assign(e,{x:p.x,z:p.z-2});p.ground=false;p.jumps=0;
    b.rounds.push(bullet(p,-1),bullet(p,1));b.action('slice');
    assert.equal(e.hp,0);assert.equal(p.jumps,1);
    assert.equal(b.rounds.length,1);assert(b.rounds[0].z>p.z,'blade only clears incoming arc');
    b.rounds.push(bullet(p,-12));b.action('pulse');assert.equal(b.rounds.length,1);
    b.rounds.push(bullet(p,-2));b.action('pulse');assert.equal(b.rounds.length,2,'burst respects cooldown');
  }
  {
    const b=room(39),e=b.foes[0],p=b.player,origin=e.z;
    b.action('jump');p.iframes=30;advance(b,280);
    assert(e.cycle>0&&Math.abs(e.z-origin)>1,'Echo must actively approach and attack');
  }
  {
    const b=room(0),p=b.player,h=b.heals[0];
    Object.assign(p,{x:h.x,z:h.z,hp:1,iframes:0});
    b.rounds.push(bullet(p));advance(b);
    assert.equal(p.hp,0,'lethal hit cannot be undone by a same-frame pickup');
    assert(!h.used);const stopped=b.t;advance(b,5,{forward:1});assert.equal(b.t,stopped);
  }
  console.log('FPS simulation: 160 openings, 40 exits, 22 designs per difficulty, train, pursuit, fixed towers, drones, volleys, mutant phase, death PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
