/**
 * 다크 판타지 던전 몬스터 & 엘리트 & 보스 데이터베이스 (v3.1 밸런스 상향)
 * - 기본 몬스터 6종: 해골 전사, 고블린, 좀비, 해골 궁수, 박쥐, 미라
 * - 엘리트: 비네임드 중간보스 (체력/패턴 대폭 강화, 고급 아이템 확정 드랍 없음)
 * - 보스: 리치 / 미노타우로스
 */
window.Abyss.Data.Monsters = {
  TYPES: {
    skeleton_warrior: {
      id: "skeleton_warrior",
      name: "해골 전사",
      behavior: "melee_cleave",
      hp: 940,
      atk: 120,
      contactDmg: 125,
      speed: 102,
      radius: 22,
      preferredDist: 44,
      fireCd: 1.75,
      bulletColor: "#e6e0c8",
      bulletSpeed: 215,
      primaryColor: "#d9d4c7",
      accentColor: "#8f3434",
      gold: 26
    },
    goblin: {
      id: "goblin",
      name: "고블린",
      behavior: "skirmisher",
      hp: 690,
      atk: 102,
      contactDmg: 98,
      speed: 136,
      radius: 18,
      preferredDist: 82,
      fireCd: 1.55,
      bulletColor: "#9ee861",
      bulletSpeed: 255,
      primaryColor: "#5e9c46",
      accentColor: "#c99749",
      gold: 24
    },
    zombie: {
      id: "zombie",
      name: "좀비",
      behavior: "tank_shambler",
      hp: 1480,
      atk: 138,
      contactDmg: 148,
      speed: 66,
      radius: 25,
      preferredDist: 34,
      fireCd: 2.25,
      bulletColor: "#78c95b",
      bulletSpeed: 165,
      primaryColor: "#5c7557",
      accentColor: "#7f3548",
      gold: 30
    },
    skeleton_archer: {
      id: "skeleton_archer",
      name: "해골 궁수",
      behavior: "ranged_kiter",
      hp: 760,
      atk: 124,
      contactDmg: 82,
      speed: 88,
      radius: 20,
      preferredDist: 210,
      fireCd: 1.55,
      bulletColor: "#f0d48a",
      bulletSpeed: 305,
      primaryColor: "#cfc9b8",
      accentColor: "#597d4d",
      gold: 28
    },
    bat: {
      id: "bat",
      name: "박쥐",
      behavior: "swooper",
      hp: 580,
      atk: 92,
      contactDmg: 96,
      speed: 150,
      radius: 16,
      preferredDist: 48,
      fireCd: 1.75,
      bulletColor: "#c96eff",
      bulletSpeed: 245,
      primaryColor: "#462f59",
      accentColor: "#ff5c7a",
      gold: 20
    },
    mummy: {
      id: "mummy",
      name: "미라",
      behavior: "curse_caster",
      hp: 1260,
      atk: 132,
      contactDmg: 128,
      speed: 74,
      radius: 23,
      preferredDist: 145,
      fireCd: 1.9,
      bulletColor: "#d9b968",
      bulletSpeed: 190,
      primaryColor: "#c9ba93",
      accentColor: "#8a5bd6",
      gold: 32
    }
  },

  BASIC_POOL: [
    "skeleton_warrior",
    "goblin",
    "zombie",
    "skeleton_archer",
    "bat",
    "mummy"
  ],

  ELITE_CANDIDATES: [
    "skeleton_warrior",
    "goblin",
    "zombie",
    "skeleton_archer",
    "mummy"
  ],

  // 엘리트는 네임드가 아니며 좋은 템 확정 드랍 없음 (체력과 패턴만 강하게)
  ELITE_MODIFIER: {
    prefix: "엘리트 ",
    hpMult: 2.85,
    atkMult: 1.45,
    contactMult: 1.4,
    radiusMult: 1.34,
    speedMult: 1.12,
    fireCdMult: 0.72,
    goldMult: 1.65
  },

  // 6x6 맵에 1개만 배치되는 보스방 보스
  BOSSES: {
    lich: {
      id: "lich",
      name: "지하 묘지의 리치",
      archetype: "lich",
      hp: 12800,
      atk: 168,
      contactDmg: 150,
      speed: 58,
      radius: 48,
      primaryColor: "#331954",
      accentColor: "#78ffd6",
      bulletColor: "#9c6bff",
      attackCd: 1.65
    },
    minotaur: {
      id: "minotaur",
      name: "미궁의 미노타우로스",
      archetype: "minotaur",
      hp: 15200,
      atk: 190,
      contactDmg: 195,
      speed: 84,
      radius: 52,
      primaryColor: "#542a1d",
      accentColor: "#ff5c42",
      bulletColor: "#ff7e42",
      attackCd: 1.75
    }
  }
};
