window.Abyss.Data.Items = (function () {
  const { Utils, Config } = window.Abyss;

  // 부위별 기본 격자 크기 (무기 1x3 또는 2x3, 갑옷 2x3, 투구/바지/신발/망토 2x2, 반지/목걸이/포션 1x1)
  const DEFAULT_SLOT_SIZES = {
    weapon:     { w: 1, h: 3 },
    helmet:     { w: 2, h: 2 },
    armor:      { w: 2, h: 3 },
    pants:      { w: 2, h: 2 },
    boots:      { w: 2, h: 2 },
    necklace:   { w: 1, h: 1 },
    ring:       { w: 1, h: 1 },
    cloak:      { w: 2, h: 2 },
    relic:      { w: 2, h: 2 },
    consumable: { w: 1, h: 1 }
  };

  const BASE_ITEMS = [
    // 무기 (1x3 또는 2x3)
    { code: "wp_iron",     slot: "weapon",   icon: "🗡️", name: "수련자의 장검",       gridW: 1, gridH: 3, atk: 26, hp: 0,   def: 0,  crit: 0.02 },
    { code: "wp_solar",    slot: "weapon",   icon: "⚔️", name: "태양빛 룬 검",        gridW: 1, gridH: 3, atk: 35, hp: 45,  def: 0,  crit: 0.04 },
    { code: "wp_abyss",    slot: "weapon",   icon: "🔥", name: "바알자드의 대검",     gridW: 2, gridH: 3, atk: 48, hp: 90,  def: 4,  crit: 0.06 },
    { code: "wp_astral",   slot: "weapon",   icon: "✨", name: "아스트랄 성광 대궁",  gridW: 2, gridH: 3, atk: 54, hp: 110, def: 6,  crit: 0.08 },
    // 투구 (2x2)
    { code: "hm_iron",     slot: "helmet",   icon: "🪖", name: "강철 투구",           gridW: 2, gridH: 2, atk: 6,  hp: 135, def: 10, crit: 0.01 },
    { code: "hm_crown",    slot: "helmet",   icon: "👑", name: "심연 기사의 투구",    gridW: 2, gridH: 2, atk: 14, hp: 190, def: 15, crit: 0.03 },
    // 갑옷 (2x3)
    { code: "ar_plate",    slot: "armor",    icon: "🛡️", name: "수호자의 경갑",       gridW: 2, gridH: 3, atk: 0,  hp: 190, def: 13, crit: 0 },
    { code: "ar_crystal",  slot: "armor",    icon: "💎", name: "자색 수정 흉갑",      gridW: 2, gridH: 3, atk: 8,  hp: 260, def: 18, crit: 0.01 },
    { code: "ar_void",     slot: "armor",    icon: "🦺", name: "심연 기사의 흑갑",    gridW: 2, gridH: 3, atk: 15, hp: 340, def: 24, crit: 0.02 },
    // 바지 (2x2)
    { code: "pt_leather",  slot: "pants",    icon: "👖", name: "강화 가죽 각반",      gridW: 2, gridH: 2, atk: 4,  hp: 145, def: 10, crit: 0.01 },
    { code: "pt_plate",    slot: "pants",    icon: "🦿", name: "성기사의 다리갑옷",   gridW: 2, gridH: 2, atk: 10, hp: 210, def: 16, crit: 0.02 },
    // 신발 (2x2)
    { code: "bt_leather",  slot: "boots",    icon: "🥾", name: "민첩의 가죽 장화",    gridW: 2, gridH: 2, atk: 8,  hp: 110, def: 8,  crit: 0.02 },
    { code: "bt_knight",   slot: "boots",    icon: "👢", name: "강철 전투 장화",      gridW: 2, gridH: 2, atk: 12, hp: 165, def: 13, crit: 0.03 },
    // 목걸이 (1x1)
    { code: "nk_amethyst", slot: "necklace", icon: "📿", name: "자수정 마력 목걸이",  gridW: 1, gridH: 1, atk: 18, hp: 85,  def: 5,  crit: 0.04 },
    { code: "nk_heart",    slot: "necklace", icon: "❤️‍🔥", name: "심연 군주의 펜던트",  gridW: 1, gridH: 1, atk: 30, hp: 175, def: 10, crit: 0.06 },
    // 반지 (1x1)
    { code: "rg_ruby",     slot: "ring",     icon: "💍", name: "진홍의 마력 반지",    gridW: 1, gridH: 1, atk: 17, hp: 75,  def: 4,  crit: 0.05 },
    { code: "rg_slime",    slot: "ring",     icon: "🔮", name: "심연 핵 반지",        gridW: 1, gridH: 1, atk: 25, hp: 125, def: 8,  crit: 0.07 },
    // 망토 (2x2)
    { code: "cl_feather",  slot: "cloak",    icon: "🪽", name: "질풍의 깃털 망토",    gridW: 2, gridH: 2, atk: 16, hp: 120, def: 8,  crit: 0.04 },
    { code: "cl_shadow",   slot: "cloak",    icon: "🧥", name: "어둠의 수호 망토",    gridW: 2, gridH: 2, atk: 22, hp: 185, def: 14, crit: 0.05 }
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

  function getItemGridSize(item) {
    if (!item) return { w: 1, h: 1 };
    if (item.gridW && item.gridH) {
      return { w: Math.max(1, item.gridW), h: Math.max(1, item.gridH) };
    }
    const byCode = BASE_ITEMS.find((b) => b.code === item.code);
    if (byCode) return { w: byCode.gridW, h: byCode.gridH };
    const slotKey = item.slot === "relic" ? "cloak" : (isPotionItem(item) ? "consumable" : item.slot);
    const def = DEFAULT_SLOT_SIZES[slotKey] || { w: 1, h: 1 };
    return { w: def.w, h: def.h };
  }

  function normalizeItem(item) {
    if (!item) return null;
    if (item.slot === "relic") item.slot = "cloak";
    const sz = getItemGridSize(item);
    item.gridW = sz.w;
    item.gridH = sz.h;
    return item;
  }

  function generateItem(stageIndex, isBossOrChest = false, forcedRarity = null, forcedSlot = null) {
    const pool = forcedSlot ? BASE_ITEMS.filter((b) => b.slot === forcedSlot) : BASE_ITEMS;
    const base = Utils.pick(pool.length > 0 ? pool : BASE_ITEMS);
    const rarityKey = forcedRarity || rollRarity(stageIndex, isBossOrChest);
    const rarity = Config.RARITIES[rarityKey] || Config.RARITIES.common;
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
      gridW: base.gridW,
      gridH: base.gridH,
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
      gridW: 1,
      gridH: 1,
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
    if (!item || isPotionItem(item)) return 0;
    const s = getItemStats(item);
    return Math.round(s.atk * 4 + s.hp * 0.45 + s.def * 5 + s.crit * 600);
  }

  function getEnhanceCost(item) {
    const rMult = Config.RARITIES[item.rarity]?.mult || 1;
    return Math.round(70 * rMult * Math.pow(1.45, item.enhance || 0));
  }

  function createStarterGear() {
    return {
      helmet: null,
      armor: generateItem(0, false, "common", "armor"),
      pants: null,
      necklace: null,
      ring: null,
      boots: null,
      weapon: generateItem(0, false, "rare", "weapon"),
      cloak: null
    };
  }

  return {
    BASE_ITEMS,
    DEFAULT_SLOT_SIZES,
    generateItem,
    createPotionItem,
    isPotionItem,
    getItemGridSize,
    normalizeItem,
    getItemStats,
    getPowerScore,
    getEnhanceCost,
    getLootChannelTime,
    createStarterGear
  };
})();
