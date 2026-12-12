// Windup and recovery are independent, in seconds. Spread is the complete arc.
// The simulator receives a fresh description, never a mutable reference to the score.
const patterns = {
  guard: [0xff6545, [
    ['volley',1,9,0,.67,1.76,'감시병 · 단발'],
    ['volley',2,8,.22,.8,2.08,'감시병 · 견제']
  ]],
  rusher: [0xff8b44, [
    ['dash',1,11,0,.77,1.97,'돌격병 · 돌진'],
    ['dash',1,13,0,.89,2.25,'돌격병 · 강습']
  ]],
  shield: [0xffc953, [
    ['guard',1,8,0,.96,2.18,'방패병 · 방어 태세'],
    ['volley',2,9,.29,.76,1.93,'방패병 · 제압']
  ]],
  heavy: [0xff6545, [
    ['volley',4,8.5,.61,1.02,2.29,'중갑병 · 부채꼴 사격'],
    ['volley',3,10,.39,.9,2.12,'중갑병 · 집중 사격']
  ]],
  breaker: [0xffc757, [
    ['volley',3,9,.52,.9,1.54,'쇄우 · 파쇄탄'],
    ['dash',1,12,0,1.05,1.77,'쇄우 · 궤도 돌진'],
    ['meteor',2,9,0,1.2,1.68,'쇄우 · 고철 낙하'],
    ['volley',5,8,.93,.98,1.72,'쇄우 · 압착 사격']
  ], ['beam',1,16,0,1.48,2.1,'쇄우 · 절단 광선']],
  warden: [0xff4666, [
    ['volley',5,10,.68,.78,1.39,'철각 · 판넬 일제 사격'],
    ['meteor',3,10,0,1.08,1.54,'철각 · 유도 포화'],
    ['volley',3,12,.32,.72,1.55,'철각 · 교차 사격'],
    ['dash',1,14,0,.93,1.71,'철각 · 중장 돌진']
  ], ['beam',1,18,0,1.64,2.14,'철각 · 주포 충전',2]],
  hunter: [0xff9654, [
    ['guard',2,10,.26,.86,1.36,'적린 · 반사장 전개'],
    ['dash',1,14,0,.81,1.67,'적린 · 반사 돌진'],
    ['blink',3,10,.47,.78,1.55,'적린 · 거울 측보'],
    ['volley',5,10,.61,.8,1.4,'적린 · 산탄 사격']
  ], ['dash',1,16,0,.74,1.48,'적린 · 추격 강습']],
  furnace: [0xff693b, [
    ['meteor',3,10,0,.96,1.27,'홍련 · 상공 포격'],
    ['volley',5,11,.86,.8,1.31,'홍련 · 총열 부채'],
    ['meteor',4,10,0,1.11,1.45,'홍련 · 포화 낙하'],
    ['ring',10,8,Math.PI*2,.87,1.6,'홍련 · 노심 폭발']
  ], ['meteor',5,10,0,1.14,1.74,'홍련 · 불비']],
  oracle: [0xc49dff, [
    ['blink',3,11,.48,.9,1.41,'육화 · 전위'],
    ['volley',4,12,.45,.67,1.18,'육화 · 심문 속사'],
    ['beam',1,17,0,1.19,1.53,'육화 · 관통 심문'],
    ['blink',5,10,.95,.91,1.48,'육화 · 반전']
  ], ['ring',12,9,Math.PI*2,.93,1.43,'육화 · 역상 추적']],
  weaver: [0x80e8ff, [
    ['ring',14,8,Math.PI*2,.9,1.39,'백면 · 칠성진'],
    ['blink',3,11,.37,.77,1.27,'백면 · 공간 전이'],
    ['meteor',4,8,0,1.04,1.57,'백면 · 빙설 낙하'],
    ['volley',7,11,1.22,.77,1.14,'백면 · 서리 결정']
  ], ['beam',1,16,0,1.19,1.46,'백면 · 극광']],
  revenant: [0xff84b3, [
    ['dash',1,16,0,.8,1.21,'공문 · 월광 찌르기'],
    ['volley',3,14,.46,.68,1.35,'공문 · 삼연 검기'],
    ['guard',4,11,.74,.88,1.19,'공문 · 방패 사격'],
    ['dash',1,17,0,.76,1.39,'공문 · 일섬']
  ], ['beam',1,18,0,1.01,1.5,'공문 · 십자 참월']],
  censor: [0xff5579, [
    ['guard',5,10,.78,.87,1.19,'무명 · 봉인 장벽'],
    ['blink',4,11,.86,.78,1.33,'무명 · 그림자 이동'],
    ['ring',14,9,Math.PI*2,.85,1.19,'무명 · 금서 탄막'],
    ['meteor',4,12,0,1.08,1.4,'무명 · 검은 격자']
  ], ['beam',1,18,0,1.12,1.42,'무명 · 월식']],
  proxy: [0xb3ff70, [
    ['gas',2,9,0,1.08,1.57,'의사 · 독성 플라스크'],
    ['volley',4,11,.73,.77,1.15,'의사 · 시약 분사'],
    ['gas',3,10,0,1.16,1.56,'의사 · 오염 지대'],
    ['meteor',3,11,0,1,1.21,'의사 · 격리 낙하']
  ], ['dash',1,16,0,.81,1.34,'의사 · 광기 강습']],
  echo: [0xbc88ff, [
    ['dash',1,17,0,.72,1.17,'잔영 · 거울 발도'],
    ['volley',5,13,.7,.68,1.06,'잔영 · 역상 산탄'],
    ['blink',3,13,.4,.79,1.08,'잔영 · 이중 도약'],
    ['guard',4,12,.67,.83,1.22,'잔영 · 반격 자세'],
    ['ring',14,9.5,Math.PI*2,.82,1.27,'잔영 · 삼연 버스트']
  ], ['blink',5,12,.89,.78,1.32,'잔영 · 잔상 협공']]
};

export function chooseAttack(kind,cycle=0,phase=0,distance=12) {
  const [color,normal,extra]=Object.hasOwn(patterns,kind)?patterns[kind]:patterns.guard;
  const second=!!phase&&!!extra;
  const index=Math.abs(Math.trunc(cycle)||0)%(normal.length+(second?1:0));
  let score=index===normal.length?extra:normal[index];
  if(second&&kind==='proxy') {
    // In the mutant phase the flask sequence is replaced by a charge and falling debris.
    if(index===0)score=extra;
    if(index===1)score=['volley',3,12,.59,.89,1.34,'의사 · 파편 투척'];
    if(index===2)score=['meteor',4,10,0,1.07,1.38,'의사 · 지반 파열'];
    if(index===normal.length)score=['ring',11,9,Math.PI*2,.94,1.23,'의사 · 충격파'];
  }
  let [type,count,speed,spread,windup,cooldown,text,damage=1]=score;
  if(second){
    speed*=1.07;
    cooldown=Math.max(.94,cooldown*.92);
    if(type==='volley'&&count<7){count+=2;spread+=.2;}
  }
  // At point-blank range leave time to dodge the cue, especially after a blink.
  if(distance<4){ windup+=.18; if(type!=='dash')speed*=.9; }
  return {type,count,speed,spread,windup,cooldown,color,damage,text};
}
