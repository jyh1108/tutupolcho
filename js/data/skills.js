/**
 * 영웅 스킬 정의 (밸런스 수정용 데이터 파일)
 */
window.Abyss.Data.Skills = {
  skillQ: {
    id: "skillQ",
    name: "십자 검기 난무",
    key: "Q",
    cooldown: 5.0,
    damageMult: 2.4,
    desc: "전방과 사방으로 관통하는 황금 검기를 발사합니다."
  },
  skillE: {
    id: "skillE",
    name: "심연 파동",
    key: "E",
    cooldown: 8.0,
    radius: 175,
    damageMult: 2.8,
    clearsBullets: true,
    desc: "주변 적에게 강력한 파동 피해를 주고 근접 탄막을 소거합니다."
  },
  ult: {
    id: "ult",
    name: "성광 심판 (듀오 합동기)",
    key: "R",
    cooldown: 17.0,
    damageMult: 5.2,
    healRatio: 0.16,
    clearsAllBullets: true,
    desc: "루온과 리아가 합동으로 화면 내 모든 탄막을 소거하고 광역 심판을 내립니다."
  },
  dash: {
    id: "dash",
    name: "대시",
    key: "Space",
    cooldown: 2.1,
    duration: 0.22,
    invulnDuration: 0.42,
    speedMult: 3.3,
    desc: "짧은 무적 상태로 빠르게 회피 이동합니다."
  }
};
