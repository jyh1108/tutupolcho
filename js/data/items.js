window.Abyss.Data.Items = (function () {
  const { Utils, Config } = window.Abyss;

  const BASE_ITEMS = [
    { code: "wp_iron",   slot: "weapon", icon: "🗡️", name: "수련자의 무기",         atk: 26, hp: 0,   def: 0,  crit: 0.02 },
    { code: "wp_solar",  slot: "weapon", icon: "⚔️", name: "태양빛 룬 병기",        atk: 35, hp: 45,  def: 0,  crit: 0.04 },
    { code: "wp_abyss",  slot: "weapon", icon: "🔥", name: "바알자드의 타락 병기",  atk: 46, hp: 85,  def: 4,  crit: 0.06 },
    { code: "wp_astral", slot: "weapon", icon: "✨", name: "아스트랄 성광 병기",    atk: 54, hp: 110, def: 6,  crit: 0.08 },
    { code: "ar_plate",  slot: "armor",  icon: "🛡️", name: "수호자의 경갑",         atk: 0,  hp: 185, def: 12, crit: 0 },
    { code: "ar_crystal",slot: "armor",  icon: "💎", name: "자색 수정 흉갑",        atk: 8,  hp: 255, def: 18, crit: 0.01 },
    { code: "ar_void",   slot: "armor",  icon: "🧥", name: "심연 기사의 흑갑",      atk: 15, hp: 340, def: 24, crit: 0.02 },
    { code: "rg_ruby",   slot: "ring",   icon: "💍", name: "진홍의 마력 반지",      atk: 17, hp: 75,  def: 4,  crit: 0.05 },
    { code: "rg_slime",  slot: "ring",   icon: "🔮", name: "심연 핵 반지",          atk: 25, hp: 125, def: 8,  crit: 0.07 },
    { code: "rl_feather",slot: "relic",  icon: "🪽", name: "질풍의 깃털 성유물",    atk: 18, hp: 110, def: 6,  crit: 0.04 },
    { code: "rl_heart",  slot: "relic",  icon: "❤️‍🔥", name: "심연 군주의 심장",     atk: 32, hp: 220, def: 12, crit: 0.06 }
  ];

  function rollRarity(stageIndex, isBossOrChest) {
    const r = Math.random();
    const bonus = stageIndex * 0.06 + (isBossOrChest ? 0.18 : 0);
    if (r < 0.05 + bonus * 0.22) return "legendary";
    if (r < 0.18 + bonus * 0.40) return "epic";
    if (r < 0.40 + bonus * 0.42) return "rare";
    if (r < 0.72 + bonus * 0.20) return "uncommon";
    return "common";
  }

  function getLootChannelTime(rarityKey) {
    const times = Config.LOOT_CHANNEL && Config.LOOT_CHANNEL.TIMES;
    if (times && typeof times[rarityKey] === "number") return times[rarityKey];
    const r = Config.RARITIES && Config.RARITIES[rarityKey];
    return (r && typeof r.lootTime === "number") ? r.lootTime : 0.8;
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

  function createPotionItem() {
    return {
      uid: Utils.uid(),
      code: "consumable_potion",
      kind: "potion",
      slot: "consumable",
      icon: "🧪",
      name: "회복 포션",
      rarity: "uncommon",
      enhance: 0,
      atk: 0,
      hp: 0,
      def: 0,
      crit: 0,
      healRatio: Config.POTION_HEAL_RATIO || 0.45
    };
  }

  function isPotionItem(item) {
    return !!(item && (item.kind === "potion" || item.slot === "consumable" || item.code === "consumable_potion"));
  }

  function getItemStats(item) {
    if (!item || isPotionItem(item)) return { atk: 0, hp: 0, def: 0, crit: 0 };
    const enhMult = 1 + (item.enhance || 0) * 0.15;
    return {
      atk: Math.round((item.atk || 0) * enhMult),
      hp: Math.round((item.hp || 0) * enhMult),
      def: Math.round((item.def || 0) * enhMult),
      crit: item.crit || 0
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

  return { BASE_ITEMS, generateItem, createPotionItem, isPotionItem, getItemStats, getPowerScore, getEnhanceCost, getLootChannelTime, createStarterGear };
})();
