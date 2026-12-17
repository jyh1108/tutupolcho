/**
 * 장비 데이터베이스 및 랜덤 드롭 생성기
 */
window.Abyss.Data.Items = (function () {
  const { Utils, Config } = window.Abyss;

  const BASE_ITEMS = [
    // 무기
    { code: "wp_iron",   slot: "weapon", icon: "🗡️", name: "성기사의 장검",       atk: 26, hp: 0,   def: 0,  crit: 0.02 },
    { code: "wp_solar",  slot: "weapon", icon: "⚔️", name: "태양빛 쌍검",         atk: 34, hp: 40,  def: 0,  crit: 0.04 },
    { code: "wp_abyss",  slot: "weapon", icon: "🔥", name: "바알자드의 타락대검", atk: 44, hp: 80,  def: 4,  crit: 0.06 },
    { code: "wp_astral", slot: "weapon", icon: "✨", name: "성광 아스트랄 블레이드", atk: 52, hp: 100, def: 6, crit: 0.08 },
    // 방어구
    { code: "ar_plate",  slot: "armor",  icon: "🛡️", name: "수호자의 경갑",       atk: 0,  hp: 180, def: 12, crit: 0 },
    { code: "ar_crystal",slot: "armor",  icon: "💎", name: "자색 수정 흉갑",      atk: 8,  hp: 250, def: 18, crit: 0.01 },
    { code: "ar_void",   slot: "armor",  icon: "🧥", name: "심연 기사의 흑갑",    atk: 14, hp: 330, def: 24, crit: 0.02 },
    // 반지
    { code: "rg_ruby",   slot: "ring",   icon: "💍", name: "진홍의 마력 반지",    atk: 16, hp: 70,  def: 4,  crit: 0.05 },
    { code: "rg_duo",    slot: "ring",   icon: "🔮", name: "듀오 결속의 인장",    atk: 24, hp: 120, def: 8,  crit: 0.07 },
    // 성유물
    { code: "rl_feather",slot: "relic",  icon: "🪽", name: "질풍의 깃털 성유물",  atk: 18, hp: 110, def: 6,  crit: 0.04 },
    { code: "rl_heart",  slot: "relic",  icon: "❤️‍🔥", name: "심연 군주의 심장",   atk: 30, hp: 210, def: 12, crit: 0.06 }
  ];

  function rollRarity(stageIndex, isBossOrChest) {
    const r = Math.random();
    const bonus = stageIndex * 0.08 + (isBossOrChest ? 0.22 : 0);
    if (r < 0.03 + bonus * 0.16 && stageIndex >= 2) return "mythic";
    if (r < 0.11 + bonus * 0.45) return "legendary";
    if (r < 0.30 + bonus * 0.75) return "epic";
    if (r < 0.65 + bonus * 0.5)  return "rare";
    return "common";
  }

  function generateItem(stageIndex, isBossOrChest = false, forcedRarity = null) {
    const base = Utils.pick(BASE_ITEMS);
    const rarityKey = forcedRarity || rollRarity(stageIndex, isBossOrChest);
    const rarity = Config.RARITIES[rarityKey];
    const stageScale = 1 + stageIndex * 0.24;
    const mult = rarity.mult * stageScale;

    return {
      uid: Utils.uid(),
      code: base.code,
      slot: base.slot,
      icon: base.icon,
      name: base.name,
      rarity: rarityKey,
      enhance: 0,
      atk: Math.round(base.atk * mult),
      hp: Math.round(base.hp * mult),
      def: Math.round(base.def * mult),
      crit: Number((base.crit * (0.85 + rarity.mult * 0.3)).toFixed(3))
    };
  }

  function getItemStats(item) {
    if (!item) return { atk: 0, hp: 0, def: 0, crit: 0 };
    const enhMult = 1 + (item.enhance || 0) * 0.15;
    return {
      atk: Math.round(item.atk * enhMult),
      hp: Math.round(item.hp * enhMult),
      def: Math.round(item.def * enhMult),
      crit: item.crit
    };
  }

  function getPowerScore(item) {
    if (!item) return 0;
    const s = getItemStats(item);
    return Math.round(s.atk * 4 + s.hp * 0.45 + s.def * 5 + s.crit * 600);
  }

  function getEnhanceCost(item) {
    const rMult = Config.RARITIES[item.rarity]?.mult || 1;
    return Math.round(70 * rMult * Math.pow(1.45, item.enhance || 0));
  }

  function createStarterGear() {
    return {
      weapon: generateItem(0, false, "rare"),
      armor: generateItem(0, false, "common"),
      ring: null,
      relic: null
    };
  }

  return {
    BASE_ITEMS,
    generateItem,
    getItemStats,
    getPowerScore,
    getEnhanceCost,
    createStarterGear
  };
})();
