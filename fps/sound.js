// One gesture unlocks the shared AudioContext. Short cues are decoded once;
// long music loops stream, so a phone never has to decode a whole score to RAM.
const asset = name => new URL('../'+name, import.meta.url).href;
const samples = ['jump','shotgun','shotgun-cock','rifle',
  ...Array.from({length:6},(_,i)=>'footstep-0'+(i+1))];
const buffers = new Map(), last = Object.create(null);
const settings = {fx:.8,bgm:.65,muted:false,paused:false};
const clamp = n => Math.min(1,Math.max(0,n));
let ctx, fxBus, musicBus, stream, source, hiss, unlocked=false;
let current=0, requested=0, serial=0, stepNumber=0, switchTimer=0, loading=false;

function fade(gain,volume,seconds=.03) {
  if(!gain||!ctx)return;
  const t=ctx.currentTime;
  gain.cancelScheduledValues(t);gain.setTargetAtTime(volume,t,seconds);
}
function levels() {
  const quiet=settings.muted||document.hidden;
  const bgm=quiet||!requested ? 0 : settings.bgm*(settings.paused?.095:.42);
  fade(fxBus?.gain,quiet?0:settings.fx,.012);
  if(source) fade(musicBus.gain,bgm,.08);
  else if(stream) stream.volume=bgm;
}
async function decode(name) {
  try {
    const res=await fetch(asset('sfx-'+name+'.wav'));
    if(res.ok)buffers.set(name,await ctx.decodeAudioData(await res.arrayBuffer()));
  } catch { /* Procedural fallback already available in play(). */ }
}
function prepare() {
  stream=new Audio();
  stream.preload='none';stream.loop=true;stream.setAttribute('playsinline','');
  try {
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    fxBus=ctx.createGain();
    const limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-10;limiter.knee.value=9;limiter.ratio.value=5;
    limiter.attack.value=.005;limiter.release.value=.13;
    fxBus.connect(limiter);limiter.connect(ctx.destination);
    const len=Math.ceil(ctx.sampleRate*.48);
    hiss=ctx.createBuffer(1,len,ctx.sampleRate);
    const channel=hiss.getChannelData(0);
    for(let i=0;i<len;i++)channel[i]=Math.random()*2-1;
    musicBus=ctx.createGain();musicBus.gain.value=0;musicBus.connect(ctx.destination);
    source=ctx.createMediaElementSource(stream);source.connect(musicBus);
  } catch { /* Media-element music still works on devices without Web Audio. */ }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stream.pause();
    else if(unlocked) { if(ctx?.state==='suspended')ctx.resume().catch(()=>{}); syncMusic(); }
    levels();
  });
  levels();
}
function startStream() {
  if(!stream||!requested||document.hidden||!stream.paused||loading)return;
  const token=serial;
  loading=true;
  try {Promise.resolve(stream.play()).catch(()=>{}).finally(()=>{if(token===serial)loading=false;});}
  catch {loading=false;}
}
function syncMusic() {
  if(!unlocked||!stream||document.hidden)return;
  if(current===requested){if(requested)startStream();return;}
  const token=++serial;
  loading=false;clearTimeout(switchTimer);
  const change=()=>{
    if(token!==serial)return;
    stream.pause();
    current=requested;
    if(!requested){stream.removeAttribute('src');stream.load();return;}
    stream.src=asset('music-track-'+String(current).padStart(2,'0')+'.mp3');
    levels();startStream();
  };
  if(current&&!stream.paused&&source){
    fade(musicBus.gain,0,.017);switchTimer=setTimeout(change,85);
  } else change();
}
function unlock() {
  if(!stream)prepare();
  unlocked=true;
  if(ctx&&ctx.state!=='running')ctx.resume().catch(()=>{});
  // Hand the stream its first play() during the actual input callback.
  syncMusic();
  if(ctx&&!serialLoaded){serialLoaded=true;for(const name of samples)void decode(name);}
}
let serialLoaded=false;
function music(n) {
  const num=Number(n);
  const next=Number.isInteger(num)&&num>=1&&num<=12?num:0;
  if(next===requested)return;
  requested=next;
  if(current===requested){++serial;loading=false;clearTimeout(switchTimer);levels();}
  syncMusic();
}
function set(options={}) {
  for(const key of ['fx','bgm'])if(Number.isFinite(options[key]))settings[key]=clamp(options[key]);
  for(const key of ['muted','paused'])if(typeof options[key]==='boolean')settings[key]=options[key];
  if(unlocked)levels();
}
function envelope(node,volume,time,duration,at=.006) {
  const gain=ctx.createGain();
  gain.gain.setValueAtTime(.00001,time);
  gain.gain.linearRampToValueAtTime(volume,time+at);
  gain.gain.exponentialRampToValueAtTime(.00001,time+duration);
  node.connect(gain);gain.connect(fxBus);
}
function tone(freq,end,duration,volume,delay=0,type='sine') {
  const voice=ctx.createOscillator(),t=ctx.currentTime+delay;
  voice.type=type;voice.frequency.setValueAtTime(freq,t);
  voice.frequency.exponentialRampToValueAtTime(end,t+duration);
  envelope(voice,volume,t,duration);voice.start(t);voice.stop(t+duration+.01);
}
function air(freq,end,duration,volume,delay=0,attack=.008) {
  const t=ctx.currentTime+delay,node=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
  node.buffer=hiss;node.loop=true;node.connect(filter);filter.type='bandpass';filter.Q.value=.85;
  filter.frequency.setValueAtTime(freq,t);filter.frequency.exponentialRampToValueAtTime(end,t+duration);
  envelope(filter,volume,t,duration,attack);node.start(t);node.stop(t+duration+.01);
}
function sample(name,volume,rate=1) {
  const buffer=buffers.get(name);
  if(!buffer)return false;
  const node=ctx.createBufferSource(),gain=ctx.createGain();
  node.buffer=buffer;node.playbackRate.value=rate;gain.gain.value=volume;
  node.connect(gain);gain.connect(fxBus);node.start();
  return true;
}
const repeatLimit={step:.115,enemy:.085,hit:.042,kill:.055,parry:.085,empty:.19,hurt:.11};
const footfalls=[1,4,2,5,3,6];
function play(name) {
  if(!unlocked||!ctx||!fxBus||!hiss||settings.muted||document.hidden||settings.fx===0||
    (settings.paused&&name!=='select'))return;
  const now=ctx.currentTime;
  if(now-(last[name]??-1)<(repeatLimit[name]||.024))return;
  last[name]=now;
  const variation=.97+Math.random()*.06;
  switch(name){
    case 'step':
      if(!sample('footstep-0'+footfalls[stepNumber++%6],.29,variation))air(300,125,.105,.23);
      break;
    case 'jump':
      if(!sample('jump',.41,variation))air(380,1450,.24,.26,.005,.031);
      break;
    case 'fire':
      if(!sample('shotgun',.58,variation))air(2900,290,.27,.65);
      tone(185,49,.24,.2);tone(640,168,.14,.06,.006,'triangle');break;
    case 'reload':
      if(!sample('shotgun-cock',.41,.95)){air(2300,750,.16,.32);air(1780,870,.18,.26,.2);}
      tone(510,600,.14,.045,.29);break;
    case 'slash':
      air(520,3900,.22,.54,0,.04);air(3400,460,.19,.31,.051);
      tone(1520,670,.18,.042,.049);break;
    case 'burst':
      air(190,1980,.4,.44,0,.025);tone(294,50,.41,.21);tone(382,865,.32,.075,.04);break;
    case 'dash':air(430,2340,.21,.4,0,.023);tone(186,66,.16,.11);break;
    case 'hit':air(1650,750,.089,.29);tone(630,255,.083,.078);break;
    case 'parry':
      air(4800,2040,.14,.32);tone(1360,1110,.32,.095);tone(2210,1880,.21,.047,.012);break;
    case 'hurt':tone(138,39,.35,.23);air(650,110,.28,.31);break;
    case 'kill':
      air(2220,190,.32,.4);tone(215,64,.22,.13);tone(950,540,.26,.043,.013,'triangle');break;
    case 'clear':
      [392,587.33,783.99,987.77].forEach((hz,i)=>tone(hz,hz,.67,.093,i*.11));break;
    case 'charge':
      tone(126,860,1.34,.16,0,'triangle');air(440,6500,1.37,.26,0,.8);
      tone(550,1100,.58,.08,.95);break;
    case 'beam':
      air(3200,143,.6,.62);tone(118,43,.55,.25);break;
    case 'enemy':
      if(!sample('rifle',.19,.86*variation))air(1100,320,.17,.27);
      tone(375,135,.1,.046,.002,'triangle');break;
    case 'select':tone(550,795,.091,.074);tone(1100,990,.11,.032,.044);break;
    case 'empty':air(1250,640,.061,.19);tone(344,175,.073,.065,0,'triangle');break;
  }
}
export const audio=Object.freeze({unlock,music,set,play});
