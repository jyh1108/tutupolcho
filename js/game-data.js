export const CLASSES = [
  {
    id: 'fighter',
    name: '전사',
    eng: 'FIGHTER',
    role: '근접 탱커 · 밸런스',
    accent: '#ef4444',
    desc: '강인한 체력과 대검으로 던전의 선봉을 지키는 정통 전투 클래스입니다.',
    stats: { hp: 92, atk: 78, agi: 58, mag: 25 },
    skills: [
      { name: '대검 강타', tag: '액티브', desc: '전방 적에게 묵직한 일격을 가해 방어 자세를 무너뜨립니다.' },
      { name: '강철 의지', tag: '패시브', desc: '받는 피해가 12% 감소하고, 체력 30% 이하에서 방어력이 증가합니다.' },
      { name: '전투 함성', tag: '유틸', desc: '잠시 동안 이동 속도와 공격 속도가 상승합니다.' }
    ]
  },
  {
    id: 'ranger',
    name: '궁수',
    eng: 'RANGER',
    role: '원거리 딜러 · 정찰',
    accent: '#22c55e',
    desc: '날카로운 시야와 속사 궁술로 어둠 속 적을 먼저 제압하는 추적자입니다.',
    stats: { hp: 62, atk: 84, agi: 88, mag: 35 },
    skills: [
      { name: '삼연사', tag: '액티브', desc: '화살 세 발을 빠르게 연속 발사해 단일 목표를 집중 타격합니다.' },
      { name: '사냥감 포착', tag: '패시브', desc: '어두운 구역의 적 발자국과 함정을 더 멀리서 감지합니다.' },
      { name: '회피 도약', tag: '유틸', desc: '후방으로 민첩하게 도약하며 거리를 벌립니다.' }
    ]
  },
  {
    id: 'wizard',
    name: '마법사',
    eng: 'WIZARD',
    role: '원소 마법 · 광역 화력',
    accent: '#38bdf8',
    desc: '비전 결정 지팡이로 강력한 화염과 냉기 주문을 쏟아내는 마도사입니다.',
    stats: { hp: 48, atk: 42, agi: 60, mag: 98 },
    skills: [
      { name: '비전 화염구', tag: '액티브', desc: '폭발하는 마력 구체로 넓은 범위의 적에게 큰 피해를 줍니다.' },
      { name: '마력 공명', tag: '패시브', desc: '주문 시전 속도와 마나 자연 회복량이 크게 증가합니다.' },
      { name: '점멸', tag: '유틸', desc: '짧은 거리를 순간 이동해 위기에서 벗어납니다.' }
    ]
  },
  {
    id: 'rogue',
    name: '도적',
    eng: 'ROGUE',
    role: '암살 · 고속 기동',
    accent: '#a855f7',
    desc: '쌍단검과 은신으로 빈틈을 찌르고 전리품을 챙겨 빠져나오는 그림자입니다.',
    stats: { hp: 56, atk: 88, agi: 96, mag: 30 },
    skills: [
      { name: '급소 찌르기', tag: '액티브', desc: '적의 배후에서 치명적인 추가 피해를 입히며 출혈을 부여합니다.' },
      { name: '그림자 잠행', tag: '패시브', desc: '발소리가 줄어들고 잠긴 상자를 여는 속도가 빨라집니다.' },
      { name: '연막탄', tag: '유틸', desc: '시야를 가리는 연막을 펼쳐 추격을 따돌립니다.' }
    ]
  }
];

export const DUNGEONS = [
  {
    id: 'goblin',
    name: '고블린 동굴',
    mode: '1인 싱글 플레이',
    players: '1인 · 최대 6명 매칭',
    difficulty: '초급',
    diffColor: '#22c55e',
    avgWait: '예상 대기 약 00:15',
    reward: '골드 +120 ~ 340 · 일반~희귀 장비',
    desc: '눅눅한 횃불과 붉은 버섯이 자라는 지하 동굴입니다. 입문 모험가가 전리품을 모으기 좋습니다.'
  },
  {
    id: 'crypt',
    name: '잊혀진 지하 묘지',
    mode: '1~3인 파티 플레이',
    players: '최대 3인 파티 · 12명 매칭',
    difficulty: '중급',
    diffColor: '#38bdf8',
    avgWait: '예상 대기 약 00:25',
    reward: '골드 +300 ~ 780 · 희귀~영웅 장비',
    desc: '푸른 영혼 화로가 타오르는 고대 납골당입니다. 강력한 언데드와 값비싼 보물이 잠들어 있습니다.'
  },
  {
    id: 'ruins',
    name: '고대 폐허',
    mode: '3인 하드코어 파티',
    players: '3인 파티 권장 · 15명 매칭',
    difficulty: '상급',
    diffColor: '#ef4444',
    avgWait: '예상 대기 약 00:40',
    reward: '골드 +650 ~ 1,500 · 영웅~전설 유물',
    desc: '붉은 일식 아래 무너진 고대 요새입니다. 위험한 만큼 최고 등급의 유물과 탈출 보상이 기다립니다.'
  }
];

