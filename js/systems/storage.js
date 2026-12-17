/**
 * LocalStorage 세이브/로드 시스템 (직업, 장비, 해금 스킬, 스킬 슬롯, 스테이지)
 */
window.Abyss.Systems.Storage = (function () {
  const { Config, Data } = window.Abyss;

  let state = null;

  function createDefaultSave() {
    const cls = Data.Classes.swordsman;
    const unlockedSkills = {};
    Object.values(cls.starterSkills).forEach((id) => {
      unlockedSkills[id] = 1;
    });

    return {
      level: 1,
      exp: 0,
      gold: 150,
      selectedClass: "swordsman",
      selectedStageIndex: 0,
      unlockedStageIndex: 0,
      clearedStages: [],
      soundEnabled: true,
      lastSeenPatch: "",
      equipped: Data.Items.createStarterGear(),
      bag: [],
      unlockedSkills,
      equippedSkills: { ...cls.starterSkills }
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(Config.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = Object.assign(createDefaultSave(), parsed);
        if (!Data.Classes[state.selectedClass]) state.selectedClass = "swordsman";
        if (!state.equipped) state.equipped = Data.Items.createStarterGear();
        if (!Array.isArray(state.bag)) state.bag = [];
        if (!Array.isArray(state.clearedStages)) state.clearedStages = [];
        if (!state.unlockedSkills) state.unlockedSkills = createDefaultSave().unlockedSkills;
        if (!state.equippedSkills) state.equippedSkills = { ...Data.Classes[state.selectedClass].starterSkills };
      } else {
        state = createDefaultSave();
      }
    } catch (e) {
      state = createDefaultSave();
    }
    return state;
  }

  function save() {
    if (!state) return;
    try {
      localStorage.setItem(Config.STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("Save failed:", e);
    }
  }

  function get() {
    if (!state) load();
    return state;
  }

  function selectClass(classId) {
    const cls = Data.Classes[classId];
    if (!cls) return;
    const s = get();
    s.selectedClass = classId;
    // 직업 전환 시 해당 직업 기본 스킬 자동 해금 + 기본 슬롯 세팅
    Object.values(cls.starterSkills).forEach((skId) => {
      if (!s.unlockedSkills[skId]) s.unlockedSkills[skId] = 1;
    });
    s.equippedSkills = { ...cls.starterSkills };
    save();
  }

  function getClassData() {
    const s = get();
    return Data.Classes[s.selectedClass] || Data.Classes.swordsman;
  }

  function getExpNeeded(lv) {
    return Math.round(120 * Math.pow(1.22, lv - 1));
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

  function unlockOrUpgradeSkill(skillId) {
    const s = get();
    const prev = s.unlockedSkills[skillId] || 0;
    const isNew = prev === 0;
    s.unlockedSkills[skillId] = Math.min(10, prev + 1);
    save();
    return { isNew, level: s.unlockedSkills[skillId] };
  }

  function equipSkillToSlot(slotKey, skillId) {
    const s = get();
    if (!s.unlockedSkills[skillId]) return false;
    // 이미 다른 슬롯에 같은 스킬이 있으면 맞바꾸기
    const slots = ["slotQ", "slotE", "slotR"];
    const existingSlot = slots.find((k) => s.equippedSkills[k] === skillId);
    if (existingSlot && existingSlot !== slotKey) {
      s.equippedSkills[existingSlot] = s.equippedSkills[slotKey];
    }
    s.equippedSkills[slotKey] = skillId;
    save();
    return true;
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
    ["weapon", "armor", "ring", "relic"].forEach((slot) => {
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
    });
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

  function getComputedHeroStats() {
    const s = get();
    const cls = getClassData();
    const base = cls.baseStats;
    const lvBonus = s.level - 1;
    let bonusAtk = lvBonus * 10;
    let bonusHp = lvBonus * 85;
    let bonusDef = lvBonus * 2;
    let bonusCrit = 0;

    Object.values(s.equipped).forEach((item) => {
      if (!item) return;
      const st = Data.Items.getItemStats(item);
      bonusAtk += st.atk;
      bonusHp += st.hp;
      bonusDef += st.def;
      bonusCrit += st.crit;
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
      s.selectedStageIndex = stageIndex + 1;
    }
    save();
  }

  return {
    load,
    save,
    get,
    selectClass,
    getClassData,
    getExpNeeded,
    addGold,
    addExp,
    unlockOrUpgradeSkill,
    equipSkillToSlot,
    addItem,
    equipItem,
    enhanceEquipped,
    autoEquipBest,
    salvageLowRarity,
    getComputedHeroStats,
    markStageCleared
  };
})();
