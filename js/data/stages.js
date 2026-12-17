/**
 * 6x6 던전 프리셋 (로비 스테이지 선택과 호환 유지)
 */
window.Abyss.Data.Stages = {
  STAGES: [
    {
      index: 0,
      id: "1-1",
      name: "1-1 지하 납골당 (6×6)",
      subtitle: "해골·고블린·좀비·박쥐·미라 · 보스: 리치",
      themeColor: "#4f2c7a",
      gridWidth: 6,
      gridHeight: 6,
      enemyScale: 1.0,
      bossKey: "lich",
      boss: { name: "지하 묘지의 리치" },
      rewardSummary: "6×6 독립 36방 · 보스방(리치) 1개 · 상자 파밍",
      clearGold: 260
    },
    {
      index: 1,
      id: "1-2",
      name: "1-2 고대의 미궁 (6×6)",
      subtitle: "강화 언데드 & 고블린 무리 · 보스: 미노타우로스",
      themeColor: "#752b2b",
      gridWidth: 6,
      gridHeight: 6,
      enemyScale: 1.32,
      bossKey: "minotaur",
      boss: { name: "미궁의 미노타우로스" },
      rewardSummary: "6×6 독립 36방 · 보스방(미노타우로스) 1개",
      clearGold: 400
    },
    {
      index: 2,
      id: "1-3",
      name: "1-3 저주받은 성채 (6×6)",
      subtitle: "엘리트 출현 증가 · 보스: 리치",
      themeColor: "#8c1e42",
      gridWidth: 6,
      gridHeight: 6,
      enemyScale: 1.65,
      bossKey: "lich",
      boss: { name: "지하 묘지의 리치" },
      rewardSummary: "6×6 고위험 던전 · 보스방 1개",
      clearGold: 560
    },
    {
      index: 3,
      id: "1-4",
      name: "1-4 심연의 지하감옥 (6×6)",
      subtitle: "고난도 언데드 군단 · 보스: 미노타우로스",
      themeColor: "#9c2222",
      gridWidth: 6,
      gridHeight: 6,
      enemyScale: 2.05,
      bossKey: "minotaur",
      boss: { name: "미궁의 미노타우로스" },
      rewardSummary: "6×6 고위험 던전 · 전설 장비 드롭",
      clearGold: 800
    },
    {
      index: 4,
      id: "1-5",
      name: "1-5 어둠의 심층부 (6×6)",
      subtitle: "최심부 던전 · 보스: 리치",
      themeColor: "#3c1769",
      gridWidth: 6,
      gridHeight: 6,
      enemyScale: 2.55,
      bossKey: "lich",
      boss: { name: "지하 묘지의 리치" },
      rewardSummary: "6×6 최심부 던전 · 최고 등급 전리품",
      clearGold: 1200
    }
  ]
};
