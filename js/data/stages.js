/**
 * 스테이지(1-1 ~ 1-5) 및 몬스터/보스 데이터
 * - 초반 일반 몬스터: 슬라임 3종 (다가오며 접촉 대미지 + 가끔씩 단발 탄막 1발 발사)
 */
window.Abyss.Data.Stages = {
  ENEMY_TYPES: {
    slime_purple: {
      name: "심연 슬라임",
      spriteKey: "slime_purple",
      hp: 290,
      atk: 38,
      contactDmg: 42,
      speed: 62,
      radius: 22,
      drawSize: 58,
      bulletColor: "#c85cff",
      bulletSpeed: 155,
      pattern: "single_shot",
      fireCd: 2.9,
      gold: 18
    },
    slime_green: {
      name: "독성 수정 슬라임",
      spriteKey: "slime_green",
      hp: 380,
      atk: 45,
      contactDmg: 48,
      speed: 55,
      radius: 24,
      drawSize: 64,
      bulletColor: "#63ff6b",
      bulletSpeed: 165,
      pattern: "single_shot",
      fireCd: 2.6,
      gold: 24
    },
    slime_lava: {
      name: "용암 바위 슬라임",
      spriteKey: "slime_lava",
      hp: 490,
      atk: 54,
      contactDmg: 58,
      speed: 68,
      radius: 25,
      drawSize: 66,
      bulletColor: "#ff6a2b",
      bulletSpeed: 180,
      pattern: "single_heavy",
      fireCd: 2.4,
      gold: 32
    }
  },

  STAGES: [
    {
      index: 0,
      id: "1-1",
      name: "1-1 심연의 입구",
      subtitle: "보라·독성 슬라임 출현 · 초반 파밍 구간",
      themeColor: "#5e2ca5",
      roomCount: 5,
      enemyScale: 1.0,
      enemyPool: ["slime_purple", "slime_purple", "slime_green"],
      boss: {
        name: "심연의 수문장, 바알자드 (전초)",
        spriteKey: "boss_baalzad",
        hp: 3400,
        atk: 64,
        contactDmg: 75,
        radius: 52,
        drawSize: 168,
        speed: 48,
        patterns: ["meteors", "radial_curtain", "cone_cleave"]
      },
      rewardSummary: "골드 220G · 장비 1개 · 스킬 선택 기회 · 1-2 해금",
      clearGold: 220
    },
    {
      index: 1,
      id: "1-2",
      name: "1-2 자색 수정 회랑",
      subtitle: "독성·용암 슬라임 등장",
      themeColor: "#7c26c9",
      roomCount: 6,
      enemyScale: 1.32,
      enemyPool: ["slime_purple", "slime_green", "slime_lava"],
      boss: {
        name: "자색 수정의 기사, 바알자드",
        spriteKey: "boss_baalzad",
        hp: 5200,
        atk: 80,
        contactDmg: 90,
        radius: 54,
        drawSize: 176,
        speed: 55,
        patterns: ["meteors", "laser_sweep", "cone_cleave", "radial_curtain"]
      },
      rewardSummary: "골드 360G · 영웅~전설 장비 · 1-3 해금",
      clearGold: 360
    },
    {
      index: 2,
      id: "1-3",
      name: "1-3 타락 기사의 제단",
      subtitle: "용암 슬라임 군락 · 진정한 바알자드",
      themeColor: "#9c193d",
      roomCount: 6,
      enemyScale: 1.68,
      enemyPool: ["slime_green", "slime_lava", "slime_lava"],
      boss: {
        name: "심연의 타락기사, 바알자드",
        spriteKey: "boss_baalzad",
        hp: 7600,
        atk: 98,
        contactDmg: 108,
        radius: 58,
        drawSize: 192,
        speed: 62,
        patterns: ["meteors", "laser_sweep", "cone_cleave", "spiral_hell", "radial_curtain"]
      },
      rewardSummary: "골드 540G · 전설 장비 고확률 · 1-4 해금",
      clearGold: 540
    },
    {
      index: 3,
      id: "1-4",
      name: "1-4 핏빛 균열의 성채",
      subtitle: "강화 슬라임 & 격노한 심연 기사",
      themeColor: "#b81d33",
      roomCount: 7,
      enemyScale: 2.1,
      enemyPool: ["slime_purple", "slime_green", "slime_lava", "slime_lava"],
      boss: {
        name: "혈월의 타락기사, 바알자드",
        spriteKey: "boss_baalzad",
        hp: 10800,
        atk: 122,
        contactDmg: 130,
        radius: 60,
        drawSize: 198,
        speed: 68,
        patterns: ["laser_sweep", "meteors", "spiral_hell", "cone_cleave", "radial_curtain"]
      },
      rewardSummary: "골드 780G · 전설~신화 장비 · 1-5 해금",
      clearGold: 780
    },
    {
      index: 4,
      id: "1-5",
      name: "1-5 심연 군주의 옥좌",
      subtitle: "최종 결전 구역",
      themeColor: "#461580",
      roomCount: 7,
      enemyScale: 2.6,
      enemyPool: ["slime_green", "slime_lava"],
      boss: {
        name: "종말의 타락군주, 바알자드",
        spriteKey: "boss_baalzad",
        hp: 15200,
        atk: 150,
        contactDmg: 155,
        radius: 62,
        drawSize: 206,
        speed: 72,
        patterns: ["meteors", "laser_sweep", "spiral_hell", "cone_cleave", "radial_curtain"]
      },
      rewardSummary: "골드 1,200G · 전설/신화 장비 2개 확정",
      clearGold: 1200
    }
  ]
};
