import {buildRenderer} from './renderer.js?v=skills4';
import {Battle,modes,clamp} from './battle.js?v=skills4';
import {stages,roster,briefing,ending} from './campaign.js?v=cast3';
import {audio} from './sound.js?v=skills4';
import {atlasURL} from './cast.js?v=cast3';
const $=id=>document.getElementById(id),show=(id,b)=>$(id).hidden=!b;
const canvas=$('world'),mobile=matchMedia('(pointer:coarse)').matches;
const SAVE='moonlit-fps-checkpoint-1',PREF='moonlit-fps-settings-1';
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
let opt={gain:1,fx:.66,bgm:.52,muted:false,invert:false,swap:false,quality:mobile?.79:1,...read(PREF)};
let screen='title',save=read(SAVE),sim=null,story=[],index=0,diff=1,shown=-1,renderer;
if(save&&(!Number.isInteger(save.index)||save.index<0||save.index>39||!modes[save.diff]))save=null;
let view={viewer:false,turn:3.08,mx:0,pose:'idle',zoom:1},unit=0;
const keys=new Set(),input={right:0,forward:0,fire:false,slice:false},stick={x:0,y:0,id:-1};
const buttons=new Map(),pointers=new Map();
const current=()=>stages[Math.floor(index/8)],who=k=>roster.find(x=>x.kind===k);
const tell=(msg,d=2.5)=>{sim.tip=msg;sim.tipUntil=sim.t+d};
const label=i=>(Math.floor(i/8)+1)+'막 '+(i%8+1)+'구역';
const actionText=()=>mobile?'왼쪽 스틱으로 이동하고 오른쪽 화면을 밀어 조준하세요.':'WASD 이동 · 마우스 조준 · Space 이중점프\n'+(opt.swap?'좌클릭 발도 · 우클릭 사격':'좌클릭 사격 · 우클릭 발도')+' · R 장전\nShift 회피 · E 버스트 · Esc 일시정지';
function prefs(){write(PREF,opt);audio.set({...opt,paused:screen==='pause'||screen==='settings'});$('sound').classList.toggle('muted',opt.muted);$('sound').ariaLabel=opt.muted?'소리 켜기':'음소거'}
function resetInput(){
 keys.clear();pointers.clear();buttons.clear();input.fire=input.slice=false;stick.x=stick.y=0;stick.id=-1;$('stick').firstElementChild.style.transform='none'
}
function switchTo(mode){
 document.body.classList.toggle('upended',mode==='play'&&!!sim?.leader?.inverted);
 screen=mode;resetInput();show('title',mode==='title');show('tools',mode==='title'||mode==='viewer');show('viewer',mode==='viewer');
 show('dialog',!['title','play','viewer'].includes(mode));show('combat',mode==='play');
 show('shade',mode==='title'||mode==='viewer');document.body.dataset.scene=mode;
 if(mode!=='play'&&document.pointerLockElement)document.exitPointerLock();
 prefs()
}
function menu(){
 sim=null;view={viewer:false,turn:3.08,mx:0,pose:'idle',zoom:1};const loading=renderer.lobby();
 show('continue',!!save);if(save)$('continue').textContent=(save.won?'최종전 재도전':'이어하기')+'  ·  '+label(save.index);
 switchTo('title');audio.music(12);return loading
}
function btn(parent,text,click,cls=''){
 const b=document.createElement('button');b.type='button';b.textContent=text;b.className=cls;b.onclick=click;$(parent).append(b);return b
}
function dialog(mode,code,title,msg){
 switchTo(mode);$('eyebrow').textContent=code;$('heading').textContent=title;$('brief').textContent=msg;
 $('choices').replaceChildren();$('actions').replaceChildren()
}
function newCampaign(){
 diff=save?.diff??1;
 dialog('setup','OPERATION  /  01','백야 작전','칠 일 뒤, 중앙국은 도시의 기억을 덮어쓴다. 다섯 개의 야간 기록을 되찾아라.\n\n'+actionText()+(save?'\n\n새 작전을 시작하면 3D판의 기존 진행 기록이 바뀝니다.':''));
 modes.forEach((name,i)=>btn('choices',name,()=>{diff=i;[...$('choices').children].forEach((b,j)=>b.classList.toggle('chosen',i===j))},i===diff?'chosen':''));
 btn('actions','작전 투입　→',()=>enter(0),'hot');btn('actions','취소',()=>switchTo('title'))
}
function settings(inPlay){
 dialog('settings','CONFIGURATION','설정 및 조작법',actionText()+(mobile?'\n가로 화면 권장 · 사격 길게 누르기 · 점프 두 번':'\nJ 발도 · F 사격 · 방향키로도 시점 회전 가능')+'\n엄폐물에 붙어 전진하면 벽타기 · 점프로 벽차기\n발도로 탄을 쳐내거나 적을 맞혀 강화탄을 충전하세요.');
 for(const [key,text,lo,hi] of [['gain','시점 감도',.25,2.5],['bgm','배경음',0,1],['fx','효과음',0,1],['quality','렌더 해상도',.5,1.25],['swap','좌우 공격 버튼 바꾸기'],['invert','위아래 시점 반전']]){
  if(mobile&&key==='swap')continue;
  const l=document.createElement('label'),b=document.createElement('input');l.textContent=text;
  if(lo!=null){b.type='range';b.min=lo;b.max=hi;b.step=.05;b.value=opt[key]}else{b.type='checkbox';b.checked=opt[key]}
  b.oninput=()=>{opt[key]=lo!=null?+b.value:b.checked;if(key==='swap')$('brief').textContent=actionText();prefs()};
  l.append(b);$('choices').append(l)
 }
 btn('actions','확인',()=>{renderer.resize(opt.quality);if(inPlay)pause();else switchTo('title')},'hot')
}
function gallery(change=0){
 unit=(unit+change+roster.length)%roster.length;
 view={...view,turn:innerWidth>innerHeight?2.78:3.14,zoom:1,viewer:true};const r=roster[unit];renderer.select(r.kind);
 $('unitCode').textContent=r.role;$('unitName').textContent=r.name;$('lore').textContent=r.bio;
 $('count').textContent=String(unit+1).padStart(2,'0')+'  /  '+roster.length;switchTo('viewer')
}
$('sheet').onclick=()=>{
 const r=roster[unit];
 $('plateName').textContent=r.name+'　/　'+r.role;
 $('plateArt').src=atlasURL(r.kind);
 $('plateArt').alt=r.name+' 정면, 측면, 후면 원화';
 $('blueprint').showModal();
};
$('plateClose').onclick=()=>$('blueprint').close();
function requestMouse(){
 if(mobile||!canvas.requestPointerLock||document.pointerLockElement===canvas)return;
 try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
}
function unlock(){switchTo('play');canvas.focus({preventScroll:true});requestMouse()}
function signal(name,at,tint,end){
 if(!['trace','impact'].includes(name))audio.play(name==='heal'?'select':name);
 renderer.flash(name,at,tint,end);
 if(name==='clear')tell('봉쇄 해제  ·  청록색 관문으로 이동',4);
 if(name==='heal')tell('기체 수복  +1',1.4);
 if(name==='parry'&&!(sim.tipUntil>sim.t))tell('방어 접촉',.45)
}
function enter(i){
 // Carry a snapshot only from a completed room. Retries discard the failed run.
 const history=i===0?null:sim?.done&&i===index+1?sim.habits:save?.index===i?save.habits:null;
 index=i;const act=current();
 sim=new Battle(index,act,diff,signal);story=briefing(index);shown=-1;
 for(const key of Object.keys(sim.habits))if(Number.isSafeInteger(history?.[key]))sim.habits[key]=Math.max(0,history[key]);
 const active=sim;active.pending=true;renderer.play(active).then(()=>{active.pending=false});
 save={index,diff,habits:{...sim.habits}};const saved=write(SAVE,save);
 $('room').textContent=label(i)+'　/　'+act.rooms[i%8];show('boss',!!sim.boss);
 if(sim.boss){$('bossname').textContent=who(sim.boss).name;sim.ready=Math.min(13,story.length*3.7)}
 audio.music(sim.boss?who(sim.boss).music:act.music);
 if(index===0)tell(mobile?'가로 화면 권장  ·  오른쪽을 밀어 조준':'WASD 이동　·　'+(opt.swap?'우클릭 사격　·　좌클릭 발도':'좌클릭 사격　·　우클릭 발도'),5);
 if(!saved)tell('이 브라우저에서 자동 저장을 사용할 수 없습니다.',5);
 else if(i===16)tell('삼중 소거  ·  일반전에서 버스트로 탄환 3개를 지우면 자동 반격',6);
 else if(i===24)tell('화염검  ·  발도 적중 시 2.4초 동안 추가 피해',6);
 unlock();hud()
}
function pause(){
 if(!sim)return;
 dialog('pause','PAUSE  /  '+modes[diff], '일시정지',label(index)+'  ·  '+current().rooms[index%8]+'\n'+actionText());
 btn('actions','계속',unlock,'hot');btn('actions','설정',()=>settings(true));btn('actions','구역 재시작',()=>enter(index));btn('actions','제목으로',menu)
}
function fallen(){
 dialog('dead','SIGNAL LOST  /  M–07','신호 단절',label(index)+'  ·  '+current().rooms[index%8]+'\n이 구역의 시작 지점에서 다시 접속합니다.');
 btn('actions','다시 도전',()=>enter(index),'hot');btn('actions','제목으로',menu)
}
function finished(){
 if(index<39){enter(index+1);return}
 save.won=true;write(SAVE,save);
 dialog('won','TRANSMISSION COMPLETE','월하잔향',ending.map(l=>l.speaker+'  ·  '+l.text).join('\n\n'));audio.music(12);
 btn('actions','제목으로',menu,'hot');btn('actions','최종전 재도전',()=>enter(39))
}
$('launch').onclick=newCampaign;$('continue').onclick=()=>{diff=save.diff;enter(save.index)};
$('catalog').onclick=()=>{unit=0;gallery()};$('settings').onclick=()=>settings(false);
$('exitView').onclick=menu;$('prev').onclick=()=>gallery(-1);$('next').onclick=()=>gallery(1);
document.querySelectorAll('[data-pose]').forEach(b=>b.onclick=()=>{
 view.pose=b.dataset.pose;document.querySelectorAll('[data-pose]').forEach(k=>k.classList.toggle('chosen',k===b))
});
$('full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>{})};
$('sound').onclick=()=>{opt.muted=!opt.muted;prefs()};
$('pause').onclick=pause;
window.addEventListener('pointerdown',e=>{audio.unlock();if(e.target.closest('button'))audio.play('select')},{capture:true});
window.addEventListener('contextmenu',e=>e.preventDefault());
const actions={Space:'jump',KeyE:'pulse',KeyR:'reload',ShiftLeft:'dash',ShiftRight:'dash',KeyJ:'slice',KeyF:'fire'};
function action(a){
 if(screen!=='play')return;
 if(sim.boss&&sim.ready>0&&a==='jump'){sim.ready=0;sim.skip=true;return}
 sim.action(a)
}
window.addEventListener('keydown',e=>{
 if($('blueprint').open)return;
 if(e.repeat)return;
 if(e.code==='Escape'){
  if(screen==='play')pause();else if(screen==='pause')unlock();else if(screen==='settings'){if(sim)pause();else switchTo('title')}else if(screen==='viewer')menu();else if(screen==='setup')switchTo('title');return
 }
 if(screen==='viewer'&&['ArrowLeft','ArrowRight'].includes(e.code)){gallery(e.code==='ArrowRight'?1:-1);return}
 if(screen!=='play')return;
 keys.add(e.code);audio.unlock();if(actions[e.code]){e.preventDefault();action(actions[e.code])}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function rotate(x,y,touch){
 if(screen!=='play')return;
 const k=(touch?3.15/Math.max(innerWidth,innerHeight):.0021)*opt.gain,p=sim.player;
 p.yaw-=x*k;p.pitch=clamp(p.pitch-y*k*(opt.invert?-1:1),-1.23,1.23)
}
canvas.addEventListener('pointerdown',e=>{
 if(screen==='viewer'||e.pointerType==='touch'){
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});return
 }
 if(screen!=='play'||![0,2].includes(e.button))return;
 requestMouse();const a=(e.button===0)!==opt.swap?'fire':'slice';buttons.set('m'+e.button,a);action(a)
});
window.addEventListener('pointermove',e=>{
 if(screen==='title')view.mx=e.clientX/innerWidth-.5;
 const t=pointers.get(e.pointerId);
 if(t){
  if(screen==='viewer')view.turn+=(e.clientX-t.x)*.012;else rotate(e.clientX-t.x,e.clientY-t.y,true);
  t.x=e.clientX;t.y=e.clientY
 }else if(e.pointerType==='mouse'&&screen==='play'&&(document.pointerLockElement===canvas||e.target===canvas))rotate(e.movementX,e.movementY,false)
});
window.addEventListener('wheel',e=>{if(screen==='viewer')view.zoom=clamp(view.zoom-e.deltaY*.001,.62,1.55)},{passive:true});
function release(e){
 pointers.delete(e.pointerId);buttons.delete(e.pointerId);if(e.pointerType==='mouse')buttons.delete('m'+e.button);
 if(stick.id===e.pointerId){stick.x=stick.y=0;stick.id=-1;$('stick').firstElementChild.style.transform='none'}
}
for(const name of ['pointerup','pointercancel'])window.addEventListener(name,release);
function updateStick(e){
 if(e.pointerId!==stick.id)return;
 const b=$('stick').getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
 const size=b.width*.36,scale=Math.max(size,Math.hypot(x,y));stick.x=x/scale;stick.y=y/scale;
 $('stick').firstElementChild.style.transform='translate('+stick.x*size+'px,'+stick.y*size+'px)'
}
$('stick').onpointerdown=e=>{stick.id=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);updateStick(e)};
$('stick').onpointermove=updateStick;
document.querySelectorAll('[data-t]').forEach(b=>b.onpointerdown=e=>{
 e.preventDefault();b.setPointerCapture(e.pointerId);buttons.set(e.pointerId,b.dataset.t);action(b.dataset.t)
});
window.addEventListener('blur',()=>{if(screen==='play')pause();else resetInput()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&screen==='play')pause()});
let heldLock=false;
document.addEventListener('pointerlockchange',()=>{
 const locked=document.pointerLockElement===canvas;if(heldLock&&!locked&&screen==='play')pause();heldLock=locked
});
function hud(){
 const p=sim.player,stage=current(),n=sim.total-sim.scored;
 const text=(node,str)=>{if(node.textContent!==str)node.textContent=str};
 text($('order'),sim.clear?'다음 관문으로 이동':sim.trains?sim.boarded?'앞칸의 노란 연결기를 발도로 절단':'이중점프로 화물칸 탑승':sim.boss?'야간 기록 회수':'잔여 경비기  '+n+' / '+sim.total);
 const leader=sim.leader;
 document.body.classList.toggle('upended',!!leader?.inverted);
 if(leader?.inverted)text($('order'),'육화  /  좌우 반전 + 시야 역전');
 else if(leader?.reversed)text($('order'),'육화  /  좌우 이동 반전');
 else if(p.chilled&&leader)text($('order'),'눈밭  /  이동 감속');
 else if(leader?.barrier>0)text($('order'),'공허 장막  /  공격 무효');
 else if(leader?.action)text($('order'),leader.action.text);
 if(sim.boss==='proxy'&&sim.foes[0].phase&&!sim.foes[0].injecting)text($('bossname'),who('mutant').name);
 if(sim.boss)$('bossbar').style.width=100*sim.foes[0].hp/sim.foes[0].max+'%';
 for(let i=0;i<5;i++)$('health').children[i].classList.toggle('on',i<p.hp);
 text($('dash'),'회피 '+(p.dashCD>0?p.dashCD.toFixed(1):'준비'));text($('burst'),'버스트 '+(p.burst>0?p.burst.toFixed(1):'준비'));
 text($('ammo').firstElementChild,String(p.ammo).padStart(2,'0'));
 const sword=(index>=24?'화염검':'발도')+(p.buff?' ↑':'');
 text($('reload'),p.reload?'장전 중':sword+'  /  '+(p.charge>=3?'강화탄 준비':'강화탄 '+Math.floor(p.charge/3*100)+'%'));
 const k=Math.floor(sim.t/3.7);
 if(shown!==k&&story[k]){text($('caption').firstElementChild,story[k].speaker);text($('caption').lastElementChild,story[k].text);shown=k}
 show('caption',!sim.skip&&!sim.clear&&!!story[k]&&(!sim.boss||sim.ready>0));
 const hint=sim.boss&&sim.ready>0?(mobile?'점프':'SPACE')+'  ·  대면 건너뛰기':sim.tipUntil>sim.t?sim.tip:'';
 text($('prompt'),hint);show('prompt',!!hint)
}
let last=performance.now(),hudTime=0;
function draw(now){
 const dt=Math.min(.085,Math.max(0,(now-last)/1000));last=now;
 if(screen==='play'){
  if(sim.pending){requestAnimationFrame(draw);return}
  const key=k=>+keys.has(k);
  input.right=key('KeyD')-key('KeyA')+stick.x;input.forward=key('KeyW')-key('KeyS')-stick.y;
  input.fire=keys.has('KeyF')||[...buttons.values()].includes('fire');input.slice=keys.has('KeyJ')||[...buttons.values()].includes('slice');
  rotate((key('ArrowRight')-key('ArrowLeft'))*dt*970,(key('ArrowDown')-key('ArrowUp'))*dt*780,false);
  const n=Math.max(1,Math.ceil(dt*90));for(let i=0;i<n;i++)sim.step(dt/n,input);
  renderer.renderCombat(dt);
  if(now>hudTime){hud();hudTime=now+55}
  if(sim.player.hp<=0)fallen();else if(sim.done)finished()
 }else if(!sim&&!$('blueprint').open)renderer.portrait(dt,view);
 requestAnimationFrame(draw)
}
try{
 for(let i=0;i<5;i++)$('health').append(document.createElement('i'));
 renderer=buildRenderer(opt.quality);await menu();renderer.portrait(0,view);
 show('load',false);requestAnimationFrame(draw)
}catch(e){console.error(e);$('status').textContent='3D 초기화 실패 · '+e.message;$('load').querySelector('a').hidden=false}
