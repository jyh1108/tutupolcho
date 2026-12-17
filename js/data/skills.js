/**
 * 전체 스킬 데이터베이스
 * - 스킬은 파밍 드롭이 아닌 캐릭터 포인트 해금 구조로 관리
 * - classId / unlockCost는 추후 스킬 트리 UI 연동용 메타데이터
 */
window.Abyss.Data.Skills = {
  // === 검술사 ===
  cross_slash: {
    id: "cross_slash", classId: "swordsman", unlockCost: 1,
    name: "십자 검기 난무", icon: "⚔", rarity: "rare",
    cooldown: 4.8, damageMult: 2.35, color: "#ffd966",
    desc: "사방 8방향과 전방으로 관통하는 황금 검기를 발사합니다."
  },
  whirlwind_guard: {
    id: "whirlwind_guard", classId: "swordsman", unlockCost: 1,
    name: "회전 참격", icon: "🌪", rarity: "rare",
    cooldown: 7.0, radius: 155, damageMult: 2.6, clearsBullets: true, color: "#76d6ff",
    desc: "주변을 강하게 베어 피해를 주고 근접한 적 탄막을 지워냅니다."
  },
  holy_judgment: {
    id: "holy_judgment", classId: "swordsman", unlockCost: 2,
    name: "성광 심판", icon: "✴", rarity: "legendary",
    cooldown: 15.0, damageMult: 4.8, healRatio: 0.14, clearsAllBullets: true, color: "#ffe16b",
    desc: "모든 적 탄막을 소거하고 전체 적에게 거대한 성광 심판을 내립니다."
  },

  // === 마법사 ===
  arcane_barrage: {
    id: "arcane_barrage", classId: "mage", unlockCost: 1,
    name: "비전 유도탄", icon: "🔮", rarity: "rare",
    cooldown: 4.5, damageMult: 1.55, count: 7, color: "#df6bff",
    desc: "적을 끝까지 추적하는 7발의 강력한 비전 별탄을 발사합니다."
  },
  abyss_pulse: {
    id: "abyss_pulse", classId: "mage", unlockCost: 1,
    name: "심연 파동", icon: "🌀", rarity: "epic",
    cooldown: 7.5, radius: 185, damageMult: 2.9, clearsBullets: true, color: "#c25bff",
    desc: "넓은 심연 파동으로 탄막을 지우고 적들을 밀어내며 피해를 줍니다."
  },
  astral_nova: {
    id: "astral_nova", classId: "mage", unlockCost: 2,
    name: "아스트랄 노바", icon: "🌠", rarity: "legendary",
    cooldown: 16.0, damageMult: 5.4, clearsAllBullets: true, color: "#ff69e0",
    desc: "별빛 대폭발로 화면 전체 탄막을 소멸시키고 막대한 피해를 입힙니다."
  },

  // === 궁수 ===
  piercing_volley: {
    id: "piercing_volley", classId: "ranger", unlockCost: 1,
    name: "관통 일제사격", icon: "🏹", rarity: "rare",
    cooldown: 4.2, damageMult: 2.1, color: "#5effcc",
    desc: "부채꼴로 7발의 고속 관통 영혼 화살을 쏟아붓습니다."
  },
  gale_step: {
    id: "gale_step", classId: "ranger", unlockCost: 1,
    name: "질풍 화살비", icon: "🍃", rarity: "epic",
    cooldown: 7.2, radius: 170, damageMult: 2.5, clearsBullets: true, color: "#4ef5b5",
    desc: "바람의 장벽으로 탄막을 흩뿌리고 주변 적들에게 화살비를 내립니다."
  },
  spirit_tempest: {
    id: "spirit_tempest", classId: "ranger", unlockCost: 2,
    name: "영혼 폭풍", icon: "⚡", rarity: "legendary",
    cooldown: 14.5, damageMult: 4.9, clearsAllBullets: true, color: "#60fff0",
    desc: "16발의 관통 영혼 화살 폭풍과 함께 화면 전체 탄막을 제거합니다."
  },

  // === 공용 해금 스킬 (추후 스킬 트리에서 포인트로 해금) ===
  abyss_shield: {
    id: "abyss_shield", classId: "common", unlockCost: 1,
    name: "심연의 보호막", icon: "🛡", rarity: "epic",
    cooldown: 9.0, shieldRatio: 0.35, radius: 150, damageMult: 1.8, clearsBullets: true, color: "#4fd8ff",
    desc: "최대 체력의 35% 보호막을 생성하고 주변 탄막을 소거합니다."
  },
  chain_lightning: {
    id: "chain_lightning", classId: "common", unlockCost: 1,
    name: "연쇄 번개", icon: "🌩", rarity: "epic",
    cooldown: 5.5, damageMult: 3.1, maxTargets: 5, color: "#7be8ff",
    desc: "가장 가까운 적부터 최대 5마리에게 벼락이 연쇄적으로 내리칩니다."
  },
  flame_vortex: {
    id: "flame_vortex", classId: "common", unlockCost: 1,
    name: "화염 회오리", icon: "🔥", rarity: "epic",
    cooldown: 6.2, damageMult: 2.4, color: "#ff7236",
    desc: "사방으로 회전하는 12발의 관통 화염구를 방출합니다."
  }
};
