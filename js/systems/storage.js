/**
 * LocalStorage 기본 저장소 (CharacterAdapter의 기본 공급자)
 * - 8부위 캐릭터 장비(helmet/armor/pants/necklace/ring/boots/weapon/cloak)
 * - 8x5 격자형(Spatial Grid) 가방: 아이템 크기(gridW x gridH)별 빈 공간 배치, 장착/해제 스왑, 자동정리
 */
window.Abyss.Systems.Storage = (function () {
  const { Config, Data } = window.Abyss;

  let state = null;

  function getEquipSlotKeys() {
    return (Config.EQUIP_SLOTS && Config.EQUIP_SLOTS.length > 0)
      ? Config.EQUIP_SLOTS
      : ["helmet", "armor", "pants", "necklace", "ring", "boots", "weapon", "cloak"];
  }

  function getGridDims() {
    const cols = (Config.INVENTORY && Config.INVENTORY.GRID_COLS) || 8;
    const rows = (Config.INVENTORY && Config.INVENTORY.GRID_ROWS) || 5;
    return { cols, rows, totalCells: cols * rows };
  }

  function buildOccupancyGrid(bagList, ignoreUid = null) {
    const { cols, rows } = getGridDims();
    const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
    (bagList || []).forEach((it) => {
      if (!it || it.uid === ignoreUid) return;
      if (typeof it.gridX !== "number" || typeof it.gridY !== "number") return;
      const sz = Data.Items.getItemGridSize(it);
      for (let dy = 0; dy < sz.h; dy++) {
        for (let dx = 0; dx < sz.w; dx++) {
          const gx = it.gridX + dx;
          const gy = it.gridY + dy;
          if (gx >= 0 && gx < cols && gy >= 0 && gy < rows) {
            grid[gy][gx] = it.uid;
          }
        }
      }
    });
    return grid;
  }

  function canPlaceAt(grid, x, y, w, h, cols, rows) {
    if (x < 0 || y < 0 || x + w > cols || y + h > rows) return false;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        if (grid[y + dy][x + dx] !== null) return false;
      }
    }
    return true;
  }

  function findFreeSpotInList(bagList, item, ignoreUid = null, preferred = null) {
    const { cols, rows } = getGridDims();
    const sz = Data.Items.getItemGridSize(item);
    const grid = buildOccupancyGrid(bagList, ignoreUid);

    if (preferred && typeof preferred.x === "number" && typeof preferred.y === "number") {
      if (canPlaceAt(grid, preferred.x, preferred.y, sz.w, sz.h, cols, rows)) {
        return { x: preferred.x, y: preferred.y };
      }
    }

    for (let y = 0; y <= rows - sz.h; y++) {
      for (let x = 0; x <= cols - sz.w; x++) {
        if (canPlaceAt(grid, x, y, sz.w, sz.h, cols, rows)) {
          return { x, y };
        }
      }
    }
    return null;
  }

  function tryRepackList(itemsList) {
    const { cols, rows } = getGridDims();
    const rarityOrder = { mythic: 6, legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
    const sorted = [...itemsList].sort((a, b) => {
      const sa = Data.Items.getItemGridSize(a);
      const sb = Data.Items.getItemGridSize(b);
      const areaDiff = (sb.w * sb.h) - (sa.w * sa.h);
      if (areaDiff !== 0) return areaDiff;
      if (sb.h !== sa.h) return sb.h - sa.h;
      const rDiff = (rarityOrder[b.rarity] || 0) - (rarityOrder[a.rarity] || 0);
      if (rDiff !== 0) return rDiff;
      return Data.Items.getPowerScore(b) - Data.Items.getPowerScore(a);
    });

    const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
    const placements = new Map();

    for (const it of sorted) {
      Data.Items.normalizeItem(it);
      const sz = Data.Items.getItemGridSize(it);
      let placed = false;
      for (let y = 0; y <= rows - sz.h && !placed; y++) {
        for (let x = 0; x <= cols - sz.w && !placed; x++) {
          if (canPlaceAt(grid, x, y, sz.w, sz.h, cols, rows)) {
            for (let dy = 0; dy < sz.h; dy++) {
              for (let dx = 0; dx < sz.w; dx++) {
                grid[y + dy][x + dx] = it.uid;
              }
            }
            placements.set(it.uid, { x, y });
            placed = true;
          }
        }
      }
      if (!placed) return { ok: false, placements: null, sorted };
    }

    return { ok: true, placements, sorted };
  }

  function ensureBagGridLayout(bagList) {
    const { cols, rows } = getGridDims();
    const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
    const validItems = [];
    const needPlace = [];

    (bagList || []).forEach((it) => {
      if (!it) return;
      Data.Items.normalizeItem(it);
      const sz = Data.Items.getItemGridSize(it);
      if (
        typeof it.gridX === "number" && typeof it.gridY === "number" &&
        canPlaceAt(grid, it.gridX, it.gridY, sz.w, sz.h, cols, rows)
      ) {
        for (let dy = 0; dy < sz.h; dy++) {
          for (let dx = 0; dx < sz.w; dx++) {
            grid[it.gridY + dy][it.gridX + dx] = it.uid;
          }
        }
        validItems.push(it);
      } else {
        needPlace.push(it);
      }
    });

    needPlace.forEach((it) => {
      const sz = Data.Items.getItemGridSize(it);
      let placed = false;
      for (let y = 0; y <= rows - sz.h && !placed; y++) {
        for (let x = 0; x <= cols - sz.w && !placed; x++) {
          if (canPlaceAt(grid, x, y, sz.w, sz.h, cols, rows)) {
            for (let dy = 0; dy < sz.h; dy++) {
              for (let dx = 0; dx < sz.w; dx++) {
                grid[y + dy][x + dx] = it.uid;
              }
            }
            it.gridX = x;
            it.gridY = y;
            validItems.push(it);
            placed = true;
          }
        }
      }
    });

    return validItems;
  }

  function normalizeEquippedMap(eq) {
    const out = {};
    getEquipSlotKeys().forEach((k) => { out[k] = null; });
    if (!eq) return out;
    Object.entries(eq).forEach(([k, item]) => {
      if (!item) return;
      Data.Items.normalizeItem(item);
      const targetKey = k === "relic" ? "cloak" : k;
      if (targetKey in out && !out[targetKey]) {
        item.slot = targetKey;
        out[targetKey] = item;
      }
    });
    return out;
  }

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
      skillPoints: 2,
      selectedClass: "swordsman",
      selectedStageIndex: 0,
      unlockedStageIndex: 0,
      clearedStages: [],
      soundEnabled: true,
      lastSeenPatch: "",
      equipped: Data.Items.createStarterGear(),
      bag: [],
      bagClearedV123: true,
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
        state.equipped = normalizeEquippedMap(state.equipped || Data.Items.createStarterGear());
        if (!Array.isArray(state.bag)) state.bag = [];
        if (!state.bagClearedV123) {
          state.bag = [];
          state.bagClearedV123 = true;
        }
        state.bag = ensureBagGridLayout(state.bag);
        if (!Array.isArray(state.clearedStages)) state.clearedStages = [];
        if (typeof state.skillPoints !== "number") state.skillPoints = 2;
        if (!state.unlockedSkills) state.unlockedSkills = createDefaultSave().unlockedSkills;
        if (!state.equippedSkills) state.equippedSkills = { ...Data.Classes[state.selectedClass].starterSkills };
        save();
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

  function setGold(amount) {
    const s = get();
    s.gold = Math.max(0, Math.round(amount || 0));
    save();
  }

  function addExp(amount) {
    const s = get();
    s.exp += amount;
    let leveledUp = false;
    while (s.exp >= getExpNeeded(s.level)) {
      s.exp -= getExpNeeded(s.level);
      s.level += 1;
      s.skillPoints = (s.skillPoints || 0) + 1;
      leveledUp = true;
    }
    save();
    return leveledUp;
  }

  function unlockSkillByPoint(skillId) {
    const s = get();
    const sk = Data.Skills[skillId];
    if (!sk) return { ok: false, reason: "존재하지 않는 스킬" };
    const cost = sk.unlockCost || 1;
    if ((s.skillPoints || 0) < cost) return { ok: false, reason: "스킬 포인트 부족" };
    const prev = s.unlockedSkills[skillId] || 0;
    if (prev >= 10) return { ok: false, reason: "최대 레벨" };
    s.skillPoints -= cost;
    s.unlockedSkills[skillId] = prev + 1;
    save();
    return { ok: true, isNew: prev === 0, level: s.unlockedSkills[skillId] };
  }

  function equipSkillToSlot(slotKey, skillId) {
    const s = get();
    if (!s.unlockedSkills[skillId]) return false;
    const slots = ["slotQ", "slotE", "slotR"];
    const existingSlot = slots.find((k) => s.equippedSkills[k] === skillId);
    if (existingSlot && existingSlot !== slotKey) {
      s.equippedSkills[existingSlot] = s.equippedSkills[slotKey];
    }
    s.equippedSkills[slotKey] = skillId;
    save();
    return true;
  }

  function getUsedCells() {
    const s = get();
    return s.bag.reduce((sum, it) => {
      const sz = Data.Items.getItemGridSize(it);
      return sum + sz.w * sz.h;
    }, 0);
  }

  function getMaxBagSize() {
    return getGridDims().totalCells;
  }

  function isBagFull() {
    return getUsedCells() >= getMaxBagSize();
  }

  function canFitItem(item) {
    if (!item) return false;
    const s = get();
    return !!findFreeSpotInList(s.bag, item);
  }

  function addItem(item, targetX = null, targetY = null) {
    const s = get();
    Data.Items.normalizeItem(item);
    const { cols, rows } = getGridDims();
    const sz = Data.Items.getItemGridSize(item);
    let spot = null;

    if (typeof targetX === "number" && typeof targetY === "number") {
      const grid = buildOccupancyGrid(s.bag, null);
      if (!canPlaceAt(grid, targetX, targetY, sz.w, sz.h, cols, rows)) {
        return { ok: false, reason: "overlap", neededW: sz.w, neededH: sz.h };
      }
      spot = { x: targetX, y: targetY };
    } else {
      spot = findFreeSpotInList(s.bag, item);
      if (!spot) {
        return { ok: false, reason: "full", neededW: sz.w, neededH: sz.h };
      }
    }

    item.gridX = spot.x;
    item.gridY = spot.y;
    s.bag.push(item);
    save();
    return { ok: true, x: spot.x, y: spot.y };
  }

  function getGoldStackMax() {
    return (Config.INVENTORY && Config.INVENTORY.GOLD_STACK_MAX) || 500;
  }

  function getBagGoldTotal() {
    const s = get();
    return (s.bag || []).reduce((sum, it) => (
      Data.Items.isGoldItem(it) ? sum + Math.max(0, Math.round(it.amount || 0)) : sum
    ), 0);
  }

  function removeAllGoldFromBag() {
    const s = get();
    let removedTotal = 0;
    s.bag = (s.bag || []).filter((it) => {
      if (Data.Items.isGoldItem(it)) {
        removedTotal += Math.max(0, Math.round(it.amount || 0));
        return false;
      }
      return true;
    });
    save();
    return removedTotal;
  }

  function canFitGold(amount) {
    const s = get();
    const need = Math.max(1, Math.round(amount || 1));
    const maxStack = getGoldStackMax();
    let capacity = 0;

    // 기존 500G 미만 골드 칸 여유량
    (s.bag || []).forEach((it) => {
      if (Data.Items.isGoldItem(it)) {
        capacity += Math.max(0, maxStack - Math.round(it.amount || 0));
      }
    });

    // 빈 1x1 칸 개수 * 500G
    const { cols, rows } = getGridDims();
    const grid = buildOccupancyGrid(s.bag, null);
    let freeCells = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (grid[y][x] === null) freeCells++;
      }
    }
    capacity += freeCells * maxStack;

    return {
      ok: capacity > 0,
      canFitAll: capacity >= need,
      maxFit: capacity
    };
  }

  function canPlaceGoldAt(targetX, targetY) {
    const s = get();
    const { cols, rows } = getGridDims();
    if (targetX < 0 || targetY < 0 || targetX >= cols || targetY >= rows) return false;
    const grid = buildOccupancyGrid(s.bag, null);
    const occUid = grid[targetY][targetX];
    if (occUid === null) return true;
    const occItem = s.bag.find((it) => it && it.uid === occUid);
    const maxStack = getGoldStackMax();
    return !!(occItem && Data.Items.isGoldItem(occItem) && (occItem.amount || 0) < maxStack);
  }

  function addGoldToBag(amount, targetX = null, targetY = null) {
    const s = get();
    const totalReq = Math.max(0, Math.round(amount || 0));
    if (totalReq <= 0) return { ok: false, added: 0, remaining: 0, reason: "empty" };

    const maxStack = getGoldStackMax();
    const { cols, rows } = getGridDims();
    let remaining = totalReq;
    let added = 0;

    // 1. 드래그로 특정 칸(targetX, targetY)에 직접 놓은 경우
    if (typeof targetX === "number" && typeof targetY === "number") {
      if (targetX < 0 || targetY < 0 || targetX >= cols || targetY >= rows) {
        return { ok: false, added: 0, remaining, reason: "overlap" };
      }
      const grid = buildOccupancyGrid(s.bag, null);
      const occUid = grid[targetY][targetX];
      if (occUid !== null) {
        const occItem = s.bag.find((it) => it && it.uid === occUid);
        if (!occItem || !Data.Items.isGoldItem(occItem) || (occItem.amount || 0) >= maxStack) {
          return { ok: false, added: 0, remaining, reason: "overlap" };
        }
        const addHere = Math.min(remaining, maxStack - (occItem.amount || 0));
        occItem.amount = (occItem.amount || 0) + addHere;
        occItem.name = `골드 (${occItem.amount}G)`;
        remaining -= addHere;
        added += addHere;
      } else {
        const putHere = Math.min(remaining, maxStack);
        const gItem = Data.Items.createGoldItem(putHere);
        gItem.gridX = targetX;
        gItem.gridY = targetY;
        s.bag.push(gItem);
        remaining -= putHere;
        added += putHere;
      }
    }

    // 2. 기존 500G 미만 골드 칸에 먼저 쌓기
    if (remaining > 0) {
      for (const it of s.bag) {
        if (remaining <= 0) break;
        if (!Data.Items.isGoldItem(it)) continue;
        const cur = Math.round(it.amount || 0);
        if (cur >= maxStack) continue;
        const addHere = Math.min(remaining, maxStack - cur);
        it.amount = cur + addHere;
        it.name = `골드 (${it.amount}G)`;
        remaining -= addHere;
        added += addHere;
      }
    }

    // 3. 500G가 꽉 차서 남았으면 새 1x1 빈 칸에 계속 쌓기
    while (remaining > 0) {
      const spot = findFreeSpotInList(s.bag, { slot: "gold", gridW: 1, gridH: 1 });
      if (!spot) break;
      const putHere = Math.min(remaining, maxStack);
      const gItem = Data.Items.createGoldItem(putHere);
      gItem.gridX = spot.x;
      gItem.gridY = spot.y;
      s.bag.push(gItem);
      remaining -= putHere;
      added += putHere;
    }

    if (added > 0) save();
    return {
      ok: added > 0,
      added,
      remaining,
      reason: added > 0 ? (remaining > 0 ? "partial" : "ok") : "full"
    };
  }

  function removeItem(uid) {
    const s = get();
    const idx = s.bag.findIndex((i) => i.uid === uid);
    if (idx === -1) return null;
    const removed = s.bag.splice(idx, 1)[0];
    save();
    return removed;
  }

  function clearBag() {
    const s = get();
    s.bag = [];
    s.bagClearedV123 = true;
    save();
  }

  function autoSortBag() {
    const s = get();
    // 자동정리 시 부분 골드 스택들을 500G 단위로 깔끔하게 합치기
    const nonGold = [];
    let totalGold = 0;
    (s.bag || []).forEach((it) => {
      if (Data.Items.isGoldItem(it)) totalGold += Math.max(0, Math.round(it.amount || 0));
      else nonGold.push(it);
    });
    const maxStack = getGoldStackMax();
    const mergedGold = [];
    while (totalGold > 0) {
      const chunk = Math.min(totalGold, maxStack);
      mergedGold.push(Data.Items.createGoldItem(chunk));
      totalGold -= chunk;
    }
    const res = tryRepackList([...nonGold, ...mergedGold]);
    if (!res.ok) return false;
    res.sorted.forEach((it) => {
      const pos = res.placements.get(it.uid);
      it.gridX = pos.x;
      it.gridY = pos.y;
    });
    s.bag = res.sorted;
    save();
    return true;
  }

  function equipItem(uid) {
    const s = get();
    const idx = s.bag.findIndex((i) => i.uid === uid);
    if (idx === -1) return { ok: false, reason: "아이템 없음" };
    const target = s.bag[idx];
    Data.Items.normalizeItem(target);
    const validSlots = getEquipSlotKeys();
    if (!target || Data.Items.isPotionItem(target) || Data.Items.isGoldItem(target) || !validSlots.includes(target.slot)) {
      return { ok: false, reason: "장착 불가 아이템" };
    }

    const oldSpot = { x: target.gridX, y: target.gridY };
    const prev = s.equipped[target.slot];
    const remaining = s.bag.filter((i) => i.uid !== uid);

    if (prev) {
      Data.Items.normalizeItem(prev);
      const spot = findFreeSpotInList(remaining, prev, null, oldSpot);
      if (spot) {
        prev.gridX = spot.x;
        prev.gridY = spot.y;
        remaining.push(prev);
      } else {
        // 기존 장비가 더 커서 바로 못 들어가면 자동정리로 공간 확보 시도
        const repack = tryRepackList([...remaining, prev]);
        if (!repack.ok) {
          const sz = Data.Items.getItemGridSize(prev);
          return { ok: false, reason: `교체할 가방 공간이 부족합니다 (${sz.w}×${sz.h} 필요)` };
        }
        repack.sorted.forEach((it) => {
          const pos = repack.placements.get(it.uid);
          it.gridX = pos.x;
          it.gridY = pos.y;
        });
        remaining.length = 0;
        repack.sorted.forEach((it) => remaining.push(it));
      }
    }

    delete target.gridX;
    delete target.gridY;
    s.bag = remaining;
    s.equipped[target.slot] = target;
    save();
    return { ok: true, equipped: target, swapped: prev || null };
  }

  function unequipItem(slot, targetX = null, targetY = null) {
    const s = get();
    const item = s.equipped[slot];
    if (!item) return { ok: false, reason: "빈 슬롯" };
    Data.Items.normalizeItem(item);
    const { cols, rows } = getGridDims();
    const sz = Data.Items.getItemGridSize(item);

    let spot = null;
    if (typeof targetX === "number" && typeof targetY === "number") {
      const grid = buildOccupancyGrid(s.bag, null);
      if (canPlaceAt(grid, targetX, targetY, sz.w, sz.h, cols, rows)) {
        spot = { x: targetX, y: targetY };
      } else {
        return { ok: false, reason: "해당 칸이 겹쳐 해제할 수 없습니다." };
      }
    } else {
      spot = findFreeSpotInList(s.bag, item);
      if (!spot) {
        return { ok: false, reason: `가방에 빈 공간이 부족합니다 (${sz.w}×${sz.h} 필요)` };
      }
    }

    item.gridX = spot.x;
    item.gridY = spot.y;
    s.bag.push(item);
    s.equipped[slot] = null;
    save();
    return { ok: true, item, x: spot.x, y: spot.y };
  }

  function removeEquippedItem(slot) {
    const s = get();
    const item = s.equipped[slot];
    if (!item) return null;
    s.equipped[slot] = null;
    save();
    return item;
  }

  function canPlaceItemAt(item, newX, newY, ignoreUid = null) {
    if (!item) return false;
    const s = get();
    const { cols, rows } = getGridDims();
    const sz = Data.Items.getItemGridSize(item);
    const grid = buildOccupancyGrid(s.bag, ignoreUid);
    return canPlaceAt(grid, newX, newY, sz.w, sz.h, cols, rows);
  }

  function canPlaceBagItem(uid, newX, newY) {
    const s = get();
    const item = s.bag.find((i) => i.uid === uid);
    if (!item) return false;
    const { cols, rows } = getGridDims();
    const sz = Data.Items.getItemGridSize(item);
    const grid = buildOccupancyGrid(s.bag, uid);
    if (canPlaceAt(grid, newX, newY, sz.w, sz.h, cols, rows)) return true;
    // 골드끼리 드래그해서 합치기 허용 (목적지 골드 칸이 500G 미만일 때)
    if (Data.Items.isGoldItem(item) && newX >= 0 && newY >= 0 && newX < cols && newY < rows) {
      const occUid = grid[newY][newX];
      const other = occUid ? s.bag.find((i) => i.uid === occUid) : null;
      if (other && Data.Items.isGoldItem(other) && (other.amount || 0) < getGoldStackMax()) {
        return true;
      }
    }
    return false;
  }

  function moveBagItem(uid, newX, newY) {
    const s = get();
    const item = s.bag.find((i) => i.uid === uid);
    if (!item) return { ok: false, reason: "아이템 없음" };
    const { cols, rows } = getGridDims();
    const sz = Data.Items.getItemGridSize(item);
    const grid = buildOccupancyGrid(s.bag, uid);
    if (canPlaceAt(grid, newX, newY, sz.w, sz.h, cols, rows)) {
      item.gridX = newX;
      item.gridY = newY;
      save();
      return { ok: true, x: newX, y: newY };
    }
    // 골드끼리 합치기 처리
    if (Data.Items.isGoldItem(item) && newX >= 0 && newY >= 0 && newX < cols && newY < rows) {
      const occUid = grid[newY][newX];
      const other = occUid ? s.bag.find((i) => i.uid === occUid) : null;
      const maxStack = getGoldStackMax();
      if (other && Data.Items.isGoldItem(other) && (other.amount || 0) < maxStack) {
        const transfer = Math.min(item.amount || 0, maxStack - (other.amount || 0));
        other.amount = (other.amount || 0) + transfer;
        other.name = `골드 (${other.amount}G)`;
        item.amount = (item.amount || 0) - transfer;
        if (item.amount <= 0) {
          s.bag = s.bag.filter((i) => i.uid !== uid);
        } else {
          item.name = `골드 (${item.amount}G)`;
        }
        save();
        return { ok: true, merged: true, x: newX, y: newY };
      }
    }
    return { ok: false, reason: "겹침" };
  }

  function autoEquipBest() {
    const s = get();
    let changed = false;
    getEquipSlotKeys().forEach((slot) => {
      let bestUid = null;
      let bestScore = Data.Items.getPowerScore(s.equipped[slot]);
      s.bag.forEach((item) => {
        if (item.slot === slot && !Data.Items.isPotionItem(item) && !Data.Items.isGoldItem(item)) {
          const sc = Data.Items.getPowerScore(item);
          if (sc > bestScore) {
            bestScore = sc;
            bestUid = item.uid;
          }
        }
      });
      if (bestUid) {
        const res = equipItem(bestUid);
        if (res && res.ok) changed = true;
      }
    });
    return changed;
  }

  function salvageLowRarity() {
    const s = get();
    let gained = 0;
    let count = 0;
    s.bag = s.bag.filter((item) => {
      if (Data.Items.isPotionItem(item) || Data.Items.isGoldItem(item)) return true;
      if (item.rarity === "common" || item.rarity === "uncommon" || item.rarity === "rare") {
        gained += Config.RARITIES[item.rarity]?.salvageGold || 25;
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
    let bonusPortalSpeed = 0;

    Object.values(s.equipped).forEach((item) => {
      if (!item) return;
      const st = Data.Items.getItemStats(item);
      bonusAtk += st.atk;
      bonusHp += st.hp;
      bonusDef += st.def;
      bonusCrit += st.crit;
      if (st.portalSpeed) bonusPortalSpeed += st.portalSpeed;
    });

    return {
      maxHp: base.hp + bonusHp,
      atk: base.atk + bonusAtk,
      def: base.def + bonusDef,
      speed: base.speed,
      portalSpeed: Number(((base.portalSpeed || 1.0) + bonusPortalSpeed).toFixed(2)),
      critRate: Math.min(0.75, base.critRate + bonusCrit),
      critMult: base.critMult,
      fireInterval: base.fireInterval,
      radius: base.radius
    };
  }

  function getCombatPower() {
    const st = getComputedHeroStats();
    return Math.round(st.atk * 14 + st.maxHp * 0.75 + st.def * 12 + st.critRate * 1800);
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
    getEquipSlotKeys,
    getGridDims,
    getUsedCells,
    getMaxBagSize,
    isBagFull,
    canFitItem,
    autoSortBag,
    getExpNeeded,
    addGold,
    setGold,
    getGoldStackMax,
    getBagGoldTotal,
    removeAllGoldFromBag,
    canFitGold,
    canPlaceGoldAt,
    addGoldToBag,
    addExp,
    unlockSkillByPoint,
    equipSkillToSlot,
    addItem,
    removeItem,
    clearBag,
    equipItem,
    unequipItem,
    removeEquippedItem,
    canPlaceItemAt,
    canPlaceBagItem,
    moveBagItem,
    autoEquipBest,
    salvageLowRarity,
    getComputedHeroStats,
    getCombatPower,
    markStageCleared
  };
})();
