/**
 * LocalStorage 기반 세이브/로드 시스템
 */
window.Abyss.Systems.Storage = (function () {
  const { Config, Data } = window.Abyss;

  let state = null;

  function createDefaultSave() {
    return {
      level: 1,
      exp: 0,
      gold: 150,
      unlockedStageIndex: 0,
      clearedStages: [],
      autoBattle: false,
      soundEnabled: true,
      equipped: Data.Items.createStarterGear(),
      bag: []
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(Config.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = Object.assign(createDefaultSave(), parsed);
        if (!state.equipped) state.equipped = Data.Items.createStarterGear();
        if (!Array.isArray(state.bag)) state.bag = [];
        if (!Array.isArray(state.clearedStages)) state.clearedStages = [];
      } else {
        state = createDefaultSave();
      }
    } catch (e) {
      console.warn("Save load failed, using defaults:", e);
      state = createDefaultSave();
    }
    return state;
  }

  function save() {
    if (!state) return;
    try {
      localStorage.setItem(Config.STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("Save write failed:", e);
    }
  }

  function get() {
    if (!state) load();
    return state;
  }

  function addGold(amount) {
    const s = get();
    s.gold += Math.max(0, Math.round(amount));
    save();
  }

  function addExp(amount) {
    const s = get();
    s.exp += amount;
    let leveledUp = false;
    while (s.exp >= getExpNeeded(s.level)) {
      s.exp -= getExpNeeded(s.level);
      s.level += 1;
      leveledUp = true;
    }
    save();
    return leveledUp;
  }

  function getExpNeeded(lv) {
    return Math.round(120 * Math.pow(1.22, lv - 1));
  }

  function addItem(item) {
    const s = get();
    s.bag.unshift(item);
    if (s.bag.length > 48) {
      const removed = s.bag.pop();
      s.gold += Config.RARITIES[removed.rarity]?.salvageGold || 20;
    }
    save();
  }

  function equipItem(uid) {
    const s = get();
    const idx = s.bag.findIndex((i) => i.uid === uid);
    if (idx === -1) return false;
    const item = s.bag.splice(idx, 1)[0];
    const prev = s.equipped[item.slot];
    if (prev) s.bag.unshift(prev);
    s.equipped[item.slot] = item;
    save();
    return true;
  }

  function enhanceEquipped(slot) {
    const s = get();
    const item = s.equipped[slot];
    if (!item || (item.enhance || 0) >= 15) return { ok: false, reason: "최대 강화" };
    const cost = Data.Items.getEnhanceCost(item);
    if (s.gold < cost) return { ok: false, reason: "골드 부족" };
    s.gold -= cost;
    item.enhance = (item.enhance || 0) + 1;
    save();
    return { ok: true, item };
  }

  function autoEquipBest() {
    const s = get();
    let changed = false;
    const slots = ["weapon", "armor", "ring", "relic"];
    for (const slot of slots) {
      let bestIdx = -1;
      let bestScore = Data.Items.getPowerScore(s.equipped[slot]);
      s.bag.forEach((item, idx) => {
        if (item.slot === slot) {
          const sc = Data.Items.getPowerScore(item);
          if (sc > bestScore) {
            bestScore = sc;
            bestIdx = idx;
          }
        }
      });
      if (bestIdx !== -1) {
        equipItem(s.bag[bestIdx].uid);
        changed = true;
      }
    }
    return changed;
  }

  function salvageLowRarity() {
    const s = get();
    let gained = 0;
    let count = 0;
    s.bag = s.bag.filter((item) => {
      if (item.rarity === "common" || item.rarity === "rare") {
        gained += Config.RARITIES[item.rarity].salvageGold;
        count++;
        return false;
      }
      return true;
    });
    s.gold += gained;
    save();
    return { count, gained };
  }

  function getComputedHeroStats(heroKey) {
    const s = get();
    const base = Config.HERO_BASE[heroKey];
    const lvBonus = s.level - 1;
    let bonusAtk = lvBonus * 10;
    let bonusHp = lvBonus * 85;
    let bonusDef = lvBonus * 2;
    let bonusCrit = 0;

    // P2는 장비 보너스의 85% 공유
    const share = heroKey === "p1" ? 1.0 : 0.85;
    Object.values(s.equipped).forEach((item) => {
      if (!item) return;
      const st = Data.Items.getItemStats(item);
      bonusAtk += Math.round(st.atk * share);
      bonusHp += Math.round(st.hp * share);
      bonusDef += Math.round(st.def * share);
      bonusCrit += st.crit * share;
    });

    return {
      maxHp: base.hp + bonusHp,
      atk: base.atk + bonusAtk,
      def: base.def + bonusDef,
      speed: base.speed,
      critRate: Math.min(0.75, base.critRate + bonusCrit),
      critMult: base.critMult,
      fireInterval: base.fireInterval,
      radius: base.radius
    };
  }

  function markStageCleared(stageIndex) {
    const s = get();
    if (!s.clearedStages.includes(stageIndex)) {
      s.clearedStages.push(stageIndex);
    }
    if (stageIndex + 1 > s.unlockedStageIndex && stageIndex + 1 < Data.Stages.STAGES.length) {
      s.unlockedStageIndex = stageIndex + 1;
    }
    save();
  }

  return {
    load,
    save,
    get,
    addGold,
    addExp,
    addItem,
    equipItem,
    enhanceEquipped,
    autoEquipBest,
    salvageLowRarity,
    getComputedHeroStats,
    markStageCleared
  };
})();
