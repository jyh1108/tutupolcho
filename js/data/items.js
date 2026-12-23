window.Abyss.Data.Items = (function () {
  const { Utils, Config } = window.Abyss;

  // 부위별 기본 격자 크기 (무기 1x3 또는 2x3, 갑옷 2x3, 투구/바지/신발/망토 2x2, 반지/목걸이/포션/골드 1x1)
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
    consumable: { w: 1, h: 1 },
    gold:       { w: 1, h: 1 }
  };

  // 부위별 빈 슬롯 실루엣 & 기본 PNG 경로
  const SLOT_ICON_SRCS = {
    weapon:     "./assets/items/item_sword.png",
    helmet:     "./assets/items/item_helmet.png",
    armor:      "./assets/items/item_armor.png",
    pants:      "./assets/items/item_pants.png",
    boots:      "./assets/items/item_boots.png",
    necklace:   "./assets/items/item_necklace.png",
    ring:       "./assets/items/item_ring.png",
    cloak:      "./assets/items/item_cloak_cape.png",
    relic:      "./assets/items/item_cloak_cape.png",
    consumable: "./assets/items/item_potion.png",
    gold:       "./assets/items/item_gold.png"
  };

  const BASE_ITEMS = [
    // 무기 (1x3 또는 2x3)
    { code: "wp_iron",     slot: "weapon",   icon: "⚔", iconImg: "./assets/items/item_sword.png",             name: "수련자의 장검",       gridW: 1, gridH: 3, atk: 26, hp: 0,   def: 0,  crit: 0.02 },
    { code: "wp_solar",    slot: "weapon",   icon: "⚔", iconImg: "./assets/items/item_sword_solar.png",       name: "태양빛 룬 검",        gridW: 1, gridH: 3, atk: 35, hp: 45,  def: 0,  crit: 0.04 },
    { code: "wp_abyss",    slot: "weapon",   icon: "⚔", iconImg: "./assets/items/item_greatsword.png",        name: "바알자드의 대검",     gridW: 2, gridH: 3, atk: 48, hp: 90,  def: 4,  crit: 0.06 },
    { code: "wp_astral",   slot: "weapon",   icon: "⚔", iconImg: "./assets/items/item_greatsword_astral.png", name: "아스트랄 성광 대검",  gridW: 2, gridH: 3, atk: 54, hp: 110, def: 6,  crit: 0.08 },
    // 투구 (2x2)
    { code: "hm_iron",     slot: "helmet",   icon: "⛑", iconImg: "./assets/items/item_helmet.png",            name: "강철 투구",           gridW: 2, gridH: 2, atk: 6,  hp: 135, def: 10, crit: 0.01 },
    { code: "hm_crown",    slot: "helmet",   icon: "⛑", iconImg: "./assets/items/item_helmet_abyss.png",      name: "심연 기사의 투구",    gridW: 2, gridH: 2, atk: 14, hp: 190, def: 15, crit: 0.03 },
    // 갑옷 (2x3)
    { code: "ar_plate",    slot: "armor",    icon: "🛡", iconImg: "./assets/items/item_armor.png",             name: "수호자의 경갑",       gridW: 2, gridH: 3, atk: 0,  hp: 190, def: 13, crit: 0 },
    { code: "ar_crystal",  slot: "armor",    icon: "🛡", iconImg: "./assets/items/item_armor_crystal.png",     name: "자색 수정 흉갑",      gridW: 2, gridH: 3, atk: 8,  hp: 260, def: 18, crit: 0.01 },
    { code: "ar_void",     slot: "armor",    icon: "🛡", iconImg: "./assets/items/item_armor_void.png",        name: "심연 기사의 흑갑",    gridW: 2, gridH: 3, atk: 15, hp: 340, def: 24, crit: 0.02 },
    // 바지 (2x2)
    { code: "pt_leather",  slot: "pants",    icon: "👖", iconImg: "./assets/items/item_pants.png",             name: "가죽 판금 각반",      gridW: 2, gridH: 2, atk: 4,  hp: 145, def: 10, crit: 0.01 },
    { code: "pt_plate",    slot: "pants",    icon: "👖", iconImg: "./assets/items/item_pants_plate.png",       name: "성기사의 다리갑옷",   gridW: 2, gridH: 2, atk: 10, hp: 210, def: 16, crit: 0.02 },
    // 신발 (2x2)
    { code: "bt_leather",  slot: "boots",    icon: "🥾", iconImg: "./assets/items/item_boots.png",             name: "민첩의 가죽 장화",    gridW: 2, gridH: 2, atk: 8,  hp: 110, def: 8,  crit: 0.02 },
    { code: "bt_knight",   slot: "boots",    icon: "🥾", iconImg: "./assets/items/item_boots_knight.png",      name: "강철 전투 장화",      gridW: 2, gridH: 2, atk: 12, hp: 165, def: 13, crit: 0.03 },
    // 목걸이 (1x1)
    { code: "nk_amethyst", slot: "necklace", icon: "📿", iconImg: "./assets/items/item_necklace.png",          name: "자수정 마력 목걸이",  gridW: 1, gridH: 1, atk: 18, hp: 85,  def: 5,  crit: 0.04 },
    { code: "nk_heart",    slot: "necklace", icon: "📿", iconImg: "./assets/items/item_necklace_heart.png",    name: "심연 군주의 펜던트",  gridW: 1, gridH: 1, atk: 30, hp: 175, def: 10, crit: 0.06 },
    // 반지 (1x1)
    { code: "rg_ruby",     slot: "ring",     icon: "💍", iconImg: "./assets/items/item_ring.png",              name: "진홍의 마력 반지",    gridW: 1, gridH: 1, atk: 17, hp: 75,  def: 4,  crit: 0.05 },
    { code: "rg_slime",    slot: "ring",     icon: "💍", iconImg: "./assets/items/item_ring_abyss.png",        name: "심연 핵 반지",        gridW: 1, gridH: 1, atk: 25, hp: 125, def: 8,  crit: 0.07 },
    // 망토 (2x2)
    { code: "cl_feather",  slot: "cloak",    icon: "🧥", iconImg: "./assets/items/item_cloak_cape.png",        name: "질풍의 깃털 망토",    gridW: 2, gridH: 2, atk: 16, hp: 120, def: 8,  crit: 0.04 },
    { code: "cl_shadow",   slot: "cloak",    icon: "🧥", iconImg: "./assets/items/item_cloak_cape.png",             name: "어둠의 수호 망토",    gridW: 2, gridH: 2, atk: 22, hp: 185, def: 14, crit: 0.05 }
  ];

  const LEGACY_CODE_ICON = {
    rl_feather: "./assets/items/item_cloak_cape.png",
    rl_heart:   "./assets/items/item_cloak_cape.png"
  };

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

  function getSlotPlaceholderSrc(slotKey) {
    return SLOT_ICON_SRCS[slotKey] || SLOT_ICON_SRCS.weapon;
  }

  function getItemIconSrc(itemOrEntry) {
    if (!itemOrEntry) return SLOT_ICON_SRCS.weapon;
    const resolvedSlot = itemOrEntry.slot || (itemOrEntry.item && itemOrEntry.item.slot);
    if (resolvedSlot === "cloak" || resolvedSlot === "relic") {
      return "./assets/items/item_cloak_cape.png";
    }
    if (itemOrEntry.iconImg) return itemOrEntry.iconImg;
    if (itemOrEntry.kind === "gold") return SLOT_ICON_SRCS.gold;
    if (isPotionItem(itemOrEntry)) return SLOT_ICON_SRCS.consumable;
    if (itemOrEntry.item) return getItemIconSrc(itemOrEntry.item);
    if (itemOrEntry.code) {
      const base = BASE_ITEMS.find((b) => b.code === itemOrEntry.code);
      if (base && base.iconImg) return base.iconImg;
      if (LEGACY_CODE_ICON[itemOrEntry.code]) return LEGACY_CODE_ICON[itemOrEntry.code];
    }
    return SLOT_ICON_SRCS[itemOrEntry.slot] || SLOT_ICON_SRCS.weapon;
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
    if (isGoldItem(item)) {
      item.code = "currency_gold";
      item.kind = "gold";
      item.slot = "gold";
      item.amount = Math.max(1, Math.round(item.amount || 1));
      item.name = `골드 (${item.amount}G)`;
      item.icon = "💰";
      item.iconImg = "./assets/items/item_gold.png";
      item.rarity = "common";
      item.enhance = 0;
      item.gridW = 1;
      item.gridH = 1;
      return item;
    }
    if (item.slot === "relic") item.slot = "cloak";
    item.enhance = 0;
    const sz = getItemGridSize(item);
    item.gridW = sz.w;
    item.gridH = sz.h;
    item.iconImg = getItemIconSrc(item);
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
      iconImg: base.iconImg,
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
      iconImg: "./assets/items/item_potion.png",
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

  function createGoldItem(amount) {
    const val = Math.max(1, Math.round(amount || 1));
    return {
      uid: Utils.uid(),
      code: "currency_gold",
      kind: "gold",
      slot: "gold",
      icon: "💰",
      iconImg: "./assets/items/item_gold.png",
      name: `골드 (${val}G)`,
      amount: val,
      rarity: "common",
      enhance: 0,
      gridW: 1,
      gridH: 1,
      atk: 0,
      hp: 0,
      def: 0,
      crit: 0
    };
  }

  function isGoldItem(item) {
    return !!(item && (item.kind === "gold" || item.slot === "gold" || item.code === "currency_gold"));
  }

  function getItemStats(item) {
    if (!item || isPotionItem(item) || isGoldItem(item)) return { atk: 0, hp: 0, def: 0, crit: 0 };
    return {
      atk: Math.round(item.atk || 0),
      hp: Math.round(item.hp || 0),
      def: Math.round(item.def || 0),
      crit: item.crit || 0
    };
  }

  function getPowerScore(item) {
    if (!item || isPotionItem(item) || isGoldItem(item)) return 0;
    const s = getItemStats(item);
    return Math.round(s.atk * 4 + s.hp * 0.45 + s.def * 5 + s.crit * 600);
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
    SLOT_ICON_SRCS,
    generateItem,
    createPotionItem,
    isPotionItem,
    createGoldItem,
    isGoldItem,
    getItemGridSize,
    getItemIconSrc,
    getSlotPlaceholderSrc,
    normalizeItem,
    getItemStats,
    getPowerScore,
    getLootChannelTime,
    createStarterGear
  };
})();
