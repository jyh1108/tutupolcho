window.Abyss.Config = {
  CANVAS_WIDTH: 540,
  CANVAS_HEIGHT: 960,

  ARENA: {
    CX: 270,
    CY: 492,
    RADIUS: 234,
    PORTAL_DIST: 204,
    PORTAL_RADIUS: 28
  },

  DASH: {
    cooldown: 2.0,
    duration: 0.21,
    invulnDuration: 0.44,
    speedMult: 3.35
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
