/**
 * 캐릭터 스탯 / 장비 / 인벤토리 / 해금 스킬 연동 인터페이스 (Adapter)
 *
 * [협업 가이드]
 * 추후 공통 데이터 규격이 확정되면 `window.Abyss.Systems.CharacterAdapter.registerProvider(customProvider)`로
 * 공급자만 교체하면 던전/방/포탈/전투 코드를 수정하지 않고 바로 연결할 수 있습니다.
 *
 * Provider 인터페이스 규격:
 * - getCharacterProfile(): { id, name, classId, level, exp, skillPoints }
 * - getCharacterStats(classId?): { maxHp, atk, def, speed, portalSpeed, critRate, critMult, fireInterval, radius }
 * - getEquipment(): { weapon, armor, ring, relic }
 * - getInventory(): Item[]
 * - getUnlockedSkills(): { [skillId]: level } (또는 string[] 자동 변환 지원)
 * - getEquippedSkills(): { slotQ, slotE, slotR }
 * - unlockSkillByPoint(skillId): { ok, reason?, level? }
 * - grantGold(amount): void
 * - grantExp(amount): boolean
 * - grantLoot(item): void
 * - onDungeonBossDefeated(stageIndex): void
 */
window.Abyss.Systems.CharacterAdapter = (function () {
  const { Data, Systems } = window.Abyss;

  let externalProvider = null;

  function normalizeUnlockedSkills(raw) {
    if (!raw) return {};
    if (Array.isArray(raw)) {
      const map = {};
      raw.forEach((id) => { map[id] = 1; });
      return map;
    }
    return { ...raw };
  }

  // 기본 내장 공급자 (현재 로컬 Storage와 연결)
  function createDefaultProvider() {
    return {
      getCharacterProfile() {
        const s = Systems.Storage.get();
        const cls = Systems.Storage.getClassData();
        return {
          id: "player_local",
          name: cls.name,
          classId: s.selectedClass,
          level: s.level,
          exp: s.exp,
          gold: s.gold,
          skillPoints: s.skillPoints || 0
        };
      },

      getCharacterStats(classId) {
        if (classId && Data.Classes[classId]) {
          const base = Data.Classes[classId].baseStats;
          return {
            maxHp: base.hp,
            atk: base.atk,
            def: base.def,
            speed: base.speed,
            portalSpeed: base.portalSpeed || 1.0,
            critRate: base.critRate,
            critMult: base.critMult,
            fireInterval: base.fireInterval,
            radius: base.radius
          };
        }
        return Systems.Storage.getComputedHeroStats();
      },

      getEquipment() {
        return { ...Systems.Storage.get().equipped };
      },

      getInventory() {
        return [...Systems.Storage.get().bag];
      },

      getUnlockedSkills() {
        return normalizeUnlockedSkills(Systems.Storage.get().unlockedSkills);
      },

      getEquippedSkills() {
        return { ...Systems.Storage.get().equippedSkills };
      },

      unlockSkillByPoint(skillId) {
        return Systems.Storage.unlockSkillByPoint(skillId);
      },

      grantGold(amount) {
        Systems.Storage.addGold(amount);
      },

      setGold(amount) {
        if (Systems.Storage.setGold) Systems.Storage.setGold(amount);
      },

      getBagGoldTotal() {
        return Systems.Storage.getBagGoldTotal ? Systems.Storage.getBagGoldTotal() : 0;
      },

      canFitGold(amount) {
        return Systems.Storage.canFitGold ? Systems.Storage.canFitGold(amount) : { ok: true, canFitAll: true, maxFit: 999999 };
      },

      canPlaceGoldAt(x, y) {
        return Systems.Storage.canPlaceGoldAt ? Systems.Storage.canPlaceGoldAt(x, y) : true;
      },

      addGoldToBag(amount, targetX = null, targetY = null) {
        return Systems.Storage.addGoldToBag
          ? Systems.Storage.addGoldToBag(amount, targetX, targetY)
          : { ok: false, added: 0, remaining: amount, reason: "unsupported" };
      },

      clearBagGold() {
        return Systems.Storage.removeAllGoldFromBag ? Systems.Storage.removeAllGoldFromBag() : 0;
      },

      grantExp(amount) {
        return Systems.Storage.addExp(amount);
      },

      getInventoryCapacity() {
        const s = Systems.Storage.get();
        const dims = Systems.Storage.getGridDims ? Systems.Storage.getGridDims() : { cols: 8, rows: 5, totalCells: 40 };
        const usedCells = Systems.Storage.getUsedCells ? Systems.Storage.getUsedCells() : 0;
        const itemCount = Array.isArray(s.bag) ? s.bag.length : 0;
        return {
          used: usedCells,
          max: dims.totalCells,
          usedCells,
          totalCells: dims.totalCells,
          cols: dims.cols,
          rows: dims.rows,
          itemCount,
          full: usedCells >= dims.totalCells
        };
      },

      canFitLoot(item) {
        return Systems.Storage.canFitItem ? Systems.Storage.canFitItem(item) : true;
      },

      grantLoot(item, targetX = null, targetY = null) {
        return Systems.Storage.addItem(item, targetX, targetY);
      },

      removeLoot(uid) {
        return Systems.Storage.removeItem(uid);
      },

      clearInventory() {
        Systems.Storage.clearBag();
      },

      sortInventory() {
        return Systems.Storage.autoSortBag ? Systems.Storage.autoSortBag() : false;
      },

      unequipSlot(slot, x = null, y = null) {
        return Systems.Storage.unequipItem ? Systems.Storage.unequipItem(slot, x, y) : { ok: false };
      },

      removeEquippedSlot(slot) {
        return Systems.Storage.removeEquippedItem ? Systems.Storage.removeEquippedItem(slot) : null;
      },

      canPlaceItemAt(item, x, y, ignoreUid = null) {
        return Systems.Storage.canPlaceItemAt ? Systems.Storage.canPlaceItemAt(item, x, y, ignoreUid) : false;
      },

      canPlaceLoot(uid, x, y) {
        return Systems.Storage.canPlaceBagItem ? Systems.Storage.canPlaceBagItem(uid, x, y) : false;
      },

      moveLoot(uid, x, y) {
        return Systems.Storage.moveBagItem ? Systems.Storage.moveBagItem(uid, x, y) : { ok: false };
      },

      onDungeonBossDefeated(stageIndex) {
        Systems.Storage.markStageCleared(stageIndex);
      }
    };
  }

  function getProvider() {
    return externalProvider || createDefaultProvider();
  }

  function registerProvider(provider) {
    externalProvider = provider;
  }

  function getCharacterProfile() {
    return getProvider().getCharacterProfile();
  }

  function getCharacterStats(classId) {
    const st = getProvider().getCharacterStats(classId);
    // 공통 규격에서 portalSpeed가 누락돼도 안전 기본값 보장
    return Object.assign({ portalSpeed: 1.0 }, st);
  }

  function getEquipment() {
    return getProvider().getEquipment();
  }

  function getInventory() {
    return getProvider().getInventory();
  }

  function getUnlockedSkills() {
    return normalizeUnlockedSkills(getProvider().getUnlockedSkills());
  }

  function getUnlockedSkillList() {
    const map = getUnlockedSkills();
    return Object.keys(map).filter((id) => map[id] > 0);
  }

  function getEquippedSkills() {
    return getProvider().getEquippedSkills();
  }

  function unlockSkillByPoint(skillId) {
    return getProvider().unlockSkillByPoint(skillId);
  }

  function grantGold(amount) {
    getProvider().grantGold(amount);
  }

  function setGold(amount) {
    const prov = getProvider();
    if (prov.setGold) prov.setGold(amount);
  }

  function getBagGoldTotal() {
    const prov = getProvider();
    return prov.getBagGoldTotal ? prov.getBagGoldTotal() : 0;
  }

  function canFitGold(amount) {
    const prov = getProvider();
    return prov.canFitGold ? prov.canFitGold(amount) : { ok: true, canFitAll: true, maxFit: 999999 };
  }

  function canPlaceGoldAt(x, y) {
    const prov = getProvider();
    return prov.canPlaceGoldAt ? prov.canPlaceGoldAt(x, y) : true;
  }

  function addGoldToBag(amount, targetX = null, targetY = null) {
    const prov = getProvider();
    return prov.addGoldToBag
      ? prov.addGoldToBag(amount, targetX, targetY)
      : { ok: false, added: 0, remaining: amount, reason: "unsupported" };
  }

  function clearBagGold() {
    const prov = getProvider();
    return prov.clearBagGold ? prov.clearBagGold() : 0;
  }

  function grantExp(amount) {
    return getProvider().grantExp(amount);
  }

  function getInventoryCapacity() {
    const prov = getProvider();
    if (prov.getInventoryCapacity) return prov.getInventoryCapacity();
    const inv = prov.getInventory ? prov.getInventory() : [];
    const cols = (window.Abyss.Config.INVENTORY && window.Abyss.Config.INVENTORY.GRID_COLS) || 8;
    const rows = (window.Abyss.Config.INVENTORY && window.Abyss.Config.INVENTORY.GRID_ROWS) || 5;
    const totalCells = cols * rows;
    const usedCells = inv.reduce((sum, it) => {
      const sz = Data.Items.getItemGridSize(it);
      return sum + sz.w * sz.h;
    }, 0);
    return { used: usedCells, max: totalCells, usedCells, totalCells, cols, rows, itemCount: inv.length, full: usedCells >= totalCells };
  }

  function canFitLoot(item) {
    const prov = getProvider();
    if (prov.canFitLoot) return prov.canFitLoot(item);
    return !getInventoryCapacity().full;
  }

  function grantLoot(item, targetX = null, targetY = null) {
    const res = getProvider().grantLoot(item, targetX, targetY);
    return res && typeof res === "object" ? res : { ok: true };
  }

  function removeLoot(uid) {
    const prov = getProvider();
    return prov.removeLoot ? prov.removeLoot(uid) : null;
  }

  function clearInventory() {
    const prov = getProvider();
    if (prov.clearInventory) prov.clearInventory();
  }

  function sortInventory() {
    const prov = getProvider();
    return prov.sortInventory ? prov.sortInventory() : false;
  }

  function unequipSlot(slot, x = null, y = null) {
    const prov = getProvider();
    return prov.unequipSlot ? prov.unequipSlot(slot, x, y) : { ok: false };
  }

  function removeEquippedSlot(slot) {
    const prov = getProvider();
    return prov.removeEquippedSlot ? prov.removeEquippedSlot(slot) : null;
  }

  function canPlaceItemAt(item, x, y, ignoreUid = null) {
    const prov = getProvider();
    return prov.canPlaceItemAt ? prov.canPlaceItemAt(item, x, y, ignoreUid) : false;
  }

  function canPlaceLoot(uid, x, y) {
    const prov = getProvider();
    return prov.canPlaceLoot ? prov.canPlaceLoot(uid, x, y) : false;
  }

  function moveLoot(uid, x, y) {
    const prov = getProvider();
    return prov.moveLoot ? prov.moveLoot(uid, x, y) : { ok: false };
  }

  function onDungeonBossDefeated(stageIndex) {
    getProvider().onDungeonBossDefeated(stageIndex);
  }

  return {
    registerProvider,
    getCharacterProfile,
    getCharacterStats,
    getEquipment,
    getInventory,
    getInventoryCapacity,
    canFitLoot,
    sortInventory,
    unequipSlot,
    removeEquippedSlot,
    canPlaceItemAt,
    canPlaceLoot,
    moveLoot,
    getUnlockedSkills,
    getUnlockedSkillList,
    getEquippedSkills,
    unlockSkillByPoint,
    grantGold,
    setGold,
    getBagGoldTotal,
    canFitGold,
    canPlaceGoldAt,
    addGoldToBag,
    clearBagGold,
    grantExp,
    grantLoot,
    removeLoot,
    clearInventory,
    onDungeonBossDefeated
  };
})();
