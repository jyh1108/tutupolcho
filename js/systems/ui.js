/**
 * 인게임 솔로 HUD, 장비 강화, 스킬 도감, 탈출/결과 모달 UI 매니저
 * (로비 화면은 js/lobby/lobby-app.js 로 위임하고 기존 인게임 HUD/모달을 유지)
 */
window.Abyss.Systems.UI = (function () {
  const { Utils, Config, Data, Systems } = window.Abyss;

  let bannerTimer = null;
  const el = {};
  let cb = {};

  function on(id, event, handler) {
    const node = document.getElementById(id);
    if (node) node.addEventListener(event, handler);
  }

  function init(callbacks) {
    cb = callbacks || {};
    const ids = [
      "lobby-screen", "game-hud",
      "hud-portrait-ring", "hud-hero-portrait", "hud-lv", "hud-hero-name",
      "hud-hp-bar", "hud-shield-bar", "hud-hp-text", "hud-class-tag", "hud-gold",
      "hud-timer", "hud-stage-label", "room-counter", "minimap-canvas",
      "boss-hud", "boss-name", "boss-hp-bar", "boss-hp-text",
      "sound-icon", "bag-notif", "skill-notif",
      "room-banner", "room-banner-title", "room-banner-sub", "potion-count",
      "icon-slotQ", "lvl-slotQ", "icon-slotE", "lvl-slotE", "icon-slotR", "tag-slotR",
      "inv-char-name", "inv-char-lv", "inv-combat-power", "inv-char-img",
      "inv-stats-bar", "inv-gold", "equip-col-left", "equip-col-right", "equip-row-bottom",
      "inv-feedback-bar", "inv-bag-grid", "inv-bag-footer", "bag-count",
      "equipped-skill-grid", "skill-codex-list",
      "skill-pick-badge", "skill-pick-title", "skill-pick-desc", "skill-pick-cards", "skill-equip-prompt",
      "stage-list", "reward-preview-body", "victory-stage-name", "victory-stats", "victory-loot",
      "patch-notes-list", "escape-stats", "chest-loot-panel", "chest-loot-title", "chest-bag-badge",
      "chest-loot-list", "chest-bag-grid", "chest-bag-action-bar", "btn-close-chest-loot", "btn-open-chest", "open-chest-label"
    ];
    ids.forEach((id) => (el[id] = document.getElementById(id)));

    const toggleSound = () => {
      const s = Systems.Storage.get();
      s.soundEnabled = !s.soundEnabled;
      Systems.Audio.setEnabled(s.soundEnabled);
      if (window.Abyss.Lobby && window.Abyss.Lobby.Sfx) {
        window.Abyss.Lobby.Sfx.enabled = s.soundEnabled;
      }
      Systems.Storage.save();
      syncSoundButtons();
    };
    on("btn-sound", "click", toggleSound);

    // 인게임 HUD 버튼
    on("btn-pause", "click", () => cb.onTogglePause());
    on("btn-menu", "click", () => cb.onOpenInventory());
    on("btn-inventory", "click", () => cb.onOpenInventory());
    on("btn-skills", "click", () => cb.onOpenSkills());
    on("btn-escape", "click", () => cb.onOpenEscape && cb.onOpenEscape());
    on("btn-boss-reward-preview", "click", () => openRewardPreviewModal());
    on("btn-close-chest-loot", "pointerdown", (e) => e.stopPropagation());
    on("btn-close-chest-loot", "click", (e) => {
      e.stopPropagation();
      if (Systems.Combat.closeChestLoot) Systems.Combat.closeChestLoot();
      updateChestLootPanel();
    });
    on("btn-open-chest", "pointerdown", (e) => e.stopPropagation());
    on("btn-open-chest", "click", (e) => {
      e.stopPropagation();
      if (Systems.Combat.openChestLoot) {
        Systems.Combat.openChestLoot();
        updateChestLootPanel();
      }
    });

    // 일시정지 모달
    on("btn-resume", "click", () => cb.onResume());
    on("btn-pause-inv", "click", () => cb.onOpenInventory());
    on("btn-pause-skills", "click", () => cb.onOpenSkills());
    on("btn-restart-stage", "click", () => cb.onRestartStage());
    on("btn-return-lobby", "click", () => cb.onReturnLobby("pause"));

    // 탈출 확인 모달
    on("btn-confirm-escape", "click", () => cb.onReturnLobby("escape"));
    on("btn-cancel-escape", "click", () => cb.onResume());

    // 인벤토리 & 상자 격자 자동정리 액션
    on("btn-sort-bag", "click", () => {
      if (Systems.CharacterAdapter.sortInventory && Systems.CharacterAdapter.sortInventory()) {
        Systems.Audio.playLoot();
        setInvFeedback("가방을 빈 공간에 맞춰 자동정리했습니다.", "success");
        renderInventoryModal();
      }
    });
    on("btn-chest-sort", "pointerdown", (e) => e.stopPropagation());
    on("btn-chest-sort", "click", (e) => {
      e.stopPropagation();
      if (Systems.CharacterAdapter.sortInventory && Systems.CharacterAdapter.sortInventory()) {
        Systems.Audio.playLoot();
        selectedChestBagUid = null;
        lastChestRenderKey = "";
        updateChestLootPanel();
      }
    });

    // 인벤토리 액션
    on("btn-auto-equip", "click", () => {
      if (Systems.Storage.autoEquipBest()) {
        Systems.Audio.playLoot();
        Systems.Combat.syncHeroStatsFromStorage();
        renderInventoryModal();
        renderLobby();
      }
    });
    on("btn-salvage-low", "click", () => {
      const res = Systems.Storage.salvageLowRarity();
      if (res.count > 0) {
        Systems.Audio.playLoot();
        renderInventoryModal();
        renderLobby();
      }
    });

    // 결과 모달
    on("btn-next-stage", "click", () => cb.onNextStage());
    on("btn-victory-inv", "click", () => cb.onOpenInventory());
    on("btn-victory-lobby", "click", () => cb.onReturnLobby("victory"));
    on("btn-retry-stage", "click", () => cb.onRestartStage());
    on("btn-defeat-inv", "click", () => cb.onOpenInventory());
    on("btn-defeat-lobby", "click", () => cb.onReturnLobby("defeat"));

    // 닫기 버튼
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.getAttribute("data-close-modal"));
        if (target) target.classList.add("hidden");
        if (cb.onModalClosed) cb.onModalClosed();
      });
    });

    syncSoundButtons();
  }

  function showLobbyScreen(show) {
    if (el["lobby-screen"]) el["lobby-screen"].classList.add("hidden");
    if (el["game-hud"]) el["game-hud"].classList.toggle("hidden", show);
    if (show && el["chest-loot-panel"]) el["chest-loot-panel"].classList.add("hidden");
    if (show && el["btn-open-chest"]) el["btn-open-chest"].classList.add("hidden");
  }

  function renderLobby() {
    if (window.Abyss.Lobby && window.Abyss.Lobby.App && window.Abyss.Lobby.App.syncFromPolcho) {
      window.Abyss.Lobby.App.syncFromPolcho();
    }
  }

  function syncSoundButtons() {
    const onState = Systems.Storage.get().soundEnabled;
    Systems.Audio.setEnabled(onState);
    if (el["sound-icon"]) el["sound-icon"].textContent = onState ? "🔊" : "🔇";
  }

  function showBagNotif(flag) {
    if (el["bag-notif"]) el["bag-notif"].classList.toggle("hidden", !flag);
  }
  function showSkillNotif(flag) {
    if (el["skill-notif"]) el["skill-notif"].classList.toggle("hidden", !flag);
  }

  function showRoomBanner(title, sub) {
    if (!el["room-banner"]) return;
    el["room-banner-title"].textContent = title;
    el["room-banner-sub"].textContent = sub;
    el["room-banner"].classList.remove("hidden");
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => el["room-banner"].classList.add("hidden"), 2400);
  }

  function syncSkillButtonVisuals() {
    const s = Systems.Storage.get();
    const skQ = Data.Skills[s.equippedSkills.slotQ];
    const skE = Data.Skills[s.equippedSkills.slotE];
    const skR = Data.Skills[s.equippedSkills.slotR];

    if (skQ) {
      el["icon-slotQ"].textContent = skQ.icon;
      el["lvl-slotQ"].textContent = `Lv.${s.unlockedSkills[skQ.id] || 1}`;
    }
    if (skE) {
      el["icon-slotE"].textContent = skE.icon;
      el["lvl-slotE"].textContent = `Lv.${s.unlockedSkills[skE.id] || 1}`;
    }
    if (skR) {
      el["icon-slotR"].textContent = skR.icon;
      el["tag-slotR"].textContent = skR.name.slice(0, 5);
    }
  }

  function updateHUD() {
    const world = Systems.Combat.getWorld();
    const p = Systems.PlayerManager.getLocalPlayer();
    const room = Systems.Combat.getActiveRoom();
    const profile = Systems.CharacterAdapter.getCharacterProfile();
    if (!world || !p || !room) return;

    const cls = p.classData;
    const lobbyProf = window.Abyss.Lobby && window.Abyss.Lobby.App
      ? window.Abyss.Lobby.App.getProfile()
      : null;

    const lobbyKey = p.lobbyClassId || (lobbyProf && lobbyProf.classId) || "fighter";
    const lobbyPortraitUri = window.Abyss.Lobby && window.Abyss.Lobby.Assets && window.Abyss.Lobby.Assets.classes
      ? window.Abyss.Lobby.Assets.classes[lobbyKey]
      : null;
    const portraitSrc = lobbyPortraitUri || cls.spritePath;
    if (el["hud-hero-portrait"].getAttribute("src") !== portraitSrc) {
      el["hud-hero-portrait"].src = portraitSrc;
    }
    const lobbyClassNames = { fighter: "전사", ranger: "궁수", wizard: "마법사", rogue: "도적" };
    const displayClsName = lobbyClassNames[lobbyKey] || cls.shortName;
    el["hud-portrait-ring"].style.borderColor = cls.ringColor;
    el["hud-lv"].textContent = `Lv.${profile.level}`;
    el["hud-hero-name"].textContent = (lobbyProf && lobbyProf.nickname)
      ? `${lobbyProf.nickname} · ${displayClsName}`
      : cls.name;
    el["hud-class-tag"].textContent = `${displayClsName} · 포탈${p.portalSpeed.toFixed(1)}x`;

    el["hud-hp-bar"].style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
    el["hud-shield-bar"].style.width = `${Math.min(100, (p.shield / p.maxHp) * 100)}%`;
    el["hud-hp-text"].textContent = `${Utils.formatNumber(p.hp)} / ${Utils.formatNumber(p.maxHp)}`;

    el["hud-gold"].textContent = `💰 ${Utils.formatNumber(profile.gold || 0)}`;
    el["hud-timer"].textContent = Utils.formatTime(world.elapsed);
    el["hud-stage-label"].textContent = `${world.stage.id} · 방 (${room.x + 1},${room.y + 1})`;

    const prog = Systems.Dungeon.getProgressCounts();
    el["room-counter"].textContent = `${prog.cleared}/${prog.total}`;
    const invForPot = Systems.CharacterAdapter.getInventory ? Systems.CharacterAdapter.getInventory() : [];
    const bagPotCnt = invForPot.filter((it) => Data.Items.isPotionItem(it)).length;
    el["potion-count"].textContent = bagPotCnt > 0 ? `x${p.potions}+${bagPotCnt}` : `x${p.potions}`;

    if (room.boss) {
      el["boss-hud"].classList.remove("hidden");
      el["boss-name"].textContent = room.boss.name;
      const pct = Math.max(0, (room.boss.hp / room.boss.maxHp) * 100);
      el["boss-hp-bar"].style.width = `${pct}%`;
      el["boss-hp-text"].textContent = `${Math.ceil(pct)}%`;
    } else {
      el["boss-hud"].classList.add("hidden");
    }

    syncSkillButtonVisuals();

    const skQ = Data.Skills[p.equippedSkills.slotQ];
    const skE = Data.Skills[p.equippedSkills.slotE];
    const skR = Data.Skills[p.equippedSkills.slotR];
    updateSkillCooldownUI("slotQ", p.cooldowns.slotQ, skQ ? skQ.cooldown : 5);
    updateSkillCooldownUI("slotE", p.cooldowns.slotE, skE ? skE.cooldown : 7);
    updateSkillCooldownUI("slotR", p.cooldowns.slotR, skR ? skR.cooldown : 15);
    updateSkillCooldownUI("dash", p.cooldowns.dash, Config.DASH.cooldown);
    updateSkillCooldownUI("potion", p.cooldowns.potion, Config.POTION_COOLDOWN, false);

    drawMinimap();
    updateChestLootPanel();
  }

  function updateSkillCooldownUI(key, rem, max, showText = true) {
    const ov = document.getElementById(`cd-${key}`);
    const tx = document.getElementById(`cd-text-${key}`);
    if (ov) ov.style.transform = `scaleY(${max > 0 ? Math.min(1, rem / max) : 0})`;
    if (tx && showText) tx.textContent = rem > 0.05 ? (rem >= 1 ? Math.ceil(rem) : rem.toFixed(1)) : "";
  }

  function drawMinimap() {
    const dungeon = Systems.Dungeon.getDungeon();
    const canvas = el["minimap-canvas"];
    if (!dungeon || !canvas) return;
    const g = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    g.clearRect(0, 0, W, H);

    // Subtle dark parchment/stone minimap backdrop
    g.fillStyle = "rgba(10, 9, 13, 0.72)";
    g.fillRect(0, 0, W, H);

    const cols = dungeon.width || 6;
    const rows = dungeon.height || 6;
    const pad = 5;
    const cell = Math.floor(Math.min((W - pad * 2) / cols, (H - pad * 2) / rows));
    const offX = Math.floor((W - cols * cell) / 2);
    const offY = Math.floor((H - rows * cell) / 2);
    const gap = 4;

    const localPlayer = Systems.PlayerManager.getLocalPlayer();
    const dummies = Systems.PlayerManager.getDummyPlayers();
    const dummyRoomIds = new Set(dummies.map((d) => d.roomId));

    // Pass 1: Draw door connector corridors between rooms (like 1000015087.png minimap)
    g.strokeStyle = "#8f7141";
    g.lineWidth = 2;
    dungeon.rooms.forEach((r) => {
      const cx = offX + r.x * cell + cell / 2;
      const cy = offY + r.y * cell + cell / 2;
      if (r.doors && r.doors.E) {
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + cell, cy); g.stroke();
      }
      if (r.doors && r.doors.S) {
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + cell); g.stroke();
      }
    });

    // Pass 2: Draw room chambers
    dungeon.rooms.forEach((r) => {
      const rx = offX + r.x * cell + gap / 2;
      const ry = offY + r.y * cell + gap / 2;
      const sz = cell - gap;

      let fill = "#232026";
      let border = "#5c4d3c";
      if (r.type === "boss") {
        fill = r.cleared ? "#4f1c2e" : "#7e22ce";
        border = "#e879f9";
      } else if (r.cleared) {
        fill = "#2a4a3a";
        border = "#6db38b";
      } else if (r.visited) {
        fill = r.hasElite ? "#5c341d" : "#3d332d";
        border = "#c49a52";
      } else if (r.type === "spawn") {
        fill = "#1f3c54";
        border = "#38bdf8";
      }

      g.fillStyle = fill;
      g.fillRect(rx, ry, sz, sz);
      g.strokeStyle = border;
      g.lineWidth = 1;
      g.strokeRect(rx + 0.5, ry + 0.5, sz - 1, sz - 1);

      if (r.type === "boss" && !r.cleared) {
        g.fillStyle = "#f5d0fe";
        g.beginPath();
        g.arc(rx + sz / 2, ry + sz / 2, Math.max(2, sz * 0.22), 0, Math.PI * 2);
        g.fill();
      }

      if (dummyRoomIds.has(r.id)) {
        g.fillStyle = "#f59e0b";
        g.beginPath();
        g.arc(rx + sz / 2, ry + sz / 2, Math.max(2.2, sz * 0.24), 0, Math.PI * 2);
        g.fill();
      }

      if (localPlayer && r.id === localPlayer.roomId) {
        g.strokeStyle = "#fde68a";
        g.lineWidth = 2;
        g.strokeRect(rx - 0.5, ry - 0.5, sz + 1, sz + 1);
      }
    });
  }

  let lastChestRenderKey = "";
  let selectedChestBagUid = null;
  let invFeedbackMsg = "장착 슬롯 클릭: 가방으로 해제 · 가방 아이템 클릭: 장착/사용";
  let invFeedbackType = "info";

  function setInvFeedback(msg, type = "info") {
    invFeedbackMsg = msg;
    invFeedbackType = type;
    if (el["inv-feedback-bar"]) {
      el["inv-feedback-bar"].textContent = msg;
      el["inv-feedback-bar"].className = `inv-feedback-bar type-${type}`;
    }
  }

  function getEquipCompareTag(item) {
    if (!item || !item.slot || Data.Items.isPotionItem(item)) return "";
    const eq = Systems.CharacterAdapter.getEquipment ? Systems.CharacterAdapter.getEquipment() : null;
    const cur = eq ? eq[item.slot] : null;
    const newScore = Data.Items.getPowerScore(item);
    const curScore = Data.Items.getPowerScore(cur);
    const diff = newScore - curScore;
    if (!cur) return `<span class="cmp-tag up">빈 슬롯 ▲</span>`;
    if (diff > 0) return `<span class="cmp-tag up">+${diff} ▲</span>`;
    if (diff < 0) return `<span class="cmp-tag down">${diff} ▼</span>`;
    return `<span class="cmp-tag eq">동일</span>`;
  }

  // 공용 8x5 격자 가방 렌더러 (장비창 모달 & 상자 전리품 우측 가방 공용)
  function renderSpatialBagGrid(container, bagItems, opts = {}) {
    if (!container) return;
    const dims = Systems.Storage.getGridDims ? Systems.Storage.getGridDims() : { cols: 8, rows: 5 };
    const cell = opts.cellSize || 38;
    const gap = opts.gap || 3;
    const selectedUid = opts.selectedUid || null;

    const totalW = dims.cols * cell + (dims.cols - 1) * gap;
    const totalH = dims.rows * cell + (dims.rows - 1) * gap;
    container.style.width = `${totalW}px`;
    container.style.height = `${totalH}px`;

    // 1. 배경 격자 칸 40개
    let htmlStr = "";
    for (let y = 0; y < dims.rows; y++) {
      for (let x = 0; x < dims.cols; x++) {
        const left = x * (cell + gap);
        const top = y * (cell + gap);
        htmlStr += `<div class="grid-bg-cell" style="left:${left}px;top:${top}px;width:${cell}px;height:${cell}px;"></div>`;
      }
    }

    // 2. 차지하는 칸 수(gridW x gridH)만큼 크기를 갖는 아이템 타일
    (bagItems || []).forEach((item) => {
      if (!item) return;
      const sz = Data.Items.getItemGridSize(item);
      const gx = typeof item.gridX === "number" ? item.gridX : 0;
      const gy = typeof item.gridY === "number" ? item.gridY : 0;
      const left = gx * (cell + gap);
      const top = gy * (cell + gap);
      const width = sz.w * cell + (sz.w - 1) * gap;
      const height = sz.h * cell + (sz.h - 1) * gap;
      const rInfo = Config.RARITIES[item.rarity] || Config.RARITIES.common;
      const isPot = Data.Items.isPotionItem(item);
      const isSel = selectedUid && item.uid === selectedUid;
      const enhTag = (!isPot && item.enhance > 0) ? `<span class="tile-enh">+${item.enhance}</span>` : "";
      const sizeTag = (sz.w > 1 || sz.h > 1) ? `<span class="tile-size">${sz.w}×${sz.h}</span>` : "";
      const showLabel = sz.w >= 2 || sz.h >= 2;
      const shortName = item.name.length > 7 ? item.name.slice(0, 7) + "…" : item.name;
      const iconPx = (sz.w >= 2 && sz.h >= 2) ? Math.round(cell * 0.78) : (sz.h >= 3 ? Math.round(cell * 0.62) : Math.round(cell * 0.56));

      htmlStr += `
        <button type="button"
          class="grid-item-tile rarity-${item.rarity} ${isSel ? "selected" : ""} ${isPot ? "is-potion" : ""}"
          data-grid-uid="${item.uid}"
          style="left:${left}px;top:${top}px;width:${width}px;height:${height}px;border-color:${rInfo.color};background:linear-gradient(180deg, ${rInfo.color}28 0%, rgba(16,13,26,0.95) 100%);"
          title="[${rInfo.name}] ${item.name} (${sz.w}×${sz.h})">
          ${enhTag}
          ${sizeTag}
          <span class="tile-icon" style="font-size:${iconPx}px">${item.icon}</span>
          ${showLabel ? `<span class="tile-name" style="color:${rInfo.color}">${shortName}</span>` : ""}
        </button>
      `;
    });

    container.innerHTML = htmlStr;

    if (opts.onItemClick) {
      container.querySelectorAll("[data-grid-uid]").forEach((tile) => {
        tile.addEventListener("pointerdown", (e) => e.stopPropagation());
        tile.addEventListener("click", (e) => {
          e.stopPropagation();
          opts.onItemClick(tile.dataset.gridUid);
        });
      });
    }
  }

  function updateChestLootPanel() {
    const panel = el["chest-loot-panel"];
    const openBtn = el["btn-open-chest"];
    if (!panel) return;

    const world = Systems.Combat.getWorld();
    const ch = Systems.Combat.getActiveChestObject ? Systems.Combat.getActiveChestObject() : null;
    const nearbyCh = Systems.Combat.getNearbyChestObject ? Systems.Combat.getNearbyChestObject() : null;
    const isPanelOpen = !!(world && ch && ch.opened && Array.isArray(ch.lootItems) && ch.lootItems.length > 0);
    const introFrozen = !!(world && world.intro && world.intro.active);

    if (openBtn) {
      const canShowOpenBtn = !introFrozen && !isPanelOpen && !!nearbyCh && !nearbyCh.locked &&
        (!nearbyCh.opened || (Array.isArray(nearbyCh.lootItems) && nearbyCh.lootItems.length > 0));
      openBtn.classList.toggle("hidden", !canShowOpenBtn);
      if (canShowOpenBtn && el["open-chest-label"]) {
        const baseLabel = nearbyCh.tier === "boss" ? "보스 상자 열기" : "상자 열기";
        el["open-chest-label"].textContent = nearbyCh.opened
          ? `${baseLabel} (${nearbyCh.lootItems.length})`
          : baseLabel;
      }
    }

    if (!isPanelOpen) {
      if (!panel.classList.contains("hidden")) {
        panel.classList.add("hidden");
        lastChestRenderKey = "";
        selectedChestBagUid = null;
      }
      return;
    }

    panel.classList.remove("hidden");

    const cap = Systems.CharacterAdapter.getInventoryCapacity();
    const bagItems = Systems.CharacterAdapter.getInventory ? Systems.CharacterAdapter.getInventory() : [];
    const eqMap = Systems.CharacterAdapter.getEquipment ? Systems.CharacterAdapter.getEquipment() : {};
    const rev = Systems.Combat.getActiveRevealState ? Systems.Combat.getActiveRevealState() : null;
    const p = Systems.PlayerManager.getLocalPlayer();
    const quickPotionsFull = !!(p && p.potions >= Config.POTION_CHARGES);

    if (selectedChestBagUid && !bagItems.some((it) => it.uid === selectedChestBagUid)) {
      selectedChestBagUid = null;
    }

    if (el["chest-loot-title"]) {
      el["chest-loot-title"].textContent = ch.tier === "boss"
        ? `👑 보스 상자 (${ch.lootItems.length})`
        : `📦 보물상자 (${ch.lootItems.length})`;
    }

    if (el["chest-bag-badge"]) {
      el["chest-bag-badge"].textContent = cap.full
        ? `🎒 가방 ${cap.used}/${cap.max} (가득 참)`
        : `🎒 가방 ${cap.used}/${cap.max}`;
      el["chest-bag-badge"].classList.toggle("is-full", cap.full);
    }

    const eqSig = (Systems.Storage.getEquipSlotKeys ? Systems.Storage.getEquipSlotKeys() : [])
      .map((k) => eqMap[k] ? `${eqMap[k].uid}:${eqMap[k].enhance || 0}` : "-").join(",");
    const fitSig = ch.lootItems.map((entry) => {
      if (!entry.revealed) return "?";
      if (entry.kind === "item") return Systems.CharacterAdapter.canFitLoot(entry.item) ? "1" : "0";
      if (entry.kind === "potion" && quickPotionsFull) return Systems.CharacterAdapter.canFitLoot({ slot: "consumable", gridW: 1, gridH: 1 }) ? "1" : "0";
      return "1";
    }).join("");

    const sig = [
      ch.id,
      ch.lootItems.map((it) => `${it.id}:${it.revealed ? 1 : 0}`).join(","),
      fitSig,
      bagItems.map((it) => `${it.uid}:${it.gridX},${it.gridY}:${it.enhance || 0}`).join(","),
      eqSig,
      cap.used, cap.max,
      quickPotionsFull ? 1 : 0,
      selectedChestBagUid || "",
      rev ? rev.lootId : ""
    ].join("|");

    if (sig !== lastChestRenderKey) {
      lastChestRenderKey = sig;

      // === 왼쪽: 상자 전리품 목록 (고정 높이, 숫자 없는 탐색 게이지, 칸 크기별 공간 부족 판정) ===
      el["chest-loot-list"].innerHTML = ch.lootItems.map((entry) => {
        if (!entry.revealed) {
          const isSearching = !!(rev && rev.lootId === entry.id);
          if (isSearching) {
            return `
              <div class="chest-loot-row is-searching" data-loot-row="${entry.id}">
                <div class="chest-loot-row-top">
                  <div class="chest-loot-meta">
                    <div class="chest-loot-name unknown-name">
                      <span class="chest-q-badge">?</span>
                      <span>미확인 전리품</span>
                    </div>
                    <div class="chest-chan-track inline-gauge" data-rev-track="${entry.id}">
                      <div class="chest-chan-fill reveal-fill" data-rev-fill="${entry.id}" style="width:0%"></div>
                    </div>
                  </div>
                  <span class="chest-wait-pill searching">탐색 중</span>
                </div>
              </div>
            `;
          }
          return `
            <div class="chest-loot-row is-queued" data-loot-row="${entry.id}">
              <div class="chest-loot-row-top">
                <div class="chest-loot-meta">
                  <div class="chest-loot-name unknown-name">
                    <span class="chest-q-badge">?</span>
                    <span>미확인 전리품</span>
                  </div>
                  <div class="chest-loot-stat">대기 중</div>
                </div>
                <span class="chest-wait-pill">대기</span>
              </div>
            </div>
          `;
        }

        const rInfo = Config.RARITIES[entry.rarity] || Config.RARITIES.common;
        let blockedSpace = false;
        let sizeBadge = "";
        if (entry.kind === "item") {
          const sz = Data.Items.getItemGridSize(entry.item);
          sizeBadge = `<span class="loot-size-pill">${sz.w}×${sz.h}</span>`;
          blockedSpace = !Systems.CharacterAdapter.canFitLoot(entry.item);
        } else if (entry.kind === "potion") {
          sizeBadge = `<span class="loot-size-pill">1×1</span>`;
          if (quickPotionsFull) {
            blockedSpace = !Systems.CharacterAdapter.canFitLoot({ slot: "consumable", gridW: 1, gridH: 1 });
          }
        }
        const cmpHtml = entry.kind === "item" ? getEquipCompareTag(entry.item) : "";
        const btnHtml = blockedSpace
          ? `<button type="button" class="chest-take-btn is-full" data-take-loot="${entry.id}">칸 부족</button>`
          : `<button type="button" class="chest-take-btn" data-take-loot="${entry.id}">넣기</button>`;

        return `
          <div class="chest-loot-row rarity-${entry.rarity}" data-loot-row="${entry.id}">
            <div class="chest-loot-row-top">
              <div class="chest-loot-meta">
                <div class="chest-loot-name" style="color:${rInfo.color}">
                  <span class="chest-grade-pill" style="background:${rInfo.color}22;border-color:${rInfo.color};color:${rInfo.color}">${rInfo.name}</span>
                  <span>${entry.icon} ${entry.name}</span>
                </div>
                <div class="chest-loot-stat">${sizeBadge} ${entry.statLine} ${cmpHtml}</div>
              </div>
              ${btnHtml}
            </div>
          </div>
        `;
      }).join("");

      el["chest-loot-list"].querySelectorAll("[data-take-loot]").forEach((btn) => {
        btn.addEventListener("pointerdown", (e) => e.stopPropagation());
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          Systems.Combat.takeChestLoot(ch.id, btn.dataset.takeLoot);
          updateChestLootPanel();
        });
      });

      // === 오른쪽: 8x5 격자형 내 가방 ===
      renderSpatialBagGrid(el["chest-bag-grid"], bagItems, {
        cellSize: 34,
        gap: 3,
        selectedUid: selectedChestBagUid,
        onItemClick: (uid) => {
          selectedChestBagUid = (selectedChestBagUid === uid) ? null : uid;
          lastChestRenderKey = "";
          updateChestLootPanel();
        }
      });

      // === 오른쪽 하단 고정 액션 바 (장착/사용/상자로 빼기) ===
      if (el["chest-bag-action-bar"]) {
        const selItem = selectedChestBagUid ? bagItems.find((it) => it.uid === selectedChestBagUid) : null;
        if (!selItem) {
          el["chest-bag-action-bar"].innerHTML = `<span class="bag-action-hint">가방 아이템을 클릭해 장착 · 사용 · 빼기</span>`;
        } else {
          const rInfo = Config.RARITIES[selItem.rarity] || Config.RARITIES.common;
          const sz = Data.Items.getItemGridSize(selItem);
          const isPot = Data.Items.isPotionItem(selItem);
          const primaryBtn = isPot
            ? `<button type="button" class="chest-mini-use-btn" id="btn-cbag-use">사용</button>`
            : `<button type="button" class="chest-mini-equip-btn" id="btn-cbag-equip">장착</button>`;
          el["chest-bag-action-bar"].innerHTML = `
            <span class="bag-sel-info" style="color:${rInfo.color}">${selItem.icon} ${selItem.name} <small>(${sz.w}×${sz.h})</small></span>
            <div class="chest-bag-btns">
              ${primaryBtn}
              <button type="button" class="chest-mini-drop-btn" id="btn-cbag-drop">빼기</button>
            </div>
          `;
          const useBtn = document.getElementById("btn-cbag-use");
          const eqBtn = document.getElementById("btn-cbag-equip");
          const drBtn = document.getElementById("btn-cbag-drop");
          if (useBtn) {
            useBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
            useBtn.addEventListener("click", (e) => {
              e.stopPropagation();
              Systems.Combat.useBagPotion(selItem.uid);
              selectedChestBagUid = null;
              lastChestRenderKey = "";
              updateChestLootPanel();
            });
          }
          if (eqBtn) {
            eqBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
            eqBtn.addEventListener("click", (e) => {
              e.stopPropagation();
              Systems.Combat.equipBagItemFromChest(selItem.uid);
              selectedChestBagUid = null;
              lastChestRenderKey = "";
              updateChestLootPanel();
            });
          }
          if (drBtn) {
            drBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
            drBtn.addEventListener("click", (e) => {
              e.stopPropagation();
              Systems.Combat.putBagItemToChest(ch.id, selItem.uid);
              selectedChestBagUid = null;
              lastChestRenderKey = "";
              updateChestLootPanel();
            });
          }
        }
      }
    }

    // 매 프레임 탐색 게이지 너비만 갱신 (숫자 표시 없음)
    if (rev) {
      const fill = el["chest-loot-list"].querySelector(`[data-rev-fill="${rev.lootId}"]`);
      const pct = Math.min(100, rev.progress * 100);
      if (fill) fill.style.width = `${pct.toFixed(1)}%`;
    }
  }

  // ==================== 모달 제어 ====================
  function hideAllModals() {
    [
      "modal-patchnotes", "modal-pause", "modal-escape",
      "modal-inventory", "modal-skills", "modal-skill-pick",
      "modal-stages", "modal-rewards", "modal-victory", "modal-gameover"
    ].forEach((id) => {
      const n = document.getElementById(id);
      if (n) n.classList.add("hidden");
    });
  }

  function openModal(id) {
    const n = document.getElementById(id);
    if (n) n.classList.remove("hidden");
  }

  function renderEscapeModal() {
    const world = Systems.Combat.getWorld();
    if (!el["escape-stats"] || !world) return;
    el["escape-stats"].innerHTML = `
      <div>🗺 현재 던전: <strong>${world.stage.name}</strong></div>
      <div>⏱ 탐험 시간: <strong>${Utils.formatTime(world.elapsed)}</strong></div>
      <div>💀 처치한 적: <strong>${world.kills}마리</strong></div>
      <div>💰 획득 골드: <strong style="color:#f4c96b">+${Utils.formatNumber(world.stageGoldEarned)} G</strong></div>
      <div>📦 획득 전리품: <strong>${world.stageLoot.length}개</strong> (로비 보관함으로 이동)</div>
    `;
  }

  function renderEquipSlotHtml(slotKey, item) {
    const slotName = (Config.SLOT_NAMES && Config.SLOT_NAMES[slotKey]) || slotKey;
    const placeholderIcon = (Config.SLOT_ICONS && Config.SLOT_ICONS[slotKey]) || "◻";
    if (!item) {
      return `
        <div class="pd-slot empty" data-equip-slot="${slotKey}" title="${slotName} (비어있음)">
          <span class="pd-empty-icon">${placeholderIcon}</span>
          <span class="pd-slot-label">${slotName}</span>
        </div>
      `;
    }
    const r = Config.RARITIES[item.rarity] || Config.RARITIES.common;
    const cost = Data.Items.getEnhanceCost(item);
    const enhBadge = item.enhance > 0 ? `<span class="pd-enh-badge">+${item.enhance}</span>` : "";
    const shortName = item.name.length > 6 ? item.name.slice(0, 6) + "…" : item.name;
    return `
      <div class="pd-slot filled rarity-${item.rarity}" data-unequip-slot="${slotKey}"
        style="border-color:${r.color};background:linear-gradient(180deg, ${r.color}26 0%, rgba(16,13,28,0.96) 100%);"
        title="[${r.name}] ${item.name} · 클릭하여 가방으로 해제">
        ${enhBadge}
        <button type="button" class="pd-up-mini" data-enhance-slot="${slotKey}" title="강화 (${Utils.formatNumber(cost)}G)">▲</button>
        <span class="pd-item-icon">${item.icon}</span>
        <span class="pd-slot-label filled" style="color:${r.color}">${shortName}</span>
      </div>
    `;
  }

  function renderInventoryModal() {
    showBagNotif(false);
    const save = Systems.Storage.get();
    const cls = Systems.Storage.getClassData();
    const st = Systems.Storage.getComputedHeroStats();
    const cp = Systems.Storage.getCombatPower ? Systems.Storage.getCombatPower() : 0;
    const cap = Systems.CharacterAdapter.getInventoryCapacity();

    const lobbyProf = window.Abyss.Lobby && window.Abyss.Lobby.App
      ? window.Abyss.Lobby.App.getProfile()
      : null;

    if (el["inv-char-name"]) {
      el["inv-char-name"].textContent = (lobbyProf && lobbyProf.nickname)
        ? `${lobbyProf.nickname} · ${cls.shortName}`
        : cls.name;
    }
    if (el["inv-char-lv"]) el["inv-char-lv"].textContent = `Lv.${save.level}`;
    if (el["inv-gold"]) el["inv-gold"].textContent = `💰 ${Utils.formatNumber(save.gold)} G`;
    if (el["inv-combat-power"]) el["inv-combat-power"].textContent = Utils.formatNumber(cp);
    if (el["inv-char-img"]) el["inv-char-img"].src = cls.spritePath;

    if (el["inv-stats-bar"]) {
      el["inv-stats-bar"].innerHTML = `
        <span>공격 <strong>${Utils.formatNumber(st.atk)}</strong></span>
        <span>체력 <strong>${Utils.formatNumber(st.maxHp)}</strong></span>
        <span>방어 <strong>${Utils.formatNumber(st.def)}</strong></span>
        <span>치명 <strong>${Math.round(st.critRate * 100)}%</strong></span>
      `;
    }

    // 페이퍼돌 좌(투구·갑옷·바지) / 우(목걸이·반지·신발) / 하단(무기·망토)
    const eq = save.equipped || {};
    if (el["equip-col-left"]) {
      el["equip-col-left"].innerHTML = ["helmet", "armor", "pants"]
        .map((k) => renderEquipSlotHtml(k, eq[k])).join("");
    }
    if (el["equip-col-right"]) {
      el["equip-col-right"].innerHTML = ["necklace", "ring", "boots"]
        .map((k) => renderEquipSlotHtml(k, eq[k])).join("");
    }
    if (el["equip-row-bottom"]) {
      el["equip-row-bottom"].innerHTML = ["weapon", "cloak"]
        .map((k) => renderEquipSlotHtml(k, eq[k])).join("");
    }

    // 장착 슬롯 이벤트 바인딩: 슬롯 본체 클릭 -> 가방으로 해제 / ▲ 버튼 클릭 -> 강화
    const paperdollPane = document.querySelector(".inv-paperdoll-pane");
    if (paperdollPane) {
      paperdollPane.querySelectorAll("[data-enhance-slot]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const slot = btn.dataset.enhanceSlot;
          const res = Systems.Storage.enhanceEquipped(slot);
          if (res.ok) {
            Systems.Audio.playLoot();
            Systems.Combat.syncHeroStatsFromStorage();
            setInvFeedback(`${res.item.name} +${res.item.enhance} 강화 성공!`, "success");
            renderInventoryModal();
            renderLobby();
          } else {
            Systems.Audio.playHurt();
            setInvFeedback(`강화 실패: ${res.reason}`, "error");
          }
        });
      });

      paperdollPane.querySelectorAll("[data-unequip-slot]").forEach((slotEl) => {
        slotEl.addEventListener("click", () => {
          const slot = slotEl.dataset.unequipSlot;
          const res = Systems.CharacterAdapter.unequipSlot(slot);
          if (res && res.ok) {
            Systems.Audio.playHit();
            Systems.Combat.syncHeroStatsFromStorage();
            setInvFeedback(`${res.item.name}을(를) 가방으로 해제했습니다.`, "info");
            renderInventoryModal();
            renderLobby();
          } else {
            Systems.Audio.playHurt();
            setInvFeedback((res && res.reason) || "가방에 빈 공간이 부족합니다!", "error");
          }
        });
      });
    }

    // 오른쪽: 8x5 격자형 가방 렌더링
    if (el["bag-count"]) {
      el["bag-count"].textContent = cap.full ? `${cap.used}/${cap.max} 가득 참!` : `${cap.used}/${cap.max}`;
      el["bag-count"].classList.toggle("is-full", cap.full);
    }

    renderSpatialBagGrid(el["inv-bag-grid"], save.bag, {
      cellSize: 38,
      gap: 3,
      onItemClick: (uid) => {
        const item = save.bag.find((it) => it.uid === uid);
        if (!item) return;
        if (Data.Items.isPotionItem(item)) {
          const res = Systems.Combat.useBagPotion ? Systems.Combat.useBagPotion(uid) : { ok: false };
          if (res && res.ok) {
            setInvFeedback("가방에서 회복 포션을 사용했습니다.", "success");
            updateHUD();
            renderInventoryModal();
          } else {
            setInvFeedback("체력과 퀵슬롯 포션이 이미 가득 찼습니다.", "info");
          }
          return;
        }
        const res = Systems.Storage.equipItem(uid);
        if (res && res.ok) {
          Systems.Audio.playLoot();
          Systems.Combat.syncHeroStatsFromStorage();
          const r = Config.RARITIES[item.rarity] || Config.RARITIES.common;
          setInvFeedback(`[${r.name}] ${item.name} 장착 완료!`, "success");
          renderInventoryModal();
          renderLobby();
        } else {
          Systems.Audio.playHurt();
          setInvFeedback((res && res.reason) || "교체할 가방 공간이 부족합니다!", "error");
        }
      }
    });

    if (el["inv-feedback-bar"]) {
      el["inv-feedback-bar"].textContent = invFeedbackMsg;
      el["inv-feedback-bar"].className = `inv-feedback-bar type-${invFeedbackType}`;
    }

    if (el["inv-bag-footer"]) {
      const potCnt = save.bag.filter((it) => Data.Items.isPotionItem(it)).length;
      const eqCnt = save.bag.length - potCnt;
      el["inv-bag-footer"].innerHTML = `
        <span class="bag-action-hint">보유 아이템: 장비 ${eqCnt}개 · 포션 ${potCnt}개 · 빈 칸 ${Math.max(0, cap.max - cap.used)}칸</span>
      `;
    }
  }

  function renderSkillsModal() {
    showSkillNotif(false);
    const s = Systems.Storage.get();

    const slots = [
      { key: "slotQ", label: "Q 스킬" },
      { key: "slotE", label: "E 스킬" },
      { key: "slotR", label: "R 궁극기" }
    ];
    el["equipped-skill-grid"].innerHTML = slots.map((sl) => {
      const sk = Data.Skills[s.equippedSkills[sl.key]];
      const lv = sk ? (s.unlockedSkills[sk.id] || 1) : 0;
      return `
        <div class="eq-skill-card">
          <div class="slot-k">${sl.label}</div>
          <div class="sk-ico">${sk ? sk.icon : "❔"}</div>
          <strong>${sk ? sk.name : "비어있음"}</strong>
          <small>${sk ? `Lv.${lv} · 쿨 ${sk.cooldown}s` : "-"}</small>
        </div>
      `;
    }).join("");

    el["skill-codex-list"].innerHTML = Object.values(Data.Skills).map((sk) => {
      const lv = s.unlockedSkills[sk.id] || 0;
      const unlocked = lv > 0;
      const r = Config.RARITIES[sk.rarity] || Config.RARITIES.rare;
      const assignButtons = unlocked
        ? slots.map((sl) => {
            const active = s.equippedSkills[sl.key] === sk.id;
            return `<button class="slot-assign-btn ${active ? "active" : ""}" data-assign-slot="${sl.key}" data-assign-skill="${sk.id}">${active ? sl.label + " 장착중" : sl.label + " 배치"}</button>`;
          }).join("")
        : `<span style="font-size:10px;color:#8e82ab">🔒 스킬 트리에서 포인트로 해금 예정</span>`;

      return `
        <div class="codex-skill-row ${unlocked ? `rarity-${sk.rarity}` : "locked"}">
          <div class="codex-top">
            <span class="codex-name" style="color:${unlocked ? r.color : "#8e82ab"}">${sk.icon} ${sk.name} ${unlocked ? `Lv.${lv}` : ""}</span>
            <span style="font-size:10px;color:#a89ec0">쿨타임 ${sk.cooldown}초</span>
          </div>
          <div class="codex-desc">${sk.desc}</div>
          <div class="codex-slot-btns">${assignButtons}</div>
        </div>
      `;
    }).join("");

    el["skill-codex-list"].querySelectorAll("[data-assign-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        Systems.Storage.equipSkillToSlot(btn.dataset.assignSlot, btn.dataset.assignSkill);
        Systems.Audio.playLoot();
        renderSkillsModal();
        renderLobby();
        syncSkillButtonVisuals();
      });
    });
  }

  function openSkillPickModal(eventData, onDone) {
    const s = Systems.Storage.get();
    el["skill-equip-prompt"].classList.add("hidden");
    el["skill-equip-prompt"].innerHTML = "";

    const handleChosenSkill = (skillId) => {
      const res = Systems.Storage.unlockSkillByPoint
        ? Systems.Storage.unlockSkillByPoint(skillId)
        : { isNew: false, level: 1 };
      const sk = Data.Skills[skillId];
      Systems.Audio.playLoot();
      showSkillNotif(true);

      const alreadyEquipped = Object.values(s.equippedSkills).includes(skillId);
      if (alreadyEquipped) {
        hideAllModals();
        syncSkillButtonVisuals();
        onDone();
        return;
      }

      el["skill-pick-cards"].innerHTML = "";
      el["skill-equip-prompt"].classList.remove("hidden");
      el["skill-equip-prompt"].innerHTML = `
        <p>${sk.icon} <strong>${sk.name}</strong> ${res.isNew ? "신규 습득!" : `Lv.${res.level} 강화!`}<br/>어느 슬롯에 장착할까요?</p>
        <div class="equip-prompt-btns">
          <button class="mini-gold-btn" data-quick-slot="slotQ">Q 슬롯에 장착</button>
          <button class="mini-gold-btn" data-quick-slot="slotE">E 슬롯에 장착</button>
          <button class="mini-gold-btn" data-quick-slot="slotR">R 슬롯에 장착</button>
          <button class="mini-dark-btn" data-quick-slot="keep">도감에 보관만</button>
        </div>
      `;
      el["skill-equip-prompt"].querySelectorAll("[data-quick-slot]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sl = btn.dataset.quickSlot;
          if (sl !== "keep") Systems.Storage.equipSkillToSlot(sl, skillId);
          hideAllModals();
          syncSkillButtonVisuals();
          onDone();
        });
      });
    };

    if (eventData.mode === "choice3") {
      el["skill-pick-badge"].textContent = "TREASURE SKILL PICK";
      el["skill-pick-title"].textContent = "스킬 3종 중 1개를 선택하세요";
      el["skill-pick-desc"].textContent = "이미 보유한 스킬을 고르면 레벨이 상승하여 위력이 강해집니다.";
      el["skill-pick-cards"].innerHTML = eventData.choices.map((id) => {
        const sk = Data.Skills[id];
        const lv = s.unlockedSkills[id] || 0;
        const badge = lv > 0 ? `Lv.${lv} → Lv.${lv + 1}` : "NEW 해금";
        return `
          <button class="pick-card rarity-${sk.rarity}" data-choose-skill="${id}">
            <div class="pick-card-ico">${sk.icon}</div>
            <div class="pick-card-body">
              <h3>${sk.name} <span class="pick-badge">${badge}</span></h3>
              <p>${sk.desc}</p>
            </div>
          </button>
        `;
      }).join("");
      el["skill-pick-cards"].querySelectorAll("[data-choose-skill]").forEach((btn) => {
        btn.addEventListener("click", () => handleChosenSkill(btn.dataset.chooseSkill));
      });
    } else {
      const sk = Data.Skills[eventData.skillId];
      const lv = s.unlockedSkills[sk.id] || 0;
      el["skill-pick-badge"].textContent = "SKILL TOME DROP!";
      el["skill-pick-title"].textContent = "스킬북을 획득했습니다!";
      el["skill-pick-desc"].textContent = "몬스터가 떨어뜨린 비전 스킬북입니다. 아래 카드를 눌러 습득하세요.";
      el["skill-pick-cards"].innerHTML = `
        <button class="pick-card rarity-${sk.rarity}" data-choose-skill="${sk.id}">
          <div class="pick-card-ico">${sk.icon}</div>
          <div class="pick-card-body">
            <h3>${sk.name} <span class="pick-badge">${lv > 0 ? `Lv.${lv} → Lv.${lv + 1}` : "NEW 해금"}</span></h3>
            <p>${sk.desc}</p>
          </div>
        </button>
      `;
      el["skill-pick-cards"].querySelector("[data-choose-skill]").addEventListener("click", () => handleChosenSkill(sk.id));
    }

    openModal("modal-skill-pick");
  }

  function openStagesModal(onSelect) {
    const save = Systems.Storage.get();
    el["stage-list"].innerHTML = Data.Stages.STAGES.map((st) => {
      const unlocked = st.index <= save.unlockedStageIndex;
      const cleared = save.clearedStages.includes(st.index);
      const isCur = save.selectedStageIndex === st.index;
      return `
        <div class="stage-card ${unlocked ? "" : "locked"} ${isCur ? "current" : ""}">
          <div class="stage-meta">
            <h3>${st.name} ${cleared ? "✅" : ""}</h3>
            <p>${st.subtitle}</p>
            <p style="color:#f4c96b">${st.rewardSummary}</p>
          </div>
          <button class="stage-go-btn" data-stage-idx="${st.index}" ${unlocked ? "" : "disabled"}>
            ${unlocked ? "입장" : "🔒 잠김"}
          </button>
        </div>
      `;
    }).join("");

    el["stage-list"].querySelectorAll("[data-stage-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.stageIdx);
        save.selectedStageIndex = idx;
        Systems.Storage.save();
        hideAllModals();
        onSelect(idx);
      });
    });

    openModal("modal-stages");
  }

  function openPatchNotesModal() {
    const pn = Data.PatchNotes;
    const s = Systems.Storage.get();
    if (pn && el["patch-notes-list"]) {
      s.lastSeenPatch = pn.CURRENT_VERSION;
      Systems.Storage.save();
      el["patch-notes-list"].innerHTML = pn.NOTES.map((note, idx) => `
        <div class="patch-entry ${idx === 0 ? "latest" : ""}">
          <div class="patch-entry-head">
            <span class="patch-entry-ver">${note.version}</span>
            <span class="patch-entry-tag">${note.tag}</span>
          </div>
          <div class="patch-entry-title">${note.title}</div>
          <ul>${note.items.map((it) => `<li>${it}</li>`).join("")}</ul>
        </div>
      `).join("");
    }
    openModal("modal-patchnotes");
  }

  function openRewardPreviewModal() {
    const world = Systems.Combat.getWorld();
    const st = world ? world.stage : Data.Stages.STAGES[0];
    el["reward-preview-body"].innerHTML = `
      <div class="result-stats">
        <div><strong>스테이지:</strong> ${st.name}</div>
        <div><strong>보스:</strong> ${st.boss.name}</div>
        <div><strong>확정 보상:</strong> ${st.rewardSummary}</div>
      </div>
    `;
    openModal("modal-rewards");
  }

  function showVictoryModal() {
    const world = Systems.Combat.getWorld();
    const hasNext = world.stage.index + 1 < Data.Stages.STAGES.length;
    el["victory-stage-name"].textContent = `${world.stage.name} 클리어!`;
    el["victory-stats"].innerHTML = `
      <div>⏱ 클리어 시간: <strong>${Utils.formatTime(world.elapsed)}</strong></div>
      <div>💀 처치한 적: <strong>${world.kills}마리</strong></div>
      <div>💰 총 획득 골드: <strong style="color:#f4c96b">+${Utils.formatNumber(world.stageGoldEarned)} G</strong></div>
    `;

    el["victory-loot"].innerHTML = `<div style="font-weight:800;margin-bottom:4px;color:#ffd966">획득한 전리품 (${world.stageLoot.length})</div>` +
      world.stageLoot.map((item) => {
        const r = Config.RARITIES[item.rarity] || Config.RARITIES.epic;
        return `<div style="color:${r.color}">• ${item.isSkillBook ? "[스킬북]" : `[${r.name}]`} ${item.icon} ${item.name}</div>`;
      }).join("");

    const nextBtn = document.getElementById("btn-next-stage");
    nextBtn.style.display = hasNext ? "block" : "none";
    if (hasNext) nextBtn.textContent = `${Data.Stages.STAGES[world.stage.index + 1].id} 다음 층 도전하기 →`;
    openModal("modal-victory");
  }

  return {
    init,
    showLobbyScreen,
    renderLobby,
    renderEscapeModal,
    updateHUD,
    syncSoundButtons,
    showBagNotif,
    showSkillNotif,
    showRoomBanner,
    hideAllModals,
    openModal,
    renderInventoryModal,
    renderSkillsModal,
    openSkillPickModal,
    openStagesModal,
    openPatchNotesModal,
    showVictoryModal
  };
})();