export const INITIAL_EQUIPMENT = [
  { slot: '무기', name: '강철 대검', grade: 'rare', stat: '공격력 +24', glyph: 'SWD' },
  { slot: '보조', name: '원형 철 방패', grade: 'common', stat: '방어력 +14', glyph: 'SHD' },
  { slot: '투구', name: '단단한 철투구', grade: 'uncommon', stat: '방어력 +11', glyph: 'HLM' },
  { slot: '갑옷', name: '모험가 흉갑', grade: 'uncommon', stat: '체력 +35', glyph: 'ARM' },
  { slot: '장갑', name: '가죽 전투장갑', grade: 'common', stat: '공격속도 +4%', glyph: 'GLV' },
  { slot: '신발', name: '가벼운 가죽부츠', grade: 'common', stat: '이동속도 +6', glyph: 'BTS' }
];

export const INITIAL_INVENTORY = [
  { id: 'inv1', name: '체력 물약', qty: 5, grade: 'common', stat: 'HP +45 회복', glyph: 'POT', color: '#ef4444' },
  { id: 'inv2', name: '황금 왕관', qty: 1, grade: 'epic', stat: '상점 판매가 420G', glyph: 'CRN', color: '#f5b82e' },
  { id: 'inv3', name: '에메랄드 원석', qty: 2, grade: 'rare', stat: '상점 판매가 180G', glyph: 'GEM', color: '#10b981' },
  { id: 'inv4', name: '횃불 묶음', qty: 3, grade: 'common', stat: '어둠 시야 확보', glyph: 'TRC', color: '#f97316' },
  { id: 'inv5', name: '루비 반지', qty: 1, grade: 'rare', stat: '치명타 +5%', glyph: 'RNG', color: '#f43f5e' },
  { id: 'inv6', name: '붕대', qty: 4, grade: 'common', stat: '출혈 해제 · HP +20', glyph: 'BND', color: '#cbd5e1' }
];

export const INITIAL_STASH = [
  { id: 'st1', name: '고대 은화 주머니', qty: 3, grade: 'uncommon', stat: '교환 가치 150G', glyph: 'BAG', color: '#eab308' },
  { id: 'st2', name: '비전 마나 물약', qty: 4, grade: 'uncommon', stat: 'MP +50 회복', glyph: 'MNA', color: '#38bdf8' },
  { id: 'st3', name: '암살자의 단검', qty: 1, grade: 'epic', stat: '공격력 +31 · 치명 +8%', glyph: 'DGR', color: '#a855f7' },
  { id: 'st4', name: '엘프의 장궁', qty: 1, grade: 'rare', stat: '공격력 +27 · 사거리 +12%', glyph: 'BOW', color: '#22c55e' }
];

export const SHOP_ITEMS = [
  { id: 'sh1', name: '상급 체력 물약', price: 80, grade: 'uncommon', stat: 'HP +75 즉시 회복', glyph: 'POT', color: '#ef4444' },
  { id: 'sh2', name: '비전 마나 물약', price: 90, grade: 'uncommon', stat: 'MP +60 즉시 회복', glyph: 'MNA', color: '#38bdf8' },
  { id: 'sh3', name: '자물쇠 따개 세트', price: 120, grade: 'common', stat: '잠긴 보물상자 개방', glyph: 'KEY', color: '#cbd5e1' },
  { id: 'sh4', name: '강화 흑철 단검', price: 360, grade: 'rare', stat: '공격력 +28 · 출혈 +4%', glyph: 'DGR', color: '#a855f7' },
  { id: 'sh5', name: '수호기사의 방패', price: 420, grade: 'rare', stat: '방어력 +26 · 막기 강화', glyph: 'SHD', color: '#60a5fa' },
  { id: 'sh6', name: '황금 부적', price: 650, grade: 'epic', stat: '전리품 획득량 +15%', glyph: 'CHM', color: '#f5b82e' }
];

export const RANKING_DATA = {
  score: [
    { rank: 1, nick: '용화', cls: '도적', value: '1,420' },
    { rank: 2, nick: '흑기사K', cls: '전사', value: '1,185' },
    { rank: 3, nick: '밤의활', cls: '궁수', value: '1,040' },
    { rank: 4, nick: '아케인', cls: '마법사', value: '890' },
    { rank: 5, nick: '고블린헌터', cls: '전사', value: '765' }
  ],
  kills: [
    { rank: 1, nick: '밤의활', cls: '궁수', value: '84 킬' },
    { rank: 2, nick: '용화', cls: '도적', value: '79 킬' },
    { rank: 3, nick: '그림자칼날', cls: '도적', value: '63 킬' },
    { rank: 4, nick: '흑기사K', cls: '전사', value: '51 킬' },
    { rank: 5, nick: '불꽃마도', cls: '마법사', value: '44 킬' }
  ],
  escapes: [
    { rank: 1, nick: '흑기사K', cls: '전사', value: '47 회' },
    { rank: 2, nick: '아케인', cls: '마법사', value: '41 회' },
    { rank: 3, nick: '용화', cls: '도적', value: '38 회' },
    { rank: 4, nick: '보물수집가', cls: '궁수', value: '32 회' },
    { rank: 5, nick: '고블린헌터', cls: '전사', value: '29 회' }
  ]
};

export const PARTY_BOT_NAMES = ['용화', '그림자', '아케인'];
