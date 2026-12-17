/**
 * 게임 전역 밸런스 및 아레나 설정
 */
window.Abyss.Config = {
  CANVAS_WIDTH: 540,
  CANVAS_HEIGHT: 960,

  // 중앙 원형 던전 아레나 좌표
  ARENA: {
    CX: 270,
    CY: 492,
    RADIUS: 234,
    PORTAL_DIST: 204,
    PORTAL_RADIUS: 28
  },

  // 기본 영웅 스탯 (레벨/장비에 따라 성장)
  HERO_BASE: {
    p1: {
      name: "검술사 · 루온",
      hp: 1240,
      atk: 115,
      def: 22,
      speed: 205,
      critRate: 0.22,
      critMult: 1.85,
      fireInterval: 0.27,
      radius: 17
    },
    p2: {
      name: "마법사 · 리아",
      hp: 980,
      atk: 92,
      def: 15,
      speed: 190,
      critRate: 0.18,
      critMult: 1.75,
      fireInterval: 0.36,
      radius: 16
    }
  },

  POTION_CHARGES: 3,
  POTION_HEAL_RATIO: 0.42,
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

  STORAGE_KEY: "abyss_dungeon_duo_save_v1"
};
