/**
 * 스테이지(1-1 ~ 1-5) 및 몬스터/보스 구성 데이터
 * - 신규 스테이지 추가 시 STAGES 배열에 객체를 추가하면 자동 연동됩니다.
 */
window.Abyss.Data.Stages = {
  ENEMY_TYPES: {
    imp: {
      name: "심연 임프",
      hp: 340,
      atk: 42,
      speed: 78,
      radius: 17,
      color: "#ff5c4d",
      accent: "#ffae42",
      pattern: "aimed3",
      fireCd: 2.1,
      gold: 18
    },
    cultist: {
      name: "자색 광신도",
      hp: 420,
      atk: 48,
      speed: 62,
      radius: 18,
      color: "#9a4dff",
      accent: "#f39cff",
      pattern: "spiral",
      fireCd: 2.2,
      gold: 24
    },
    knight: {
      name: "타락 보병",
      hp: 580,
      atk: 58,
      speed: 96,
      radius: 21,
      color: "#a82438",
      accent: "#ff7285",
      pattern: "radial6",
      fireCd: 2.4,
      gold: 30
    },
    turret: {
      name: "심연 수정 포탑",
      hp: 520,
      atk: 54,
      speed: 0,
      radius: 22,
      color: "#6b2fff",
      accent: "#60efff",
      pattern: "ring8",
      fireCd: 1.9,
      gold: 28
    },
    reaper: {
      name: "정예 사신",
      hp: 860,
      atk: 72,
      speed: 105,
      radius: 24,
      color: "#3d1633",
      accent: "#ff3366",
      pattern: "cone_and_ring",
      fireCd: 2.5,
      gold: 48
    }
  },

  STAGES: [
    {
      index: 0,
      id: "1-1",
      name: "1-1 심연의 입구",
      themeColor: "#5e2ca5",
      roomCount: 5,
      enemyScale: 1.0,
      enemyPool: ["imp", "cultist", "knight"],
      boss: {
        name: "심연의 수문장, 카르곤",
        hp: 4200,
        atk: 76,
        radius: 44,
        speed: 58,
        color: "#7a1c38",
        swordColor: "#ff4433",
        patterns: ["meteors", "radial_curtain", "cone_cleave"]
      },
      rewardSummary: "골드 220G · 희귀~영웅 장비 확정 1개 · 1-2 해금",
      clearGold: 220
    },
    {
      index: 1,
      id: "1-2",
      name: "1-2 자색 수정 회랑",
      themeColor: "#7c26c9",
      roomCount: 6,
      enemyScale: 1.32,
      enemyPool: ["cultist", "turret", "knight", "imp"],
      boss: {
        name: "자색 수정의 군주, 벨리알",
        hp: 6400,
        atk: 94,
        radius: 46,
        speed: 64,
        color: "#5c1b9e",
        swordColor: "#d95bff",
        patterns: ["meteors", "laser_sweep", "spiral_hell", "cone_cleave"]
      },
      rewardSummary: "골드 360G · 영웅~전설 장비 확정 1개 · 1-3 해금",
      clearGold: 360
    },
    {
      index: 2,
      id: "1-3",
      name: "1-3 타락 기사의 제단",
      themeColor: "#9c193d",
      roomCount: 6,
      enemyScale: 1.68,
      enemyPool: ["knight", "cultist", "turret", "reaper"],
      boss: {
        name: "심연의 타락기사, 바알자드",
        hp: 9400,
        atk: 118,
        radius: 52,
        speed: 68,
        color: "#330a15",
        swordColor: "#ff263c",
        patterns: ["meteors", "laser_sweep", "cone_cleave", "spiral_hell", "radial_curtain"]
      },
      rewardSummary: "골드 540G · 전설 장비 고확률 · 1-4 해금",
      clearGold: 540
    },
    {
      index: 3,
      id: "1-4",
      name: "1-4 핏빛 균열의 성채",
      themeColor: "#b81d33",
      roomCount: 7,
      enemyScale: 2.1,
      enemyPool: ["knight", "reaper", "turret", "cultist"],
      boss: {
        name: "혈월의 집행관, 말라코르",
        hp: 13200,
        atk: 145,
        radius: 52,
        speed: 75,
        color: "#4d0b18",
        swordColor: "#ff6624",
        patterns: ["laser_sweep", "meteors", "spiral_hell", "cone_cleave", "radial_curtain"]
      },
      rewardSummary: "골드 780G · 전설~신화 장비 드롭 · 1-5 해금",
      clearGold: 780
    },
    {
      index: 4,
      id: "1-5",
      name: "1-5 심연 군주의 옥좌",
      themeColor: "#461580",
      roomCount: 7,
      enemyScale: 2.65,
      enemyPool: ["reaper", "turret", "knight", "cultist"],
      boss: {
        name: "종말의 심연군주, 아바돈",
        hp: 18500,
        atk: 175,
        radius: 56,
        speed: 78,
        color: "#1b0629",
        swordColor: "#ff175c",
        patterns: ["meteors", "laser_sweep", "spiral_hell", "cone_cleave", "radial_curtain"]
      },
      rewardSummary: "골드 1,200G · 전설/신화 장비 2개 확정",
      clearGold: 1200
    }
  ]
};
