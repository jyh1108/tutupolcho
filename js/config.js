window.Abyss.Config = {
  APP_VERSION: "v12",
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

  RARITIES: {
    common:    { key: "common",    name: "일반", color: "#b0b8c9", mult: 1.0,  salvageGold: 25 },
    rare:      { key: "rare",      name: "희귀", color: "#4aa8ff", mult: 1.35, salvageGold: 60 },
    epic:      { key: "epic",      name: "영웅", color: "#c25bff", mult: 1.78, salvageGold: 130 },
    legendary: { key: "legendary", name: "전설", color: "#ffbd38", mult: 2.35, salvageGold: 280 },
    mythic:    { key: "mythic",    name: "신화", color: "#ff4769", mult: 3.10, salvageGold: 550 }
  },

  SLOT_NAMES: {
    weapon: "무기",
    armor: "방어구",
    ring: "반지",
    relic: "성유물"
  },

  STORAGE_KEY: "abyss_dungeon_solo_v2_save"
};
