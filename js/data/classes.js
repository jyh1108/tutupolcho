/**
 * 플레이어 직업 3종 데이터 (검술사 / 마법사 / 궁수)
 * - portalSpeed: 포탈 채널링 속도 계수 (높을수록 포탈 이동이 빠름)
 */
window.Abyss.Data.Classes = {
  swordsman: {
    id: "swordsman",
    name: "검술사 · 루온",
    shortName: "검술사",
    role: "근접 · 대검 휘두르기",
    desc: "높은 체력과 방어력으로 양손 대검을 넓게 휘둘러 적을 베어내는 근접 전사",
    spriteKey: "hero_swordsman",
    spritePath: "./assets/sprites/hero_swordsman.png",
    glowColor: "rgba(95, 195, 255, 0.36)",
    ringColor: "#63c5ff",
    bulletColor: "#ffd972",
    bulletStyle: "slash",
    baseStats: {
      hp: 1280,
      atk: 118,
      def: 26,
      speed: 102,
      portalSpeed: 1.0,
      critRate: 0.22,
      critMult: 1.85,
      fireInterval: 0.34,
      meleeRange: 118,
      meleeArc: 2.26,
      radius: 17
    },
    starterSkills: {
      slotQ: "cross_slash",
      slotE: "whirlwind_guard",
      slotR: "holy_judgment"
    }
  },
  mage: {
    id: "mage",
    name: "마법사 · 리아",
    shortName: "마법사",
    role: "원거리 · 유도 별탄",
    desc: "적을 추적하는 비전 별탄과 빠른 포탈 감응력을 지닌 마법사",
    spriteKey: "hero_mage",
    spritePath: "./assets/sprites/hero_mage.png",
    glowColor: "rgba(220, 105, 255, 0.38)",
    ringColor: "#ff69e0",
    bulletColor: "#e472ff",
    bulletStyle: "magic",
    baseStats: {
      hp: 960,
      atk: 138,
      def: 15,
      speed: 96,
      portalSpeed: 1.25,
      critRate: 0.24,
      critMult: 1.95,
      fireInterval: 0.32,
      radius: 16
    },
    starterSkills: {
      slotQ: "arcane_barrage",
      slotE: "abyss_pulse",
      slotR: "astral_nova"
    }
  },
  ranger: {
    id: "ranger",
    name: "궁수 · 카일",
    shortName: "궁수",
    role: "고속 · 관통 화살",
    desc: "빠른 이동속도와 민첩한 포탈 조작으로 던전을 누비는 궁수",
    spriteKey: "hero_ranger",
    spritePath: "./assets/sprites/hero_ranger.png",
    glowColor: "rgba(72, 245, 195, 0.36)",
    ringColor: "#48f5c3",
    bulletColor: "#6bffd6",
    bulletStyle: "arrow",
    baseStats: {
      hp: 1040,
      atk: 124,
      def: 18,
      speed: 116,
      portalSpeed: 1.35,
      critRate: 0.32,
      critMult: 2.05,
      fireInterval: 0.21,
      radius: 15
    },
    starterSkills: {
      slotQ: "piercing_volley",
      slotE: "gale_step",
      slotR: "spirit_tempest"
    }
  }
};
