window.Abyss = window.Abyss || {};
window.Abyss.Lobby = window.Abyss.Lobby || {};

window.Abyss.Lobby.Data = {
  CLASSES: [
    {
      id: 'fighter',
      polchoClassId: 'swordsman',
      name: '전사',
      eng: 'FIGHTER',
      role: '근접 탱커',
      accent: '#ef4444',
      desc: '양손 대검으로 전선을 버티는 근접 탱커',
      stats: { hp: 92, atk: 78, agi: 58, mag: 25 },
      skills: [
        { name: '십자 검기 난무', tag: 'Q', desc: '전방·8방향 관통 검기 발사' },
        { name: '회전 참격', tag: 'E', desc: '주변 회전 베기 · 근접 탄막 제거' },
        { name: '성광 심판', tag: 'R', desc: '전체 탄막 소거 · 광역 심판' }
      ]
    },
    {
      id: 'ranger',
      polchoClassId: 'ranger',
      name: '궁수',
      eng: 'RANGER',
      role: '원거리 딜러',
      accent: '#22c55e',
      desc: '장궁으로 원거리 표적을 꿰뚫는 딜러',
      stats: { hp: 62, atk: 84, agi: 88, mag: 35 },
      skills: [
        { name: '관통 일제사격', tag: 'Q', desc: '부채꼴 7발 고속 관통 화살' },
        { name: '질풍 화살비', tag: 'E', desc: '탄막 분산 · 범위 화살비' },
        { name: '영혼 폭풍', tag: 'R', desc: '전체 탄막 소거 · 16발 관통 폭풍' }
      ]
    },
    {
      id: 'wizard',
      polchoClassId: 'mage',
      name: '마법사',
      eng: 'WIZARD',
      role: '광역 마법',
      accent: '#38bdf8',
      desc: '비전 주문으로 광역 화력을 펼치는 마도사',
      stats: { hp: 48, atk: 42, agi: 60, mag: 98 },
      skills: [
        { name: '비전 유도탄', tag: 'Q', desc: '적 추적 7발 비전 별탄' },
        { name: '심연 파동', tag: 'E', desc: '탄막 소거 · 넉백 광역 피해' },
        { name: '아스트랄 노바', tag: 'R', desc: '전체 탄막 소거 · 별빛 대폭발' }
      ]
    },
    {
      id: 'rogue',
      polchoClassId: 'ranger',
      name: '도적',
      eng: 'ROGUE',
      role: '고속 암살',
      accent: '#a855f7',
      desc: '쌍단검으로 빈틈을 노리는 고속 암살자',
      stats: { hp: 56, atk: 88, agi: 96, mag: 30 },
      skills: [
        { name: '급소 연사', tag: 'Q', desc: '고속 관통 단검 연사' },
        { name: '그림자 돌풍', tag: 'E', desc: '탄막 분산 · 고속 견제' },
        { name: '암흑 폭풍', tag: 'R', desc: '전체 탄막 소거 · 전방위 난사' }
      ]
    }
  ],

  QUEUE_MODES: {
    solo: {
      id: 'solo',
      name: '솔로',
      fullName: '솔로 모드',
      shortMeta: '8인 개인전',
      maxParty: 1,
      totalPlayers: 8
    },
    squad: {
      id: 'squad',
      name: '다인팟',
      fullName: '다인팟 모드',
      shortMeta: '최대 4인 · 총 8인',
      maxParty: 4,
      totalPlayers: 8
    }
  },

  DUNGEONS: [
    {
      id: 'goblin',
      stageIndex: 0,
      name: '고블린 동굴',
      mode: '1-1 · 리치',
      boss: '지하 묘지의 리치',
      difficulty: '초급',
      diffColor: '#22c55e',
      reward: '+260G'
    },
    {
      id: 'crypt',
      stageIndex: 1,
      name: '잊혀진 지하 묘지',
      mode: '1-2 · 미노타우로스',
      boss: '미궁의 미노타우로스',
      difficulty: '중급',
      diffColor: '#38bdf8',
      reward: '+400G'
    },
    {
      id: 'ruins',
      stageIndex: 2,
      name: '고대 폐허',
      mode: '1-3 · 강화 리치',
      boss: '강화된 리치',
      difficulty: '상급',
      diffColor: '#ef4444',
      reward: '+560G'
    }
  ],

  GUILD_RAIDS: [
    {
      id: 'guild_lich',
      name: '지하 묘지의 대리치',
      imgKey: 'crypt',
      reward: '영웅~전설 무기 · +1,200G',
      status: '준비 중',
      featured: true
    },
    {
      id: 'guild_mino',
      name: '붉은 일식의 미노타우로스',
      imgKey: 'ruins',
      reward: '전설~신화 유물 · +2,000G',
      status: '준비 중',
      featured: false
    }
  ],

  INITIAL_GUILD: {
    name: '여명의 기사단',
    level: 3,
    maxMembers: 20,
    checkedIn: false,
    members: [
      { id: 'gm_1', nick: '용화', classId: 'rogue', level: 12, role: '부길드장', online: true },
      { id: 'gm_2', nick: '흑기사K', classId: 'fighter', level: 10, role: '길드원', online: true },
      { id: 'gm_3', nick: '밤의활', classId: 'ranger', level: 9, role: '길드원', online: true },
      { id: 'gm_4', nick: '아케인', classId: 'wizard', level: 8, role: '길드원', online: false }
    ]
  },

  PARTY_CANDIDATES: [
    { id: 'cand_1', nick: '용화', classId: 'rogue', level: 12, tag: '길드' },
    { id: 'cand_2', nick: '흑기사K', classId: 'fighter', level: 10, tag: '길드' },
    { id: 'cand_3', nick: '밤의활', classId: 'ranger', level: 9, tag: '길드' },
    { id: 'cand_4', nick: '아케인', classId: 'wizard', level: 8, tag: '친구' },
    { id: 'cand_5', nick: '그림자', classId: 'rogue', level: 7, tag: '친구' }
  ],

  INITIAL_FRIENDS: [
    { id: 'fr_1', nick: '용화', classId: 'rogue', level: 12, online: true, status: '선술집 대기 중' },
    { id: 'fr_2', nick: '아케인', classId: 'wizard', level: 8, online: true, status: '선술집 대기 중' },
    { id: 'fr_3', nick: '밤의활', classId: 'ranger', level: 9, online: true, status: '장비 정비 중' },
    { id: 'fr_4', nick: '그림자', classId: 'rogue', level: 7, online: false, status: '오프라인' }
  ],

  INITIAL_FRIEND_REQUESTS: [
    { id: 'freq_1', nick: '별빛검사', classId: 'fighter', level: 11 }
  ],

  INITIAL_EQUIPMENT: [
    { slot: '무기', name: '강철 대검', grade: 'rare', stat: '공격 +24', glyph: 'SWD' },
    { slot: '보조', name: '원형 철 방패', grade: 'common', stat: '방어 +14', glyph: 'SHD' },
    { slot: '투구', name: '단단한 철투구', grade: 'uncommon', stat: '방어 +11', glyph: 'HLM' },
    { slot: '갑옷', name: '모험가 흉갑', grade: 'uncommon', stat: '체력 +35', glyph: 'ARM' },
    { slot: '장갑', name: '가죽 전투장갑', grade: 'common', stat: '공속 +4%', glyph: 'GLV' },
    { slot: '신발', name: '가벼운 가죽부츠', grade: 'common', stat: '이속 +6', glyph: 'BTS' }
  ],

  INITIAL_INVENTORY: [
    { id: 'inv1', name: '체력 물약', qty: 5, grade: 'common', stat: 'HP +45', glyph: 'POT', color: '#ef4444' },
    { id: 'inv2', name: '황금 왕관', qty: 1, grade: 'epic', stat: '판매 420G', glyph: 'CRN', color: '#f5b82e' },
    { id: 'inv3', name: '에메랄드 원석', qty: 2, grade: 'rare', stat: '판매 180G', glyph: 'GEM', color: '#10b981' },
    { id: 'inv4', name: '횃불 묶음', qty: 3, grade: 'common', stat: '시야 확보', glyph: 'TRC', color: '#f97316' },
    { id: 'inv5', name: '루비 반지', qty: 1, grade: 'rare', stat: '치명 +5%', glyph: 'RNG', color: '#f43f5e' },
    { id: 'inv6', name: '붕대', qty: 4, grade: 'common', stat: '출혈 해제 · HP +20', glyph: 'BND', color: '#cbd5e1' }
  ],

  INITIAL_STASH: [
    { id: 'st1', name: '고대 은화 주머니', qty: 3, grade: 'uncommon', stat: '판매 150G', glyph: 'BAG', color: '#eab308' },
    { id: 'st2', name: '비전 마나 물약', qty: 4, grade: 'uncommon', stat: 'MP +50', glyph: 'MNA', color: '#38bdf8' },
    { id: 'st3', name: '암살자의 단검', qty: 1, grade: 'epic', stat: '공격 +31 · 치명 +8%', glyph: 'DGR', color: '#a855f7' },
    { id: 'st4', name: '엘프의 장궁', qty: 1, grade: 'rare', stat: '공격 +27 · 사거리 +12%', glyph: 'BOW', color: '#22c55e' }
  ],

  SHOP_ITEMS: [
    { id: 'sh1', name: '상급 체력 물약', price: 80, grade: 'uncommon', stat: 'HP +75', glyph: 'POT', color: '#ef4444' },
    { id: 'sh2', name: '비전 마나 물약', price: 90, grade: 'uncommon', stat: 'MP +60', glyph: 'MNA', color: '#38bdf8' },
    { id: 'sh3', name: '자물쇠 따개', price: 120, grade: 'common', stat: '잠긴 상자 개방', glyph: 'KEY', color: '#cbd5e1' },
    { id: 'sh4', name: '강화 흑철 단검', price: 360, grade: 'rare', stat: '공격 +28 · 출혈 +4%', glyph: 'DGR', color: '#a855f7' },
    { id: 'sh5', name: '수호기사의 방패', price: 420, grade: 'rare', stat: '방어 +26', glyph: 'SHD', color: '#60a5fa' },
    { id: 'sh6', name: '황금 부적', price: 650, grade: 'epic', stat: '전리품 +15%', glyph: 'CHM', color: '#f5b82e' }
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
      { rank: 1, nick: '밤의활', cls: '궁수', value: '84' },
      { rank: 2, nick: '용화', cls: '도적', value: '79' },
      { rank: 3, nick: '그림자칼날', cls: '도적', value: '63' },
      { rank: 4, nick: '흑기사K', cls: '전사', value: '51' },
      { rank: 5, nick: '불꽃마도', cls: '마법사', value: '44' }
    ],
    escapes: [
      { rank: 1, nick: '흑기사K', cls: '전사', value: '47' },
      { rank: 2, nick: '아케인', cls: '마법사', value: '41' },
      { rank: 3, nick: '용화', cls: '도적', value: '38' },
      { rank: 4, nick: '보물수집가', cls: '궁수', value: '32' },
      { rank: 5, nick: '고블린헌터', cls: '전사', value: '29' }
    ]
  }
};
