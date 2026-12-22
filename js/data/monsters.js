/**
 * 다크 판타지 던전 몬스터 & 엘리트 & 보스 데이터베이스
 * - 기본 몬스터 5종: 슬라임, 해골 검사, 해골 궁수, 좀비, 박쥐
 * - 느린 이동속도(36~75), 느린 탄막(120~170), 긴 발사 간격(2.8~3.6초)
 * - 엘리트: 비네임드 중간보스 (체력/패턴 강화, 고급 아이템 확정 드랍 없음)
 * - 보스: 리치 / 미노타우로스 유지
 */
window.Abyss.Data.Monsters = {
  TYPES: {
    slime: {
      id: "slime",
      name: "슬라임",
      behavior: "slime_blob",
      spriteKey: "slime_green",
      spriteKeys: ["slime_green", "slime_purple", "slime_lava"],
      hp: 720,
      atk: 95,
      contactDmg: 105,
      speed: 38,
      radius: 21,
      preferredDist: 0,
      fireCd: 3.2,
      bulletColor: "#63ff6b",
      bulletSpeed: 132,
      primaryColor: "#58c963",
      accentColor: "#b8ff7a",
      gold: 22
    },
    skeleton_warrior: {
      id: "skeleton_warrior",
      name: "해골 검사",
      behavior: "melee_cleave",
      hp: 940,
      atk: 118,
      contactDmg: 125,
      speed: 55,
      radius: 22,
      preferredDist: 0,
      fireCd: 3.1,
      bulletColor: "#e6e0c8",
      bulletSpeed: 145,
      primaryColor: "#d9d4c7",
      accentColor: "#8f3434",
      gold: 26
    },
    skeleton_archer: {
      id: "skeleton_archer",
      name: "해골 궁수",
      behavior: "ranged_kiter",
      hp: 760,
      atk: 120,
      contactDmg: 85,
      speed: 48,
      radius: 20,
      preferredDist: 165,
      fireCd: 2.85,
      bulletColor: "#f0d48a",
      bulletSpeed: 168,
      primaryColor: "#cfc9b8",
      accentColor: "#597d4d",
      gold: 28
    },
    zombie: {
      id: "zombie",
      name: "좀비",
      behavior: "tank_shambler",
      hp: 1480,
      atk: 132,
      contactDmg: 148,
      speed: 36,
      radius: 25,
      preferredDist: 0,
      fireCd: 3.55,
      bulletColor: "#78c95b",
      bulletSpeed: 122,
      primaryColor: "#5c7557",
      accentColor: "#7f3548",
      gold: 30
    },
    bat: {
      id: "bat",
      name: "박쥐",
      behavior: "swooper",
      hp: 580,
      atk: 92,
      contactDmg: 96,
      speed: 75,
      radius: 16,
      preferredDist: 0,
      fireCd: 2.95,
      bulletColor: "#c96eff",
      bulletSpeed: 156,
      primaryColor: "#462f59",
      accentColor: "#ff5c7a",
      gold: 20
    }
  },

  BASIC_POOL: [
    "slime",
    "skeleton_warrior",
    "skeleton_archer",
    "zombie",
    "bat"
  ],

  ELITE_CANDIDATES: [
    "slime",
    "skeleton_warrior",
    "skeleton_archer",
    "zombie",
    "bat"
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
