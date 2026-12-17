window.Abyss = window.Abyss || {};
window.Abyss.Lobby = window.Abyss.Lobby || {};

window.Abyss.Lobby.Data = {
  CLASSES: [
    {
      id: 'fighter',
      polchoClassId: 'swordsman',
      name: '전사',
      eng: 'FIGHTER',
      role: '근접 탱커 · 밸런스',
      accent: '#ef4444',
      desc: '강인한 체력과 대검으로 던전의 선봉을 지키는 정통 전투 클래스입니다. (던전 전투: 검술사)',
      stats: { hp: 92, atk: 78, agi: 58, mag: 25 },
      skills: [
        { name: '십자 검기 난무', tag: 'Q 스킬', desc: '사방 8방향과 전방으로 관통하는 황금 검기를 발사합니다.' },
        { name: '회전 참격', tag: 'E 스킬', desc: '주변을 강하게 베어 피해를 주고 근접한 적 탄막을 지워냅니다.' },
        { name: '성광 심판', tag: 'R 궁극기', desc: '모든 적 탄막을 소거하고 전체 적에게 거대한 성광 심판을 내립니다.' }
      ]
    },
    {
      id: 'ranger',
      polchoClassId: 'ranger',
      name: '궁수',
      eng: 'RANGER',
      role: '원거리 딜러 · 정찰',
      accent: '#22c55e',
      desc: '날카로운 시야와 관통 궁술, 빠른 포탈 조작으로 어둠 속 적을 제압하는 추적자입니다. (던전 전투: 궁수)',
      stats: { hp: 62, atk: 84, agi: 88, mag: 35 },
      skills: [
        { name: '관통 일제사격', tag: 'Q 스킬', desc: '부채꼴로 7발의 고속 관통 영혼 화살을 쏟아붓습니다.' },
        { name: '질풍 화살비', tag: 'E 스킬', desc: '바람의 장벽으로 탄막을 흩뿌리고 주변 적들에게 화살비를 내립니다.' },
        { name: '영혼 폭풍', tag: 'R 궁극기', desc: '16발의 관통 영혼 화살 폭풍과 함께 화면 전체 탄막을 제거합니다.' }
      ]
    },
    {
      id: 'wizard',
      polchoClassId: 'mage',
      name: '마법사',
      eng: 'WIZARD',
      role: '원소 마법 · 광역 화력',
      accent: '#38bdf8',
      desc: '비전 결정 지팡이로 유도 별탄과 강력한 광역 주문을 쏟아내는 마도사입니다. (던전 전투: 마법사)',
      stats: { hp: 48, atk: 42, agi: 60, mag: 98 },
      skills: [
        { name: '비전 유도탄', tag: 'Q 스킬', desc: '적을 끝까지 추적하는 7발의 강력한 비전 별탄을 발사합니다.' },
        { name: '심연 파동', tag: 'E 스킬', desc: '넓은 심연 파동으로 탄막을 지우고 적들을 밀어내며 피해를 줍니다.' },
        { name: '아스트랄 노바', tag: 'R 궁극기', desc: '별빛 대폭발로 화면 전체 탄막을 소멸시키고 막대한 피해를 입힙니다.' }
      ]
    },
    {
      id: 'rogue',
      polchoClassId: 'ranger',
      name: '도적',
      eng: 'ROGUE',
      role: '암살 · 고속 기동',
      accent: '#a855f7',
      desc: '빠른 이동 속도와 높은 치명타, 민첩한 포탈 감응으로 전리품을 챙겨 탈출하는 그림자입니다. (전투 테스트: 고속 기동 프리셋)',
      stats: { hp: 56, atk: 88, agi: 96, mag: 30 },
      skills: [
        { name: '급소 연사', tag: 'Q 스킬', desc: '고속 관통 투척으로 적의 빈틈을 꿰뚫습니다.' },
        { name: '그림자 돌풍', tag: 'E 스킬', desc: '주변 탄막을 흩어내고 빠르게 적을 견제합니다.' },
        { name: '암흑 폭풍', tag: 'R 궁극기', desc: '전방위 고속 탄막을 퍼붓고 적의 탄막을 소거합니다.' }
      ]
    }
  ],

  DUNGEONS: [
    {
      id: 'goblin',
      stageIndex: 0,
      name: '고블린 동굴',
      mode: '1-1 지하 납골당 · 6×6 던전',
      players: '보스: 지하 묘지의 리치',
      difficulty: '초급',
      diffColor: '#22c55e',
      avgWait: '매칭 후 바로 던전 입장',
      reward: '클리어 +260G · 6×6 독립 36방 파밍',
      desc: '해골·고블린·좀비·박쥐·미라가 배회하는 6×6 던전입니다. 보스 리치를 처치하고 탈출하세요.'
    },
    {
      id: 'crypt',
      stageIndex: 1,
      name: '잊혀진 지하 묘지',
      mode: '1-2 고대의 미궁 · 6×6 던전',
      players: '보스: 미궁의 미노타우로스',
      difficulty: '중급',
      diffColor: '#38bdf8',
      avgWait: '매칭 후 바로 던전 입장',
      reward: '클리어 +400G · 강화 언데드·고블린',
      desc: '강화된 언데드와 고블린 무리가 지키는 미궁입니다. 중앙 보스방의 미노타우로스가 기다립니다.'
    },
    {
      id: 'ruins',
      stageIndex: 2,
      name: '고대 폐허',
      mode: '1-3 저주받은 성채 · 6×6 던전',
      players: '보스: 강화된 리치',
      difficulty: '상급',
      diffColor: '#ef4444',
      avgWait: '매칭 후 바로 던전 입장',
      reward: '클리어 +560G · 고위험 엘리트 출현',
      desc: '엘리트 몬스터 출현이 증가한 고위험 6×6 던전입니다. 높은 보상이 기다립니다.'
    }
  ],

  INITIAL_EQUIPMENT: [
    { slot: '무기', name: '강철 대검', grade: 'rare', stat: '공격력 +24', glyph: 'SWD' },
    { slot: '보조', name: '원형 철 방패', grade: 'common', stat: '방어력 +14', glyph: 'SHD' },
    { slot: '투구', name: '단단한 철투구', grade: 'uncommon', stat: '방어력 +11', glyph: 'HLM' },
    { slot: '갑옷', name: '모험가 흉갑', grade: 'uncommon', stat: '체력 +35', glyph: 'ARM' },
    { slot: '장갑', name: '가죽 전투장갑', grade: 'common', stat: '공격속도 +4%', glyph: 'GLV' },
    { slot: '신발', name: '가벼운 가죽부츠', grade: 'common', stat: '이동속도 +6', glyph: 'BTS' }
  ],

  INITIAL_INVENTORY: [
    { id: 'inv1', name: '체력 물약', qty: 5, grade: 'common', stat: 'HP +45 회복', glyph: 'POT', color: '#ef4444' },
    { id: 'inv2', name: '황금 왕관', qty: 1, grade: 'epic', stat: '상점 판매가 420G', glyph: 'CRN', color: '#f5b82e' },
    { id: 'inv3', name: '에메랄드 원석', qty: 2, grade: 'rare', stat: '상점 판매가 180G', glyph: 'GEM', color: '#10b981' },
    { id: 'inv4', name: '횃불 묶음', qty: 3, grade: 'common', stat: '어둠 시야 확보', glyph: 'TRC', color: '#f97316' },
    { id: 'inv5', name: '루비 반지', qty: 1, grade: 'rare', stat: '치명타 +5%', glyph: 'RNG', color: '#f43f5e' },
    { id: 'inv6', name: '붕대', qty: 4, grade: 'common', stat: '출혈 해제 · HP +20', glyph: 'BND', color: '#cbd5e1' }
  ],

  INITIAL_STASH: [
    { id: 'st1', name: '고대 은화 주머니', qty: 3, grade: 'uncommon', stat: '교환 가치 150G', glyph: 'BAG', color: '#eab308' },
    { id: 'st2', name: '비전 마나 물약', qty: 4, grade: 'uncommon', stat: 'MP +50 회복', glyph: 'MNA', color: '#38bdf8' },
    { id: 'st3', name: '암살자의 단검', qty: 1, grade: 'epic', stat: '공격력 +31 · 치명 +8%', glyph: 'DGR', color: '#a855f7' },
    { id: 'st4', name: '엘프의 장궁', qty: 1, grade: 'rare', stat: '공격력 +27 · 사거리 +12%', glyph: 'BOW', color: '#22c55e' }
  ],

  SHOP_ITEMS: [
    { id: 'sh1', name: '상급 체력 물약', price: 80, grade: 'uncommon', stat: 'HP +75 즉시 회복', glyph: 'POT', color: '#ef4444' },
    { id: 'sh2', name: '비전 마나 물약', price: 90, grade: 'uncommon', stat: 'MP +60 즉시 회복', glyph: 'MNA', color: '#38bdf8' },
    { id: 'sh3', name: '자물쇠 따개 세트', price: 120, grade: 'common', stat: '잠긴 보물상자 개방', glyph: 'KEY', color: '#cbd5e1' },
    { id: 'sh4', name: '강화 흑철 단검', price: 360, grade: 'rare', stat: '공격력 +28 · 출혈 +4%', glyph: 'DGR', color: '#a855f7' },
    { id: 'sh5', name: '수호기사의 방패', price: 420, grade: 'rare', stat: '방어력 +26 · 막기 강화', glyph: 'SHD', color: '#60a5fa' },
    { id: 'sh6', name: '황금 부적', price: 650, grade: 'epic', stat: '전리품 획득량 +15%', glyph: 'CHM', color: '#f5b82e' }
  ],

  RANKING_DATA: {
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
  },

  PARTY_BOT_NAMES: ['용화', '그림자', '아케인']
};
