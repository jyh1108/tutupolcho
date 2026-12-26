window.Abyss.Config = {
  APP_VERSION: "v12.15",
  CANVAS_WIDTH: 960,
  CANVAS_HEIGHT: 540,

  VIEWPORT: {
    UI_WIDTH: 740,
    UI_HEIGHT: 416,
    CANVAS_WIDTH: 960,
    CANVAS_HEIGHT: 540,
    FORCE_LANDSCAPE: true,
    isRotated: false
  },

  // 방 기준 로컬 월드 좌표 (항상 (0, 0) 중심, 카메라가 플레이어를 추적)
  ARENA: {
    CX: 0,
    CY: 0,
    RADIUS: 520,
    HALF_W: 510,
    HALF_H: 350,
    PORTAL_DIST: 454,
    PORTAL_X: 454,
    PORTAL_Y: 294,
    PORTAL_RADIUS: 56
  },

  DUNGEON: {
    GRID_WIDTH: 6,
    GRID_HEIGHT: 6,
    ELITE_ROOM_CHANCE: 0.25,
    CHEST_ROOM_CHANCE: 0.72,
    DOUBLE_CHEST_CHANCE: 0.14
  },

  PORTAL: {
    BASE_CHANNEL_TIME: 2.4, // portalSpeed = 1.0 기준 채널링 시간(초)
    MIN_CHANNEL_TIME: 0.45,
    MAX_CHANNEL_TIME: 6.0,
    REENTRY_LOCK: 1.0,
    CANCEL_ON_MOVE: false,  // 포탈 범위 내에서 움직이거나 공격해도 유지
    CANCEL_ON_HIT: false,   // 피격되어도 포탈 채널링 끊기지 않음
    CANCEL_ON_LEAVE: true   // 포탈 원 밖으로 이탈하면 즉시 채널링 취소
  },

  DASH: {
    cooldown: 2.0,
    duration: 0.21,
    invulnDuration: 0.44,
    speedMult: 3.6
  },

  POTION_CHARGES: 3,
  POTION_HEAL_RATIO: 0.45,
  POTION_COOLDOWN: 3.0,

  INVENTORY: {
    GRID_COLS: 8,
    GRID_ROWS: 5,
    MAX_SLOTS: 40,
    CHEST_COLS: 6,
    CHEST_ROWS: 5,
    GOLD_STACK_MAX: 500
  },

  EQUIP_SLOTS: [
    "helmet",
    "armor",
    "pants",
    "necklace",
    "ring",
    "boots",
    "weapon",
    "cloak"
  ],

  LOOT_CHANNEL: {
    TIMES: {
      common: 0.8,
      uncommon: 1.5,
      rare: 2.5,
      epic: 4.0,
      legendary: 6.0,
      mythic: 6.0
    },
    INTERACT_RANGE: 96,
    CLOSE_RANGE: 155
  },

  RARITIES: {
    common:    { key: "common",    name: "일반", color: "#b0b8c9", mult: 1.0,  salvageGold: 25,  lootTime: 0.8 },
    uncommon:  { key: "uncommon",  name: "고급", color: "#22c55e", mult: 1.18, salvageGold: 42,  lootTime: 1.5 },
    rare:      { key: "rare",      name: "희귀", color: "#4aa8ff", mult: 1.40, salvageGold: 65,  lootTime: 2.5 },
    epic:      { key: "epic",      name: "영웅", color: "#c25bff", mult: 1.82, salvageGold: 135, lootTime: 4.0 },
    legendary: { key: "legendary", name: "전설", color: "#ffbd38", mult: 2.40, salvageGold: 280, lootTime: 6.0 },
    mythic:    { key: "mythic",    name: "신화", color: "#ff4769", mult: 3.10, salvageGold: 550, lootTime: 6.0 }
  },

  SLOT_NAMES: {
    weapon: "무기",
    helmet: "투구",
    armor: "갑옷",
    pants: "바지",
    boots: "신발",
    necklace: "목걸이",
    ring: "반지",
    cloak: "망토",
    relic: "망토",
    consumable: "소모품",
    gold: "재화"
  },

  SLOT_ICONS: {
    weapon: "⚔️",
    helmet: "🪖",
    armor: "🛡️",
    pants: "👖",
    boots: "🥾",
    necklace: "📿",
    ring: "💍",
    cloak: "🧥",
    consumable: "🧪",
    gold: "💰"
  },

  STORAGE_KEY: "abyss_dungeon_solo_v2_save"
};
