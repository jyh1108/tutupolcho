/**
 * 다크 판타지 던전 몬스터 & 엘리트 & 보스 데이터베이스
 * - 기본 몬스터 6종: 해골 전사, 고블린, 좀비, 해골 궁수, 박쥐, 미라
 * - 엘리트: 비네임드 중간보스 (체력/패턴 강화 전용, 고급 아이템 확정 드랍 없음)
 * - 보스: 리치 / 미노타우로스 (1단계: 자리 배치 및 기본 공격)
 */
window.Abyss.Data.Monsters = {
  TYPES: {
    skeleton_warrior: {
      id: "skeleton_warrior",
      name: "해골 전사",
      behavior: "melee_cleave",
      hp: 320,
      atk: 46,
      contactDmg: 48,
      speed: 78,
      radius: 20,
      preferredDist: 38,
      fireCd: 2.3,
      bulletColor: "#e6e0c8",
      bulletSpeed: 175,
      primaryColor: "#d9d4c7",
      accentColor: "#8f3434",
      gold: 22
    },
    goblin: {
      id: "goblin",
      name: "고블린",
      behavior: "skirmisher",
      hp: 240,
      atk: 40,
      contactDmg: 42,
      speed: 102,
      radius: 17,
      preferredDist: 65,
      fireCd: 2.1,
      bulletColor: "#9ee861",
      bulletSpeed: 210,
      primaryColor: "#5e9c46",
      accentColor: "#c99749",
      gold: 20
    },
    zombie: {
      id: "zombie",
      name: "좀비",
      behavior: "tank_shambler",
      hp: 460,
      atk: 54,
      contactDmg: 58,
      speed: 48,
      radius: 23,
      preferredDist: 28,
      fireCd: 3.1,
      bulletColor: "#78c95b",
      bulletSpeed: 135,
      primaryColor: "#5c7557",
      accentColor: "#7f3548",
      gold: 26
    },
    skeleton_archer: {
      id: "skeleton_archer",
      name: "해골 궁수",
      behavior: "ranged_kiter",
      hp: 255,
      atk: 48,
      contactDmg: 34,
      speed: 68,
      radius: 18,
      preferredDist: 155,
      fireCd: 2.0,
      bulletColor: "#f0d48a",
      bulletSpeed: 245,
      primaryColor: "#cfc9b8",
      accentColor: "#597d4d",
      gold: 25
    },
    bat: {
      id: "bat",
      name: "박쥐",
      behavior: "swooper",
      hp: 195,
      atk: 34,
      contactDmg: 38,
      speed: 118,
      radius: 15,
      preferredDist: 42,
      fireCd: 2.4,
      bulletColor: "#c96eff",
      bulletSpeed: 200,
      primaryColor: "#462f59",
      accentColor: "#ff5c7a",
      gold: 16
    },
    mummy: {
      id: "mummy",
      name: "미라",
      behavior: "curse_caster",
      hp: 410,
      atk: 52,
      contactDmg: 52,
      speed: 56,
      radius: 21,
      preferredDist: 105,
      fireCd: 2.6,
      bulletColor: "#d9b968",
      bulletSpeed: 150,
      primaryColor: "#c9ba93",
      accentColor: "#8a5bd6",
      gold: 28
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

  // 엘리트는 네임드가 아니며 좋은 템 확정 드랍 없음 (체력과 패턴만 강화)
  ELITE_MODIFIER: {
    prefix: "엘리트 ",
    hpMult: 2.65,
    atkMult: 1.35,
    contactMult: 1.3,
    radiusMult: 1.32,
    speedMult: 1.08,
    fireCdMult: 0.78,
    goldMult: 1.6
  },

  // 6x6 맵에 1개만 배치되는 보스방 보스 (1단계: 기본 공격 & 자리 배치)
  BOSSES: {
    lich: {
      id: "lich",
      name: "지하 묘지의 리치",
      archetype: "lich",
      hp: 4400,
      atk: 78,
      contactDmg: 70,
      speed: 44,
      radius: 46,
      primaryColor: "#331954",
      accentColor: "#78ffd6",
      bulletColor: "#9c6bff",
      attackCd: 2.0
    },
    minotaur: {
      id: "minotaur",
      name: "미궁의 미노타우로스",
      archetype: "minotaur",
      hp: 5100,
      atk: 88,
      contactDmg: 95,
      speed: 62,
      radius: 50,
      primaryColor: "#542a1d",
      accentColor: "#ff5c42",
      bulletColor: "#ff7e42",
      attackCd: 2.2
    }
  }
};
