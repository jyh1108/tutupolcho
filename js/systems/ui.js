/**
 * 인게임 솔로 HUD, 장비/가방, 스킬 도감, 탈출/결과 모달 UI 매니저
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

  function bindHudTap(id, handler) {
    const node = document.getElementById(id);
    if (!node || typeof handler !== "function") return;
    let activePid = null;
    let startX = 0;
    let startY = 0;
    let lastTapAt = 0;

    const cleanup = () => {
      activePid = null;
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };

    const onUp = (ev) => {
      if (activePid === null || ev.pointerId !== activePid) return;
      cleanup();
      if (node.disabled) return;
      const rect = node.getBoundingClientRect();
      const pad = 14;
      const inside =
        ev.clientX >= rect.left - pad &&
        ev.clientX <= rect.right + pad &&
        ev.clientY >= rect.top - pad &&
        ev.clientY <= rect.bottom + pad;
      const travel = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (inside && travel < 36) {
        lastTapAt = performance.now();
        handler(ev);
      }
    };

    const onCancel = (ev) => {
      if (activePid === null || ev.pointerId !== activePid) return;
      cleanup();
    };

    node.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.stopPropagation();
      if (node.disabled) return;
      activePid = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    });

    node.addEventListener("click", (e) => {
      e.stopPropagation();
      if (node.disabled) return;
      if (performance.now() - lastTapAt < 450) return;
      handler(e);
    });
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
      "cd-slotQ", "cd-text-slotQ", "cd-slotE", "cd-text-slotE", "cd-slotR", "cd-text-slotR",
      "cd-dash", "cd-text-dash", "cd-potion", "cd-text-potion",
      "inv-char-name", "inv-char-lv", "inv-combat-power", "inv-char-img",
      "inv-stats-bar", "inv-gold", "equip-col-left", "equip-col-right", "equip-row-bottom",
      "inv-feedback-bar", "inv-bag-grid", "inv-bag-footer", "bag-count",
      "equipped-skill-grid", "skill-codex-list",
      "skill-pick-badge", "skill-pick-title", "skill-pick-desc", "skill-pick-cards", "skill-equip-prompt",
      "stage-list", "reward-preview-body", "victory-stage-name", "victory-stats", "victory-loot",
      "patch-notes-list", "escape-stats", "chest-loot-panel", "chest-loot-title", "chest-bag-badge",
      "chest-loot-grid", "chest-bag-grid", "btn-chest-take-gold", "chest-space-toast", "btn-close-chest-loot", "btn-open-chest", "open-chest-label",
      "item-detail-overlay", "item-detail-card", "detail-icon-box", "detail-icon-img",
      "detail-rarity-badge", "detail-slot-badge", "detail-size-badge", "detail-item-name",
      "detail-stats-body", "detail-compare-row", "detail-actions", "btn-close-item-detail"
    ];
    ids.forEach((id) => (el[id] = document.getElementById(id)));
    const dungeonGoldEl = document.querySelector("#game-hud #hud-gold");
    if (dungeonGoldEl) el["hud-gold"] = dungeonGoldEl;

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
    bindHudTap("btn-sound", toggleSound);

    // 인게임 HUD 버튼 (모바일 꾹누름·미세 흔들림·캔버스 관통 방지)
    bindHudTap("btn-pause", () => cb.onTogglePause());
    bindHudTap("btn-menu", () => cb.onOpenInventory());
    bindHudTap("btn-inventory", () => cb.onOpenInventory());
    bindHudTap("btn-skills", () => cb.onOpenSkills());
    bindHudTap("btn-escape", () => cb.onOpenEscape && cb.onOpenEscape());
    bindHudTap("btn-boss-reward-preview", () => openRewardPreviewModal());
    bindHudTap("btn-close-chest-loot", () => {
      if (Systems.Combat.closeChestLoot) Systems.Combat.closeChestLoot();
      updateChestLootPanel();
    });
    bindHudTap("btn-open-chest", () => {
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
    bindHudTap("btn-chest-sort", () => {
      if (Systems.CharacterAdapter.sortInventory && Systems.CharacterAdapter.sortInventory()) {
        Systems.Audio.playLoot();
        closeItemDetail();
        lastChestRenderKey = "";
        updateChestLootPanel();
      }
    });

    bindHudTap("btn-chest-take-gold", () => {
      const ch = Systems.Combat.getActiveChestObject ? Systems.Combat.getActiveChestObject() : null;
      if (ch && Systems.Combat.takeAllRevealedGold) {
        const res = Systems.Combat.takeAllRevealedGold(ch.id);
        if (res && res.ok) {
          closeItemDetail();
          if (res.remaining > 0) {
            showChestSpaceToast(`가방 공간 부족! ${Utils.formatNumber(res.remaining)}G가 남았습니다`, true);
          }
          lastChestRenderKey = "";
          updateHUD();
        } else if (res && res.remaining > 0) {
          showChestSpaceToast("가방 공간이 부족합니다! (1×1 칸 필요)", true);
          lastChestRenderKey = "";
          updateChestLootPanel();
        }
      }
    });

    bindHudTap("btn-close-item-detail", () => {
      closeItemDetail();
    });
    if (el["item-detail-overlay"]) {
      // 빠른 2번째 탭이 상세창 오버레이 위에 떨어져도 상자 아이템 더블클릭으로 인식해 즉시 가방 넣기!
      el["item-detail-overlay"].addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        if (e.target && e.target.closest && e.target.closest("button")) return;
        const now = performance.now();
        if (
          lastChestLootTap.lootId &&
          (now - lastChestLootTap.time) <= 420 &&
          Math.hypot(e.clientX - lastChestLootTap.x, e.clientY - lastChestLootTap.y) <= 56
        ) {
          e.preventDefault();
          const { chestId, lootId } = lastChestLootTap;
          lastChestLootTap = { chestId: null, lootId: null, time: 0, x: 0, y: 0 };
          closeItemDetail();
          quickTakeChestItem(chestId, lootId);
        }
      });
      el["item-detail-overlay"].addEventListener("click", (e) => {
        e.stopPropagation();
        // 포인터업 직후 브라우저가 발생시키는 합성 click이 방금 연 상세창을 즉시 닫는 버그 차단
        if (performance.now() - itemDetailOpenedAt < 320) return;
        if (e.target === el["item-detail-overlay"]) closeItemDetail();
      });
    }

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
        closeItemDetail();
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

  const hudCache = Object.create(null);
  let lastMinimapSig = "";
  let lastCooldownTickAt = 0;

  function setTextIfChanged(id, val) {
    if (hudCache[id] === val) return;
    hudCache[id] = val;
    if (el[id]) el[id].textContent = val;
  }

  function setWidthIfChanged(id, val) {
    const key = "w:" + id;
    if (hudCache[key] === val) return;
    hudCache[key] = val;
    if (el[id]) el[id].style.width = val;
  }

  function syncSkillButtonVisuals() {
    const s = Systems.Storage.get();
    const skQ = Data.Skills[s.equippedSkills.slotQ];
    const skE = Data.Skills[s.equippedSkills.slotE];
    const skR = Data.Skills[s.equippedSkills.slotR];

    if (skQ) {
      setTextIfChanged("icon-slotQ", skQ.icon);
      setTextIfChanged("lvl-slotQ", `Lv.${s.unlockedSkills[skQ.id] || 1}`);
    }
    if (skE) {
      setTextIfChanged("icon-slotE", skE.icon);
      setTextIfChanged("lvl-slotE", `Lv.${s.unlockedSkills[skE.id] || 1}`);
    }
    if (skR) {
      setTextIfChanged("icon-slotR", skR.icon);
      setTextIfChanged("tag-slotR", skR.name.slice(0, 5));
    }
  }

  const LOBBY_CLASS_NAMES = { fighter: "전사", ranger: "궁수", wizard: "마법사", rogue: "도적" };

  function updateHUD(force = false) {
    const world = Systems.Combat.getWorld();
    const p = Systems.PlayerManager.getLocalPlayer();
    const room = Systems.Combat.getActiveRoom();
    const profile = Systems.CharacterAdapter.getCharacterProfile();
    if (!world || !p || !room) return;

    if (force) {
      for (const k in hudCache) delete hudCache[k];
      lastMinimapSig = "";
      lastCooldownTickAt = 0;
    }

    const cls = p.classData;
    const lobbyProf = window.Abyss.Lobby && window.Abyss.Lobby.App
      ? window.Abyss.Lobby.App.getProfile()
      : null;

    const lobbyKey = p.lobbyClassId || (lobbyProf && lobbyProf.classId) || "fighter";
    const lobbyPortraitUri = window.Abyss.Lobby && window.Abyss.Lobby.Assets && window.Abyss.Lobby.Assets.classes
      ? window.Abyss.Lobby.Assets.classes[lobbyKey]
      : null;
    const portraitSrc = lobbyPortraitUri || cls.spritePath;
    if (hudCache._portraitSrc !== portraitSrc) {
      hudCache._portraitSrc = portraitSrc;
      if (el["hud-hero-portrait"] && el["hud-hero-portrait"].getAttribute("src") !== portraitSrc) {
        el["hud-hero-portrait"].src = portraitSrc;
      }
    }
    const displayClsName = LOBBY_CLASS_NAMES[lobbyKey] || cls.shortName;
    if (hudCache._ringColor !== cls.ringColor) {
      hudCache._ringColor = cls.ringColor;
      if (el["hud-portrait-ring"]) el["hud-portrait-ring"].style.borderColor = cls.ringColor;
    }
    setTextIfChanged("hud-lv", `Lv.${profile.level}`);
    setTextIfChanged(
      "hud-hero-name",
      (lobbyProf && lobbyProf.nickname) ? `${lobbyProf.nickname} · ${displayClsName}` : cls.name
    );
    setTextIfChanged("hud-class-tag", `${displayClsName} · 포탈${p.portalSpeed.toFixed(1)}x`);

    const hpPct = `${Math.max(0, (p.hp / p.maxHp) * 100).toFixed(1)}%`;
    const shieldPct = `${Math.min(100, (p.shield / p.maxHp) * 100).toFixed(1)}%`;
    setWidthIfChanged("hud-hp-bar", hpPct);
    setWidthIfChanged("hud-shield-bar", shieldPct);
    setTextIfChanged("hud-hp-text", `${Utils.formatNumber(p.hp)} / ${Utils.formatNumber(p.maxHp)}`);

    const bagGoldNow = Systems.CharacterAdapter.getBagGoldTotal ? Systems.CharacterAdapter.getBagGoldTotal() : 0;
    if (hudCache._bagGold !== bagGoldNow) {
      hudCache._bagGold = bagGoldNow;
      if (el["hud-gold"]) el["hud-gold"].textContent = `💰 ${Utils.formatNumber(bagGoldNow)}G`;
    }

    const elapsedSec = Math.floor(world.elapsed);
    if (hudCache._elapsedSec !== elapsedSec) {
      hudCache._elapsedSec = elapsedSec;
      if (el["hud-timer"]) el["hud-timer"].textContent = Utils.formatTime(elapsedSec);
    }

    setTextIfChanged("hud-stage-label", `${world.stage.id} · 방 (${room.x + 1},${room.y + 1})`);

    const prog = Systems.Dungeon.getProgressCounts();
    setTextIfChanged("room-counter", `${prog.cleared}/${prog.total}`);

    const invForPot = Systems.CharacterAdapter.getInventory ? Systems.CharacterAdapter.getInventory() : [];
    let bagPotCnt = 0;
    for (let i = 0; i < invForPot.length; i++) {
      if (Data.Items.isPotionItem(invForPot[i])) bagPotCnt++;
    }
    setTextIfChanged("potion-count", bagPotCnt > 0 ? `x${p.potions}+${bagPotCnt}` : `x${p.potions}`);

    if (room.boss) {
      if (hudCache._bossVisible !== true) {
        hudCache._bossVisible = true;
        if (el["boss-hud"]) el["boss-hud"].classList.remove("hidden");
      }
      setTextIfChanged("boss-name", room.boss.name);
      const pct = Math.max(0, (room.boss.hp / room.boss.maxHp) * 100);
      setWidthIfChanged("boss-hp-bar", `${pct.toFixed(1)}%`);
      setTextIfChanged("boss-hp-text", `${Math.ceil(pct)}%`);
    } else if (hudCache._bossVisible !== false) {
      hudCache._bossVisible = false;
      if (el["boss-hud"]) el["boss-hud"].classList.add("hidden");
    }

    syncSkillButtonVisuals();

    // 쿨다운 오버레이는 ~15Hz 주기로만 DOM 스타일 갱신 (0 도달 시 즉시 반영)
    const nowMs = performance.now();
    const shouldTickCd = force || (nowMs - lastCooldownTickAt >= 64);
    const skQ = Data.Skills[p.equippedSkills.slotQ];
    const skE = Data.Skills[p.equippedSkills.slotE];
    const skR = Data.Skills[p.equippedSkills.slotR];
    if (shouldTickCd || p.cooldowns.slotQ <= 0) updateSkillCooldownUI("slotQ", p.cooldowns.slotQ, skQ ? skQ.cooldown : 5);
    if (shouldTickCd || p.cooldowns.slotE <= 0) updateSkillCooldownUI("slotE", p.cooldowns.slotE, skE ? skE.cooldown : 7);
    if (shouldTickCd || p.cooldowns.slotR <= 0) updateSkillCooldownUI("slotR", p.cooldowns.slotR, skR ? skR.cooldown : 15);
    if (shouldTickCd || p.cooldowns.dash <= 0) updateSkillCooldownUI("dash", p.cooldowns.dash, Config.DASH.cooldown);
    if (shouldTickCd || p.cooldowns.potion <= 0) updateSkillCooldownUI("potion", p.cooldowns.potion, Config.POTION_COOLDOWN, false);
    if (shouldTickCd) lastCooldownTickAt = nowMs;

    drawMinimap(force);
    updateChestLootPanel();
  }

  function updateSkillCooldownUI(key, rem, max, showText = true) {
    const ovId = `cd-${key}`;
    const txId = `cd-text-${key}`;
    const ratio = (max > 0 && rem > 0.01) ? Math.min(1, rem / max).toFixed(2) : "0";
    const scaleKey = "cd:" + key;
    if (hudCache[scaleKey] !== ratio) {
      hudCache[scaleKey] = ratio;
      const ov = el[ovId] || (el[ovId] = document.getElementById(ovId));
      if (ov) ov.style.transform = `scaleY(${ratio})`;
    }
    if (showText) {
      const txt = rem > 0.05 ? (rem >= 1 ? String(Math.ceil(rem)) : rem.toFixed(1)) : "";
      if (hudCache[txId] !== txt) {
        hudCache[txId] = txt;
        const tx = el[txId] || (el[txId] = document.getElementById(txId));
        if (tx) tx.textContent = txt;
      }
    }
  }

  function drawMinimap(force = false) {
    const dungeon = Systems.Dungeon.getDungeon();
    const canvas = el["minimap-canvas"];
    if (!dungeon || !canvas) return;

    const localPlayer = Systems.PlayerManager.getLocalPlayer();
    const dummies = Systems.PlayerManager.getDummyPlayers();
    let clearedBits = "";
    for (let i = 0; i < dungeon.rooms.length; i++) {
      const r = dungeon.rooms[i];
      clearedBits += r.cleared ? "2" : (r.visited ? "1" : "0");
    }
    const dummySig = dummies.map((d) => d.roomId).join(",");
    const sig = `${localPlayer ? localPlayer.roomId : ""}|${dummySig}|${clearedBits}`;
    if (!force && sig === lastMinimapSig) return;
    lastMinimapSig = sig;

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
  let isDraggingGridItem = false;
  let isPointerDownOnGrid = false;
  let itemDetailOpenedAt = 0;
  let chestToastTimer = null;
  let lastChestLootTap = { chestId: null, lootId: null, time: 0, x: 0, y: 0 };
  const DRAG_START_THRESHOLD = 12;
  let invFeedbackMsg = "클릭: 상세정보 · 끌기: 가방 이동 / 장비창↔가방 장착·해제";
  let invFeedbackType = "info";

  function showChestSpaceToast(msg, isError = true) {
    const toast = el["chest-space-toast"];
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.remove("hidden", "is-error", "is-ok");
    toast.classList.add(isError ? "is-error" : "is-ok");
    clearTimeout(chestToastTimer);
    chestToastTimer = setTimeout(() => {
      if (el["chest-space-toast"]) el["chest-space-toast"].classList.add("hidden");
    }, 1800);
  }

  function quickTakeChestItem(chestId, lootId) {
    const res = Systems.Combat.takeChestLoot(chestId, lootId);
    if (res && res.ok) {
      if (res.partial && res.remaining > 0) {
        showChestSpaceToast(`가방 공간 부족! ${Utils.formatNumber(res.remaining)}G가 남았습니다`, true);
      }
      lastChestRenderKey = "";
      updateHUD();
    } else if (res && (res.reason === "full" || res.reason === "overlap")) {
      const szText = (res.neededW && res.neededH) ? ` (${res.neededW}×${res.neededH} 칸 필요)` : "";
      showChestSpaceToast(`가방 공간이 부족합니다!${szText}`, true);
      lastChestRenderKey = "";
      updateChestLootPanel();
    }
    return res;
  }

  function setInvFeedback(msg, type = "info") {
    invFeedbackMsg = msg;
    invFeedbackType = type;
    if (el["inv-feedback-bar"]) {
      el["inv-feedback-bar"].textContent = msg;
      el["inv-feedback-bar"].className = `inv-feedback-bar type-${type}`;
    }
  }

  function clientToLocal(node, clientX, clientY) {
    const rect = node.getBoundingClientRect();
    if (Config.VIEWPORT && Config.VIEWPORT.isRotated) {
      const relX = (clientY - rect.top) / Math.max(1, rect.height);
      const relY = (rect.right - clientX) / Math.max(1, rect.width);
      return { x: relX * node.offsetWidth, y: relY * node.offsetHeight };
    }
    const relX = (clientX - rect.left) / Math.max(1, rect.width);
    const relY = (clientY - rect.top) / Math.max(1, rect.height);
    return { x: relX * node.offsetWidth, y: relY * node.offsetHeight };
  }

  function isPointInsideEl(node, clientX, clientY) {
    if (!node) return false;
    const r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
  }

  function closeItemDetail() {
    if (el["item-detail-overlay"]) {
      el["item-detail-overlay"].classList.add("hidden");
    }
  }

  // 공용 아이템 상세정보 팝업 (장착/가방/상자·바닥 전리품 모두 지원 + 버리기 보존)
  function openItemDetail(context) {
    if (!el["item-detail-overlay"] || !context) return;
    const { source, item, entry, slotKey, chestId } = context;
    const isChestGold = source === "chest" && entry && entry.kind === "gold";
    const isBagGold = !isChestGold && !!(item && Data.Items.isGoldItem(item));
    const isAnyGold = isChestGold || isBagGold;
    const isPotion = (source === "chest" && entry && entry.kind === "potion") || (item && Data.Items.isPotionItem(item));
    const goldStackMax = (Config.INVENTORY && Config.INVENTORY.GOLD_STACK_MAX) || 500;

    const rKey = isAnyGold ? "common" : ((item && item.rarity) || (entry && entry.rarity) || "common");
    const rInfo = isAnyGold
      ? { key: "gold", name: "골드", color: "#f4c96b" }
      : (Config.RARITIES[rKey] || Config.RARITIES.common);
    const name = isChestGold ? entry.name : ((item && item.name) || (entry && entry.name) || "아이템");
    const iconSrc = isChestGold
      ? Data.Items.getItemIconSrc(entry)
      : Data.Items.getItemIconSrc(item || entry);
    const sz = isAnyGold
      ? { w: 1, h: 1 }
      : (isPotion ? { w: 1, h: 1 } : Data.Items.getItemGridSize(item || entry));
    const actualSlot = isAnyGold
      ? "재화"
      : (isPotion ? "소모품" : (Config.SLOT_NAMES[(item && item.slot) || slotKey] || "장비"));

    if (el["item-detail-card"]) {
      el["item-detail-card"].style.borderColor = rInfo.color;
    }
    if (el["detail-icon-box"]) {
      el["detail-icon-box"].style.borderColor = rInfo.color;
      el["detail-icon-box"].style.background = `radial-gradient(circle, ${rInfo.color}30 0%, rgba(12,9,22,0.96) 80%)`;
    }
    if (el["detail-icon-img"]) {
      el["detail-icon-img"].src = iconSrc;
      el["detail-icon-img"].alt = name;
    }
    if (el["detail-rarity-badge"]) {
      el["detail-rarity-badge"].textContent = rInfo.name;
      el["detail-rarity-badge"].style.color = rInfo.color;
      el["detail-rarity-badge"].style.borderColor = rInfo.color;
      el["detail-rarity-badge"].style.background = `${rInfo.color}22`;
    }
    if (el["detail-slot-badge"]) el["detail-slot-badge"].textContent = actualSlot;
    if (el["detail-size-badge"]) el["detail-size-badge"].textContent = `${sz.w}×${sz.h} 칸`;
    if (el["detail-item-name"]) {
      el["detail-item-name"].textContent = name;
      el["detail-item-name"].style.color = rInfo.color;
    }

    if (el["detail-stats-body"]) {
      if (isChestGold) {
        el["detail-stats-body"].innerHTML = `
          <div class="detail-stat-line"><span>골드 수량</span><strong style="color:#ffd866">${Utils.formatNumber(entry.amount)} G</strong></div>
          <div class="detail-stat-line"><span>가방 보관</span><strong>1칸 최대 ${goldStackMax}G 스택</strong></div>
        `;
      } else if (isBagGold) {
        el["detail-stats-body"].innerHTML = `
          <div class="detail-stat-line"><span>보유 골드</span><strong style="color:#ffd866">${Utils.formatNumber(item.amount || 0)} / ${goldStackMax} G</strong></div>
          <div class="detail-stat-line"><span>주의</span><strong style="color:#ff8a9b">사망 시 던전 골드 모두 손실</strong></div>
        `;
      } else if (isPotion) {
        el["detail-stats-body"].innerHTML = `
          <div class="detail-stat-line"><span>회복 효과</span><strong style="color:#69ff7a">최대 HP의 45% 회복</strong></div>
          <div class="detail-stat-line"><span>보관 방식</span><strong>퀵슬롯 부족 시 가방(1×1) 보관 가능</strong></div>
        `;
      } else {
        const st = Data.Items.getItemStats(item);
        const rows = [];
        if (st.atk > 0) rows.push(`<div class="detail-stat-line"><span>공격력</span><strong>+${Utils.formatNumber(st.atk)}</strong></div>`);
        if (st.hp > 0) rows.push(`<div class="detail-stat-line"><span>최대 체력</span><strong>+${Utils.formatNumber(st.hp)}</strong></div>`);
        if (st.def > 0) rows.push(`<div class="detail-stat-line"><span>방어력</span><strong>+${Utils.formatNumber(st.def)}</strong></div>`);
        if (st.crit > 0) rows.push(`<div class="detail-stat-line"><span>치명타 확률</span><strong>+${Math.round(st.crit * 100)}%</strong></div>`);
        if (rows.length === 0) rows.push(`<div class="detail-stat-line"><span>기본 능력치</span><strong>없음</strong></div>`);
        el["detail-stats-body"].innerHTML = rows.join("");
      }
    }

    if (el["detail-compare-row"]) {
      if (!isAnyGold && !isPotion && item && source !== "equipped") {
        const eq = Systems.CharacterAdapter.getEquipment ? Systems.CharacterAdapter.getEquipment() : {};
        const cur = eq[item.slot];
        const diff = Data.Items.getPowerScore(item) - Data.Items.getPowerScore(cur);
        el["detail-compare-row"].classList.remove("hidden");
        if (!cur) {
          el["detail-compare-row"].innerHTML = `<span>현재 장착 (${actualSlot}): 없음</span><strong class="cmp-tag up">빈 슬롯 ▲</strong>`;
        } else if (diff > 0) {
          el["detail-compare-row"].innerHTML = `<span>현재 장착: ${cur.name}</span><strong class="cmp-tag up">+${diff} ▲</strong>`;
        } else if (diff < 0) {
          el["detail-compare-row"].innerHTML = `<span>현재 장착: ${cur.name}</span><strong class="cmp-tag down">${diff} ▼</strong>`;
        } else {
          el["detail-compare-row"].innerHTML = `<span>현재 장착: ${cur.name}</span><strong class="cmp-tag eq">전투력 동일</strong>`;
        }
      } else {
        el["detail-compare-row"].classList.add("hidden");
      }
    }

    if (el["detail-actions"]) {
      const openCh = Systems.Combat.getActiveChestObject ? Systems.Combat.getActiveChestObject() : null;
      const dropLabel = (openCh && openCh.opened && !openCh.isGroundDrop) ? "상자로 버리기" : "버리기";
      const btns = [];

      if (source === "equipped") {
        btns.push(`<button type="button" class="detail-btn primary" data-detail-act="unequip">가방으로 빼기</button>`);
        if (Systems.Combat.getWorld()) {
          btns.push(`<button type="button" class="detail-btn warn" data-detail-act="drop-equipped">${dropLabel}</button>`);
        }
      } else if (source === "inv-bag") {
        if (isPotion) {
          btns.push(`<button type="button" class="detail-btn heal" data-detail-act="use-potion">사용하기</button>`);
        } else if (!isBagGold) {
          btns.push(`<button type="button" class="detail-btn primary" data-detail-act="equip">장착하기</button>`);
        }
        if (Systems.Combat.getWorld()) {
          btns.push(`<button type="button" class="detail-btn warn" data-detail-act="drop-bag">${dropLabel}</button>`);
        }
      } else if (source === "chest-bag") {
        if (isPotion) {
          btns.push(`<button type="button" class="detail-btn heal" data-detail-act="use-potion">사용하기</button>`);
        } else if (!isBagGold) {
          btns.push(`<button type="button" class="detail-btn primary" data-detail-act="equip">장착하기</button>`);
        }
        btns.push(`<button type="button" class="detail-btn warn" data-detail-act="drop-chest">${openCh && openCh.isGroundDrop ? "바닥에 버리기" : "상자로 넣기"}</button>`);
      } else if (source === "chest") {
        const p = Systems.PlayerManager.getLocalPlayer();
        const quickPotFull = !!(p && p.potions >= Config.POTION_CHARGES);
        let canFit = true;
        if (entry.kind === "item") canFit = Systems.CharacterAdapter.canFitLoot(entry.item);
        else if (entry.kind === "gold") canFit = Systems.CharacterAdapter.canFitGold(entry.amount).ok;
        else if (entry.kind === "potion" && quickPotFull) canFit = Systems.CharacterAdapter.canFitLoot({ slot: "consumable", gridW: 1, gridH: 1 });
        if (canFit) {
          btns.push(`<button type="button" class="detail-btn primary" data-detail-act="take-chest">${isChestGold ? "골드 획득" : "가방에 넣기"}</button>`);
        } else {
          btns.push(`<button type="button" class="detail-btn danger" disabled>가방 칸 부족 (${sz.w}×${sz.h})</button>`);
        }
      }
      btns.push(`<button type="button" class="detail-btn ghost" data-detail-act="close">닫기</button>`);
      el["detail-actions"].innerHTML = btns.join("");

      el["detail-actions"].querySelectorAll("[data-detail-act]").forEach((btn) => {
        btn.addEventListener("pointerdown", (e) => e.stopPropagation());
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const act = btn.dataset.detailAct;
          if (act === "close") {
            closeItemDetail();
            return;
          }
          if (act === "unequip") {
            const res = Systems.CharacterAdapter.unequipSlot(slotKey);
            if (res && res.ok) {
              Systems.Audio.playHit();
              Systems.Combat.syncHeroStatsFromStorage();
              setInvFeedback(`${res.item.name}을(를) 가방으로 뺐습니다.`, "info");
              closeItemDetail();
              renderInventoryModal();
              renderLobby();
            } else {
              Systems.Audio.playHurt();
              setInvFeedback((res && res.reason) || "가방에 빈 공간이 부족합니다!", "error");
              closeItemDetail();
            }
          } else if (act === "equip") {
            const res = Systems.Storage.equipItem(item.uid);
            if (res && res.ok) {
              Systems.Audio.playLoot();
              Systems.Combat.syncHeroStatsFromStorage();
              setInvFeedback(`${item.name} 장착 완료!`, "success");
              closeItemDetail();
              if (source === "inv-bag") { renderInventoryModal(); renderLobby(); }
              else { lastChestRenderKey = ""; updateChestLootPanel(); }
            } else {
              Systems.Audio.playHurt();
              setInvFeedback((res && res.reason) || "교체할 가방 공간이 부족합니다!", "error");
              closeItemDetail();
            }
          } else if (act === "use-potion") {
            const res = Systems.Combat.useBagPotion ? Systems.Combat.useBagPotion(item.uid) : { ok: false };
            if (res && res.ok) {
              setInvFeedback("회복 포션을 사용했습니다.", "success");
              updateHUD();
            } else {
              setInvFeedback("체력과 퀵슬롯 포션이 이미 가득 찼습니다.", "info");
            }
            closeItemDetail();
            if (source === "inv-bag") renderInventoryModal();
            else { lastChestRenderKey = ""; updateChestLootPanel(); }
          } else if (act === "drop-bag") {
            const res = Systems.Combat.dropItemFromBag ? Systems.Combat.dropItemFromBag(item.uid) : { ok: false };
            closeItemDetail();
            if (res && res.ok) {
              setInvFeedback(
                res.destination === "chest"
                  ? `${item.name}을(를) 열린 상자에 넣었습니다.`
                  : `${item.name}을(를) 바닥 전리품으로 떨어뜨렸습니다.`,
                "info"
              );
              renderInventoryModal();
              lastChestRenderKey = "";
              updateChestLootPanel();
            } else {
              setInvFeedback((res && res.reason) || "버릴 수 없습니다.", "error");
            }
          } else if (act === "drop-equipped") {
            const res = Systems.Combat.dropItemFromEquipped ? Systems.Combat.dropItemFromEquipped(slotKey) : { ok: false };
            closeItemDetail();
            if (res && res.ok) {
              setInvFeedback(
                res.destination === "chest"
                  ? `${item.name}을(를) 열린 상자에 넣었습니다.`
                  : `${item.name}을(를) 바닥 전리품으로 떨어뜨렸습니다.`,
                "info"
              );
              renderInventoryModal();
              renderLobby();
              lastChestRenderKey = "";
              updateChestLootPanel();
            } else {
              setInvFeedback((res && res.reason) || "버릴 수 없습니다.", "error");
            }
          } else if (act === "drop-chest") {
            Systems.Combat.putBagItemToChest(chestId, item.uid);
            closeItemDetail();
            lastChestRenderKey = "";
            updateChestLootPanel();
          } else if (act === "take-chest") {
            closeItemDetail();
            quickTakeChestItem(chestId, entry.id);
          }
        });
      });
    }

    itemDetailOpenedAt = performance.now();
    el["item-detail-overlay"].classList.remove("hidden");
  }

  // 즉시 드래그(6px 이상 이동 시 바로 시작) + 짧은 클릭 상세정보 + 장비창/상자 드래그 연동
  function bindSpatialGridInteraction(container, bagItems, dims, cell, gap, opts) {
    const vpEl = document.getElementById("game-viewport");
    const tiles = container.querySelectorAll("[data-grid-uid]");

    tiles.forEach((tile) => {
      const uid = tile.dataset.gridUid;
      const item = (bagItems || []).find((it) => it && it.uid === uid);
      if (!item) return;

      tile.addEventListener("click", (e) => e.stopPropagation());
      tile.addEventListener("pointerdown", (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        e.stopPropagation();
        isPointerDownOnGrid = true;

        const pointerId = e.pointerId;
        const downTime = performance.now();
        const startClientX = e.clientX;
        const startClientY = e.clientY;
        const startGridLoc = clientToLocal(container, startClientX, startClientY);
        const origX = typeof item.gridX === "number" ? item.gridX : 0;
        const origY = typeof item.gridY === "number" ? item.gridY : 0;
        const sz = Data.Items.getItemGridSize(item);
        const origLeft = origX * (cell + gap);
        const origTop = origY * (cell + gap);
        const tileW = sz.w * cell + (sz.w - 1) * gap;
        const tileH = sz.h * cell + (sz.h - 1) * gap;
        const grabOffsetX = Utils.clamp(startGridLoc.x - origLeft, 6, Math.max(6, tileW - 6));
        const grabOffsetY = Utils.clamp(startGridLoc.y - origTop, 6, Math.max(6, tileH - 6));

        const canEquip = !Data.Items.isPotionItem(item) && !Data.Items.isGoldItem(item) && !!opts.enablePaperdollDrop;
        const paperdollPane = opts.enablePaperdollDrop ? document.querySelector(".inv-paperdoll-pane") : null;
        const chestDropGrid = opts.chestDropGridEl || null;

        let dragStarted = false;
        let ghostEl = null;
        let previewEl = null;
        let chestPreviewEl = null;
        let dropZoneMode = "grid"; // "grid" | "equip" | "chest" | "none"
        let hoveredEquipSlotEl = null;
        let targetX = origX;
        let targetY = origY;
        let targetValid = true;
        let chestTargetX = 0;
        let chestTargetY = 0;
        let chestTargetValid = false;

        const clearSlotHighlights = () => {
          if (paperdollPane) {
            paperdollPane.querySelectorAll(".pd-slot").forEach((s) => {
              s.classList.remove("drop-ready", "drop-valid", "drop-invalid");
            });
            const centerEl = paperdollPane.querySelector(".paperdoll-center");
            if (centerEl) centerEl.classList.remove("drop-valid");
          }
          if (chestDropGrid) chestDropGrid.classList.remove("drop-zone-hover");
        };

        const beginDrag = () => {
          dragStarted = true;
          isDraggingGridItem = true;
          closeItemDetail();
          tile.classList.add("dragging-origin");

          previewEl = document.createElement("div");
          previewEl.className = "grid-drop-preview valid";
          previewEl.style.width = `${tileW}px`;
          previewEl.style.height = `${tileH}px`;
          container.appendChild(previewEl);

          if (chestDropGrid && opts.chestDropMeta) {
            const cm = opts.chestDropMeta;
            chestPreviewEl = document.createElement("div");
            chestPreviewEl.className = "grid-drop-preview valid";
            chestPreviewEl.style.width = `${sz.w * cm.cell + (sz.w - 1) * cm.gap}px`;
            chestPreviewEl.style.height = `${sz.h * cm.cell + (sz.h - 1) * cm.gap}px`;
            chestPreviewEl.style.display = "none";
            chestDropGrid.appendChild(chestPreviewEl);
          }

          ghostEl = tile.cloneNode(true);
          ghostEl.classList.remove("dragging-origin");
          ghostEl.classList.add("grid-drag-ghost");
          ghostEl.style.width = `${tileW}px`;
          ghostEl.style.height = `${tileH}px`;
          ghostEl.style.pointerEvents = "none";
          (vpEl || container).appendChild(ghostEl);

          if (canEquip && paperdollPane) {
            const matchSlot = paperdollPane.querySelector(`[data-slot-key="${item.slot}"]`);
            if (matchSlot) matchSlot.classList.add("drop-ready");
          }
        };

        const updateDragVisual = (cx, cy) => {
          if (ghostEl) {
            const vpLoc = clientToLocal(vpEl || container, cx, cy);
            ghostEl.style.left = `${vpLoc.x - grabOffsetX}px`;
            ghostEl.style.top = `${vpLoc.y - grabOffsetY}px`;
          }

          clearSlotHighlights();
          if (canEquip && paperdollPane) {
            const matchSlot = paperdollPane.querySelector(`[data-slot-key="${item.slot}"]`);
            if (matchSlot) matchSlot.classList.add("drop-ready");
          }

          dropZoneMode = "none";
          hoveredEquipSlotEl = null;

          // 1. 장비창 슬롯/캐릭터 중앙으로 드래그 (장착)
          if (canEquip && paperdollPane && isPointInsideEl(paperdollPane, cx, cy)) {
            if (previewEl) previewEl.style.display = "none";
            const slots = paperdollPane.querySelectorAll("[data-slot-key]");
            let hitSlot = null;
            slots.forEach((sEl) => {
              if (isPointInsideEl(sEl, cx, cy)) hitSlot = sEl;
            });
            const centerEl = paperdollPane.querySelector(".paperdoll-center");

            if (hitSlot) {
              hoveredEquipSlotEl = hitSlot;
              if (hitSlot.dataset.slotKey === item.slot) {
                hitSlot.classList.add("drop-valid");
                dropZoneMode = "equip";
              } else {
                hitSlot.classList.add("drop-invalid");
                dropZoneMode = "equip-invalid";
              }
            } else if (centerEl && isPointInsideEl(centerEl, cx, cy)) {
              centerEl.classList.add("drop-valid");
              dropZoneMode = "equip";
            }
            return;
          }

          // 2. 상자/전리품 왼쪽 격자로 드래그 (놓을 칸 실시간 초록/빨강 표시)
          if (chestDropGrid && isPointInsideEl(chestDropGrid, cx, cy)) {
            if (previewEl) previewEl.style.display = "none";
            chestDropGrid.classList.add("drop-zone-hover");
            dropZoneMode = "chest";

            if (opts.chestDropMeta) {
              const cm = opts.chestDropMeta;
              const loc = clientToLocal(chestDropGrid, cx, cy);
              const cTileW = sz.w * cm.cell + (sz.w - 1) * cm.gap;
              const cTileH = sz.h * cm.cell + (sz.h - 1) * cm.gap;
              const gxFloat = (loc.x - cTileW / 2) / (cm.cell + cm.gap);
              const gyFloat = (loc.y - cTileH / 2) / (cm.cell + cm.gap);
              chestTargetX = Utils.clamp(Math.round(gxFloat), 0, Math.max(0, cm.cols - sz.w));
              chestTargetY = Utils.clamp(Math.round(gyFloat), 0, Math.max(0, cm.rows - sz.h));
              chestTargetValid = Systems.Combat.canPlaceInChestContainer
                ? Systems.Combat.canPlaceInChestContainer(cm.chestId, sz.w, sz.h, chestTargetX, chestTargetY)
                : true;
              if (chestPreviewEl) {
                chestPreviewEl.style.display = "block";
                chestPreviewEl.style.left = `${chestTargetX * (cm.cell + cm.gap)}px`;
                chestPreviewEl.style.top = `${chestTargetY * (cm.cell + cm.gap)}px`;
                chestPreviewEl.classList.toggle("valid", chestTargetValid);
                chestPreviewEl.classList.toggle("invalid", !chestTargetValid);
              }
            }
            return;
          }

          if (chestPreviewEl) chestPreviewEl.style.display = "none";

          // 3. 가방 격자 내부 이동
          if (isPointInsideEl(container, cx, cy)) {
            dropZoneMode = "grid";
            const loc = clientToLocal(container, cx, cy);
            const gxFloat = (loc.x - grabOffsetX) / (cell + gap);
            const gyFloat = (loc.y - grabOffsetY) / (cell + gap);
            const maxCol = Math.max(0, dims.cols - sz.w);
            const maxRow = Math.max(0, dims.rows - sz.h);
            targetX = Utils.clamp(Math.round(gxFloat), 0, maxCol);
            targetY = Utils.clamp(Math.round(gyFloat), 0, maxRow);
            targetValid = Systems.CharacterAdapter.canPlaceLoot
              ? Systems.CharacterAdapter.canPlaceLoot(uid, targetX, targetY)
              : true;

            if (previewEl) {
              previewEl.style.display = "block";
              previewEl.style.left = `${targetX * (cell + gap)}px`;
              previewEl.style.top = `${targetY * (cell + gap)}px`;
              previewEl.classList.toggle("valid", targetValid);
              previewEl.classList.toggle("invalid", !targetValid);
            }
            return;
          }

          if (previewEl) previewEl.style.display = "none";
        };

        const onMove = (ev) => {
          if (ev.pointerId !== pointerId) return;
          if (!dragStarted) {
            if (!opts.draggable) return;
            if (Math.hypot(ev.clientX - startClientX, ev.clientY - startClientY) < DRAG_START_THRESHOLD) return;
            beginDrag();
          }
          ev.preventDefault();
          updateDragVisual(ev.clientX, ev.clientY);
        };

        const cleanup = () => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onEnd);
          window.removeEventListener("pointercancel", onCancel);
          clearSlotHighlights();
          tile.classList.remove("dragging-origin");
          if (ghostEl && ghostEl.parentNode) ghostEl.parentNode.removeChild(ghostEl);
          if (previewEl && previewEl.parentNode) previewEl.parentNode.removeChild(previewEl);
          if (chestPreviewEl && chestPreviewEl.parentNode) chestPreviewEl.parentNode.removeChild(chestPreviewEl);
          isDraggingGridItem = false;
          isPointerDownOnGrid = false;
        };

        const onEnd = (ev) => {
          if (ev.pointerId !== pointerId) return;
          const wasDrag = dragStarted;
          const mode = dropZoneMode;
          const travel = Math.hypot(ev.clientX - startClientX, ev.clientY - startClientY);
          const elapsed = performance.now() - downTime;
          cleanup();

          const treatAsTap = !wasDrag || (mode === "grid" && targetX === origX && targetY === origY && travel < 20 && elapsed < 260);
          if (treatAsTap) {
            if (opts.onItemClick) opts.onItemClick(item);
            return;
          }

          if (mode === "equip") {
            if (opts.onDropToEquip) opts.onDropToEquip(item);
          } else if (mode === "equip-invalid") {
            Systems.Audio.playHurt();
            const needName = (Config.SLOT_NAMES && Config.SLOT_NAMES[item.slot]) || item.slot;
            setInvFeedback(`${needName} 슬롯에만 장착할 수 있습니다.`, "error");
          } else if (mode === "chest") {
            if (opts.chestDropMeta) {
              if (chestTargetValid && opts.onDropToChest) {
                opts.onDropToChest(item, chestTargetX, chestTargetY);
              } else {
                Systems.Audio.playHurt();
              }
            } else if (opts.onDropToChest) {
              opts.onDropToChest(item);
            }
          } else if (mode === "grid") {
            if (targetX !== origX || targetY !== origY) {
              const mv = Systems.CharacterAdapter.moveLoot ? Systems.CharacterAdapter.moveLoot(uid, targetX, targetY) : { ok: false };
              if (mv && mv.ok) {
                Systems.Audio.playHit();
                if (opts.onMoved) opts.onMoved(true, item);
              } else {
                Systems.Audio.playHurt();
                if (opts.onMoved) opts.onMoved(false, item);
              }
            }
          }
        };

        const onCancel = (ev) => {
          if (ev.pointerId !== pointerId) return;
          cleanup();
        };

        window.addEventListener("pointermove", onMove, { passive: false });
        window.addEventListener("pointerup", onEnd);
        window.addEventListener("pointercancel", onCancel);
      });
    });
  }

  // 장착 슬롯 -> 가방 격자 드래그 해제 + 짧은 클릭 상세정보 바인딩
  function bindPaperdollSlotInteraction(paperdollPane, eqMap, bagGridEl, bagPaneEl, bagCell, bagGap) {
    const vpEl = document.getElementById("game-viewport");
    const dims = Systems.Storage.getGridDims ? Systems.Storage.getGridDims() : { cols: 8, rows: 5 };

    paperdollPane.querySelectorAll("[data-inspect-equip]").forEach((slotEl) => {
      const slotKey = slotEl.dataset.inspectEquip;
      const item = eqMap[slotKey];
      if (!item) return;

      slotEl.addEventListener("click", (e) => e.stopPropagation());
      slotEl.addEventListener("pointerdown", (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        e.stopPropagation();

        const pointerId = e.pointerId;
        const downTime = performance.now();
        const startClientX = e.clientX;
        const startClientY = e.clientY;
        const sz = Data.Items.getItemGridSize(item);
        const tileW = sz.w * bagCell + (sz.w - 1) * bagGap;
        const tileH = sz.h * bagCell + (sz.h - 1) * bagGap;
        const rInfo = Config.RARITIES[item.rarity] || Config.RARITIES.common;
        const iconSrc = Data.Items.getItemIconSrc(item);

        let dragStarted = false;
        let ghostEl = null;
        let previewEl = null;
        let dropMode = "none"; // "grid" | "pane" | "none"
        let targetX = 0;
        let targetY = 0;
        let targetValid = false;

        const beginDrag = () => {
          dragStarted = true;
          isDraggingGridItem = true;
          closeItemDetail();
          slotEl.classList.add("dragging-origin");

          if (bagGridEl) {
            previewEl = document.createElement("div");
            previewEl.className = "grid-drop-preview valid";
            previewEl.style.width = `${tileW}px`;
            previewEl.style.height = `${tileH}px`;
            previewEl.style.display = "none";
            bagGridEl.appendChild(previewEl);
          }

          ghostEl = document.createElement("div");
          ghostEl.className = `grid-item-tile rarity-${item.rarity} grid-drag-ghost`;
          ghostEl.style.width = `${tileW}px`;
          ghostEl.style.height = `${tileH}px`;
          ghostEl.style.borderColor = rInfo.color;
          ghostEl.style.background = `linear-gradient(180deg, ${rInfo.color}28 0%, rgba(16,13,26,0.96) 100%)`;
          ghostEl.style.pointerEvents = "none";
          ghostEl.innerHTML = `<img class="tile-png-img" src="${iconSrc}" alt="${item.name}" draggable="false" />`;
          (vpEl || document.body).appendChild(ghostEl);
        };

        const updateDragVisual = (cx, cy) => {
          if (ghostEl) {
            const vpLoc = clientToLocal(vpEl || document.body, cx, cy);
            ghostEl.style.left = `${vpLoc.x - tileW / 2}px`;
            ghostEl.style.top = `${vpLoc.y - tileH / 2}px`;
          }

          if (bagPaneEl) bagPaneEl.classList.remove("drop-zone-hover");
          dropMode = "none";

          if (bagGridEl && isPointInsideEl(bagGridEl, cx, cy)) {
            dropMode = "grid";
            const loc = clientToLocal(bagGridEl, cx, cy);
            const gxFloat = (loc.x - tileW / 2) / (bagCell + bagGap);
            const gyFloat = (loc.y - tileH / 2) / (bagCell + bagGap);
            const maxCol = Math.max(0, dims.cols - sz.w);
            const maxRow = Math.max(0, dims.rows - sz.h);
            targetX = Utils.clamp(Math.round(gxFloat), 0, maxCol);
            targetY = Utils.clamp(Math.round(gyFloat), 0, maxRow);
            targetValid = Systems.CharacterAdapter.canPlaceItemAt
              ? Systems.CharacterAdapter.canPlaceItemAt(item, targetX, targetY)
              : false;

            if (previewEl) {
              previewEl.style.display = "block";
              previewEl.style.left = `${targetX * (bagCell + bagGap)}px`;
              previewEl.style.top = `${targetY * (bagCell + bagGap)}px`;
              previewEl.classList.toggle("valid", targetValid);
              previewEl.classList.toggle("invalid", !targetValid);
            }
          } else if (bagPaneEl && isPointInsideEl(bagPaneEl, cx, cy)) {
            dropMode = "pane";
            bagPaneEl.classList.add("drop-zone-hover");
            if (previewEl) previewEl.style.display = "none";
          } else {
            if (previewEl) previewEl.style.display = "none";
          }
        };

        const onMove = (ev) => {
          if (ev.pointerId !== pointerId) return;
          if (!dragStarted) {
            if (Math.hypot(ev.clientX - startClientX, ev.clientY - startClientY) < DRAG_START_THRESHOLD) return;
            beginDrag();
          }
          ev.preventDefault();
          updateDragVisual(ev.clientX, ev.clientY);
        };

        const cleanup = () => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onEnd);
          window.removeEventListener("pointercancel", onCancel);
          slotEl.classList.remove("dragging-origin");
          if (bagPaneEl) bagPaneEl.classList.remove("drop-zone-hover");
          if (ghostEl && ghostEl.parentNode) ghostEl.parentNode.removeChild(ghostEl);
          if (previewEl && previewEl.parentNode) previewEl.parentNode.removeChild(previewEl);
          isDraggingGridItem = false;
        };

        const onEnd = (ev) => {
          if (ev.pointerId !== pointerId) return;
          const wasDrag = dragStarted;
          const mode = dropMode;
          const travel = Math.hypot(ev.clientX - startClientX, ev.clientY - startClientY);
          const elapsed = performance.now() - downTime;
          cleanup();

          if (!wasDrag || (mode === "none" && travel < 20 && elapsed < 260)) {
            openItemDetail({ source: "equipped", slotKey, item });
            return;
          }

          if (mode === "grid") {
            const res = Systems.CharacterAdapter.unequipSlot(slotKey, targetX, targetY);
            if (res && res.ok) {
              Systems.Audio.playHit();
              Systems.Combat.syncHeroStatsFromStorage();
              setInvFeedback(`${res.item.name}을(를) 가방으로 뺐습니다.`, "info");
              renderInventoryModal();
              renderLobby();
            } else {
              Systems.Audio.playHurt();
              setInvFeedback((res && res.reason) || "해당 칸이 겹쳐 해제할 수 없습니다.", "error");
            }
          } else if (mode === "pane") {
            const res = Systems.CharacterAdapter.unequipSlot(slotKey);
            if (res && res.ok) {
              Systems.Audio.playHit();
              Systems.Combat.syncHeroStatsFromStorage();
              setInvFeedback(`${res.item.name}을(를) 가방으로 뺐습니다.`, "info");
              renderInventoryModal();
              renderLobby();
            } else {
              Systems.Audio.playHurt();
              setInvFeedback((res && res.reason) || "가방에 빈 공간이 부족합니다!", "error");
            }
          }
        };

        const onCancel = (ev) => {
          if (ev.pointerId !== pointerId) return;
          cleanup();
        };

        window.addEventListener("pointermove", onMove, { passive: false });
        window.addEventListener("pointerup", onEnd);
        window.addEventListener("pointercancel", onCancel);
      });
    });
  }

  // 공용 8x5 격자형 가방 렌더러
  function renderSpatialBagGrid(container, bagItems, opts = {}) {
    if (!container) return;
    const dims = Systems.Storage.getGridDims ? Systems.Storage.getGridDims() : { cols: 8, rows: 5 };
    const cell = opts.cellSize || 38;
    const gap = opts.gap || 3;

    const totalW = dims.cols * cell + (dims.cols - 1) * gap;
    const totalH = dims.rows * cell + (dims.rows - 1) * gap;
    container.style.width = `${totalW}px`;
    container.style.height = `${totalH}px`;

    let htmlStr = "";
    for (let y = 0; y < dims.rows; y++) {
      for (let x = 0; x < dims.cols; x++) {
        const left = x * (cell + gap);
        const top = y * (cell + gap);
        htmlStr += `<div class="grid-bg-cell" style="left:${left}px;top:${top}px;width:${cell}px;height:${cell}px;"></div>`;
      }
    }

    (bagItems || []).forEach((item) => {
      if (!item) return;
      const sz = Data.Items.getItemGridSize(item);
      const gx = typeof item.gridX === "number" ? item.gridX : 0;
      const gy = typeof item.gridY === "number" ? item.gridY : 0;
      const left = gx * (cell + gap);
      const top = gy * (cell + gap);
      const width = sz.w * cell + (sz.w - 1) * gap;
      const height = sz.h * cell + (sz.h - 1) * gap;
      const isGold = Data.Items.isGoldItem(item);
      const rInfo = isGold
        ? { color: "#f4c96b" }
        : (Config.RARITIES[item.rarity] || Config.RARITIES.common);
      const iconSrc = Data.Items.getItemIconSrc(item);
      const showLabel = isGold || sz.w >= 2 || sz.h >= 2;
      const shortName = isGold
        ? `${item.amount || 0}G`
        : (item.name.length > 6 ? item.name.slice(0, 6) + "…" : item.name);

      htmlStr += `
        <div class="grid-item-tile rarity-${item.rarity} ${isGold ? "is-gold-tile" : ""}"
          data-grid-uid="${item.uid}"
          style="left:${left}px;top:${top}px;width:${width}px;height:${height}px;border-color:${rInfo.color};background:linear-gradient(180deg, ${rInfo.color}28 0%, rgba(16,13,26,0.96) 100%);">
          <img class="tile-png-img" src="${iconSrc}" alt="${item.name}" draggable="false" />
          ${showLabel ? `<span class="tile-name" style="color:${isGold ? "#ffe078" : rInfo.color}">${shortName}</span>` : ""}
        </div>
      `;
    });

    container.innerHTML = htmlStr;
    bindSpatialGridInteraction(container, bagItems, dims, cell, gap, opts);
  }

  // 왼쪽 상자/바닥 전리품 6x5 격자 렌더러
  function renderChestLootGrid(container, ch, rev, quickPotionsFull) {
    if (!container || !ch) return;
    const cols = ch.gridCols || (Config.INVENTORY && Config.INVENTORY.CHEST_COLS) || 6;
    const rows = ch.gridRows || (Config.INVENTORY && Config.INVENTORY.CHEST_ROWS) || 5;
    const cell = 33;
    const gap = 3;

    const totalW = cols * cell + (cols - 1) * gap;
    const totalH = rows * cell + (rows - 1) * gap;
    container.style.width = `${totalW}px`;
    container.style.height = `${totalH}px`;

    let htmlStr = "";
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const left = x * (cell + gap);
        const top = y * (cell + gap);
        htmlStr += `<div class="grid-bg-cell" style="left:${left}px;top:${top}px;width:${cell}px;height:${cell}px;"></div>`;
      }
    }

    (ch.lootItems || []).forEach((entry) => {
      const w = entry.gridW || 1;
      const h = entry.gridH || 1;
      const gx = typeof entry.gridX === "number" ? entry.gridX : 0;
      const gy = typeof entry.gridY === "number" ? entry.gridY : 0;
      const left = gx * (cell + gap);
      const top = gy * (cell + gap);
      const width = w * cell + (w - 1) * gap;
      const height = h * cell + (h - 1) * gap;

      if (!entry.revealed) {
        const isSearching = !!(rev && rev.lootId === entry.id);
        if (isSearching) {
          const pct = Math.min(100, (rev.progress || 0) * 100).toFixed(1);
          htmlStr += `
            <div class="grid-item-tile chest-mystery-tile is-searching"
              data-chest-loot-id="${entry.id}"
              style="left:${left}px;top:${top}px;width:${width}px;height:${height}px;">
              <span class="mystery-q">?</span>
              <div class="tile-reveal-track">
                <div class="tile-reveal-fill" data-rev-fill="${entry.id}" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        } else {
          htmlStr += `
            <div class="grid-item-tile chest-mystery-tile is-queued"
              data-chest-loot-id="${entry.id}"
              style="left:${left}px;top:${top}px;width:${width}px;height:${height}px;">
              <span class="mystery-q">?</span>
            </div>
          `;
        }
        return;
      }

      const rInfo = Config.RARITIES[entry.rarity] || Config.RARITIES.common;
      const iconSrc = Data.Items.getItemIconSrc(entry);
      let blockedSpace = false;
      if (entry.kind === "item") {
        blockedSpace = !Systems.CharacterAdapter.canFitLoot(entry.item);
      } else if (entry.kind === "gold") {
        blockedSpace = !Systems.CharacterAdapter.canFitGold(entry.amount).ok;
      } else if (entry.kind === "potion" && quickPotionsFull) {
        blockedSpace = !Systems.CharacterAdapter.canFitLoot({ slot: "consumable", gridW: 1, gridH: 1 });
      }
      const showLabel = w >= 2 || h >= 2;
      const shortName = entry.kind === "gold"
        ? `${entry.amount}G`
        : (entry.name.length > 6 ? entry.name.slice(0, 6) + "…" : entry.name);

      htmlStr += `
        <div class="grid-item-tile rarity-${entry.rarity} ${blockedSpace ? "cant-fit" : ""}"
          data-chest-loot-id="${entry.id}"
          style="left:${left}px;top:${top}px;width:${width}px;height:${height}px;border-color:${rInfo.color};background:linear-gradient(180deg, ${rInfo.color}28 0%, rgba(16,13,26,0.96) 100%);">
          ${blockedSpace ? `<span class="tile-nofit-tag">부족</span>` : ""}
          <img class="tile-png-img" src="${iconSrc}" alt="${entry.name}" draggable="false" />
          ${(showLabel || entry.kind === "gold") ? `<span class="tile-name" style="color:${entry.kind === "gold" ? "#ffe078" : rInfo.color}">${shortName}</span>` : ""}
        </div>
      `;
    });

    container.innerHTML = htmlStr;

    bindChestLootGridInteraction(container, ch, el["chest-bag-grid"], {
      chestCols: cols,
      chestRows: rows,
      cell,
      gap,
      quickPotionsFull
    });
  }

  // 왼쪽 상자/전리품 격자 -> 오른쪽 가방 격자 드래그 이동 (+ 놓을 칸 실시간 표시 + 짧은 클릭 상세정보)
  function bindChestLootGridInteraction(chestGridEl, ch, bagGridEl, cfg) {
    const vpEl = document.getElementById("game-viewport");
    const bagDims = Systems.Storage.getGridDims ? Systems.Storage.getGridDims() : { cols: 8, rows: 5 };
    const cell = cfg.cell || 33;
    const gap = cfg.gap || 3;

    chestGridEl.querySelectorAll("[data-chest-loot-id]").forEach((tile) => {
      const lootId = tile.dataset.chestLootId;
      const entry = (ch.lootItems || []).find((it) => it && it.id === lootId);
      if (!entry || !entry.revealed) {
        tile.addEventListener("pointerdown", (e) => e.stopPropagation());
        return;
      }

      tile.addEventListener("click", (e) => e.stopPropagation());
      tile.addEventListener("pointerdown", (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        e.stopPropagation();
        isPointerDownOnGrid = true;

        const pointerId = e.pointerId;
        const downTime = performance.now();
        const startClientX = e.clientX;
        const startClientY = e.clientY;
        const startLoc = clientToLocal(chestGridEl, startClientX, startClientY);
        const origX = typeof entry.gridX === "number" ? entry.gridX : 0;
        const origY = typeof entry.gridY === "number" ? entry.gridY : 0;
        const w = entry.gridW || 1;
        const h = entry.gridH || 1;
        const origLeft = origX * (cell + gap);
        const origTop = origY * (cell + gap);
        const tileW = w * cell + (w - 1) * gap;
        const tileH = h * cell + (h - 1) * gap;
        const grabOffsetX = Utils.clamp(startLoc.x - origLeft, 6, Math.max(6, tileW - 6));
        const grabOffsetY = Utils.clamp(startLoc.y - origTop, 6, Math.max(6, tileH - 6));

        let dragStarted = false;
        let ghostEl = null;
        let bagPreviewEl = null;
        let chestPreviewEl = null;
        let dropMode = "none"; // "bag" | "chest" | "none"
        let bagTargetX = 0;
        let bagTargetY = 0;
        let bagTargetValid = false;
        let chestTargetX = origX;
        let chestTargetY = origY;
        let chestTargetValid = true;

        const beginDrag = () => {
          dragStarted = true;
          isDraggingGridItem = true;
          closeItemDetail();
          tile.classList.add("dragging-origin");

          if (bagGridEl) {
            bagPreviewEl = document.createElement("div");
            bagPreviewEl.className = "grid-drop-preview valid";
            bagPreviewEl.style.width = `${tileW}px`;
            bagPreviewEl.style.height = `${tileH}px`;
            bagPreviewEl.style.display = "none";
            bagGridEl.appendChild(bagPreviewEl);
          }

          chestPreviewEl = document.createElement("div");
          chestPreviewEl.className = "grid-drop-preview valid";
          chestPreviewEl.style.width = `${tileW}px`;
          chestPreviewEl.style.height = `${tileH}px`;
          chestPreviewEl.style.display = "none";
          chestGridEl.appendChild(chestPreviewEl);

          ghostEl = tile.cloneNode(true);
          ghostEl.classList.remove("dragging-origin");
          ghostEl.classList.add("grid-drag-ghost");
          ghostEl.style.width = `${tileW}px`;
          ghostEl.style.height = `${tileH}px`;
          ghostEl.style.pointerEvents = "none";
          (vpEl || chestGridEl).appendChild(ghostEl);
        };

        const updateDragVisual = (cx, cy) => {
          if (ghostEl) {
            const vpLoc = clientToLocal(vpEl || chestGridEl, cx, cy);
            ghostEl.style.left = `${vpLoc.x - grabOffsetX}px`;
            ghostEl.style.top = `${vpLoc.y - grabOffsetY}px`;
          }

          if (bagGridEl) bagGridEl.classList.remove("drop-zone-hover");
          dropMode = "none";

          // 1. 오른쪽 가방 격자 위에 올려놓기 (놓을 칸 초록/빨강 미리보기)
          if (bagGridEl && isPointInsideEl(bagGridEl, cx, cy)) {
            if (chestPreviewEl) chestPreviewEl.style.display = "none";
            bagGridEl.classList.add("drop-zone-hover");
            dropMode = "bag";

            const loc = clientToLocal(bagGridEl, cx, cy);
            const gxFloat = (loc.x - grabOffsetX) / (cell + gap);
            const gyFloat = (loc.y - grabOffsetY) / (cell + gap);
            bagTargetX = Utils.clamp(Math.round(gxFloat), 0, Math.max(0, bagDims.cols - w));
            bagTargetY = Utils.clamp(Math.round(gyFloat), 0, Math.max(0, bagDims.rows - h));

            if (entry.kind === "gold") {
              bagTargetValid = Systems.CharacterAdapter.canPlaceGoldAt
                ? Systems.CharacterAdapter.canPlaceGoldAt(bagTargetX, bagTargetY)
                : true;
            } else if (entry.kind === "potion") {
              const probe = { slot: "consumable", gridW: 1, gridH: 1 };
              bagTargetValid = !cfg.quickPotionsFull || (Systems.CharacterAdapter.canPlaceItemAt
                ? Systems.CharacterAdapter.canPlaceItemAt(probe, bagTargetX, bagTargetY)
                : true);
            } else {
              bagTargetValid = Systems.CharacterAdapter.canPlaceItemAt
                ? Systems.CharacterAdapter.canPlaceItemAt(entry.item, bagTargetX, bagTargetY)
                : false;
            }

            if (bagPreviewEl) {
              bagPreviewEl.style.display = "block";
              bagPreviewEl.style.left = `${bagTargetX * (cell + gap)}px`;
              bagPreviewEl.style.top = `${bagTargetY * (cell + gap)}px`;
              bagPreviewEl.classList.toggle("valid", bagTargetValid);
              bagPreviewEl.classList.toggle("invalid", !bagTargetValid);
            }
            return;
          }

          if (bagPreviewEl) bagPreviewEl.style.display = "none";

          // 2. 왼쪽 상자/전리품 격자 내부 이동
          if (isPointInsideEl(chestGridEl, cx, cy)) {
            dropMode = "chest";
            const loc = clientToLocal(chestGridEl, cx, cy);
            const gxFloat = (loc.x - grabOffsetX) / (cell + gap);
            const gyFloat = (loc.y - grabOffsetY) / (cell + gap);
            chestTargetX = Utils.clamp(Math.round(gxFloat), 0, Math.max(0, cfg.chestCols - w));
            chestTargetY = Utils.clamp(Math.round(gyFloat), 0, Math.max(0, cfg.chestRows - h));
            chestTargetValid = Systems.Combat.canPlaceInChestContainer
              ? Systems.Combat.canPlaceInChestContainer(ch.id, w, h, chestTargetX, chestTargetY, entry.id)
              : false;

            if (chestPreviewEl) {
              chestPreviewEl.style.display = "block";
              chestPreviewEl.style.left = `${chestTargetX * (cell + gap)}px`;
              chestPreviewEl.style.top = `${chestTargetY * (cell + gap)}px`;
              chestPreviewEl.classList.toggle("valid", chestTargetValid);
              chestPreviewEl.classList.toggle("invalid", !chestTargetValid);
            }
            return;
          }

          if (chestPreviewEl) chestPreviewEl.style.display = "none";
        };

        const onMove = (ev) => {
          if (ev.pointerId !== pointerId) return;
          if (!dragStarted) {
            if (Math.hypot(ev.clientX - startClientX, ev.clientY - startClientY) < DRAG_START_THRESHOLD) return;
            beginDrag();
          }
          ev.preventDefault();
          updateDragVisual(ev.clientX, ev.clientY);
        };

        const cleanup = () => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onEnd);
          window.removeEventListener("pointercancel", onCancel);
          tile.classList.remove("dragging-origin");
          if (bagGridEl) bagGridEl.classList.remove("drop-zone-hover");
          if (ghostEl && ghostEl.parentNode) ghostEl.parentNode.removeChild(ghostEl);
          if (bagPreviewEl && bagPreviewEl.parentNode) bagPreviewEl.parentNode.removeChild(bagPreviewEl);
          if (chestPreviewEl && chestPreviewEl.parentNode) chestPreviewEl.parentNode.removeChild(chestPreviewEl);
          isDraggingGridItem = false;
          isPointerDownOnGrid = false;
        };

        const onEnd = (ev) => {
          if (ev.pointerId !== pointerId) return;
          const wasDrag = dragStarted;
          const mode = dropMode;
          const travel = Math.hypot(ev.clientX - startClientX, ev.clientY - startClientY);
          const elapsed = performance.now() - downTime;
          cleanup();

          const treatAsTap = !wasDrag || (mode === "chest" && chestTargetX === origX && chestTargetY === origY && travel < 20 && elapsed < 260);
          if (treatAsTap) {
            // 골드 전리품은 누르면 즉시 가방(500G 스택)에 획득!
            if (entry.kind === "gold") {
              lastChestLootTap = { chestId: null, lootId: null, time: 0, x: 0, y: 0 };
              quickTakeChestItem(ch.id, entry.id);
              return;
            }

            // 두 번 누르면(더블클릭) 즉시 인벤토리로 넣기 (공간 부족 시 알림 표시)
            const now = performance.now();
            const isDoubleTap = (
              lastChestLootTap.chestId === ch.id &&
              lastChestLootTap.lootId === entry.id &&
              (now - lastChestLootTap.time) <= 420
            );
            if (isDoubleTap) {
              lastChestLootTap = { chestId: null, lootId: null, time: 0, x: 0, y: 0 };
              closeItemDetail();
              quickTakeChestItem(ch.id, entry.id);
              return;
            }

            // 첫 번째 클릭: 상세정보 즉시 표시 + 더블클릭 대기 기록
            lastChestLootTap = {
              chestId: ch.id,
              lootId: entry.id,
              time: now,
              x: ev.clientX,
              y: ev.clientY
            };
            openItemDetail({
              source: "chest",
              chestId: ch.id,
              entry,
              item: entry.kind === "item" ? entry.item : null
            });
            return;
          }

          if (mode === "bag") {
            if (bagTargetValid) {
              const res = Systems.Combat.takeChestLoot(ch.id, entry.id, bagTargetX, bagTargetY);
              if (res && res.partial && res.remaining > 0) {
                showChestSpaceToast(`가방 공간 부족! ${Utils.formatNumber(res.remaining)}G가 남았습니다`, true);
              }
              lastChestRenderKey = "";
              updateHUD();
            } else {
              Systems.Audio.playHurt();
              showChestSpaceToast(`가방 공간이 부족합니다! (${w}×${h} 칸 필요)`, true);
            }
          } else if (mode === "chest") {
            if (chestTargetX !== origX || chestTargetY !== origY) {
              const mv = Systems.Combat.moveChestLootEntry
                ? Systems.Combat.moveChestLootEntry(ch.id, entry.id, chestTargetX, chestTargetY)
                : { ok: false };
              if (mv && mv.ok) {
                Systems.Audio.playHit();
                lastChestRenderKey = "";
                updateChestLootPanel();
              } else {
                Systems.Audio.playHurt();
              }
            }
          }
        };

        const onCancel = (ev) => {
          if (ev.pointerId !== pointerId) return;
          cleanup();
        };

        window.addEventListener("pointermove", onMove, { passive: false });
        window.addEventListener("pointerup", onEnd);
        window.addEventListener("pointercancel", onCancel);
      });
    });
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
      if (hudCache._openBtnVis !== canShowOpenBtn) {
        hudCache._openBtnVis = canShowOpenBtn;
        openBtn.classList.toggle("hidden", !canShowOpenBtn);
      }
      if (canShowOpenBtn && el["open-chest-label"]) {
        const icoChar = nearbyCh.isGroundDrop ? "🎒" : "📦";
        const nextLabel = nearbyCh.isGroundDrop
          ? `전리품 열기 (${nearbyCh.lootItems.length})`
          : (nearbyCh.opened
            ? `${nearbyCh.tier === "boss" ? "보스 상자 열기" : "상자 열기"} (${nearbyCh.lootItems.length})`
            : (nearbyCh.tier === "boss" ? "보스 상자 열기" : "상자 열기"));
        if (hudCache._openBtnIco !== icoChar) {
          hudCache._openBtnIco = icoChar;
          const ico = el._openChestIcon || (el._openChestIcon = openBtn.querySelector(".open-chest-icon"));
          if (ico) ico.textContent = icoChar;
        }
        if (hudCache._openBtnLabel !== nextLabel) {
          hudCache._openBtnLabel = nextLabel;
          el["open-chest-label"].textContent = nextLabel;
        }
      }
    }

    if (!isPanelOpen) {
      if (!panel.classList.contains("hidden")) {
        panel.classList.add("hidden");
        lastChestRenderKey = "";
        closeItemDetail();
      }
      return;
    }

    panel.classList.remove("hidden");

    const rev = Systems.Combat.getActiveRevealState ? Systems.Combat.getActiveRevealState() : null;

    // 확인된 골드가 있으면 상단 '골드 획득' 버튼 표시
    if (el["btn-chest-take-gold"]) {
      const revealedGold = (ch.lootItems || []).reduce((sum, it) => (
        it && it.revealed && it.kind === "gold" ? sum + (it.amount || 0) : sum
      ), 0);
      el["btn-chest-take-gold"].classList.toggle("hidden", revealedGold <= 0);
      if (revealedGold > 0) {
        el["btn-chest-take-gold"].textContent = `💰 골드 획득 (+${Utils.formatNumber(revealedGold)}G)`;
      }
    }

    if (isDraggingGridItem || isPointerDownOnGrid) {
      if (rev && el["chest-loot-grid"]) {
        const fill = el["chest-loot-grid"].querySelector(`[data-rev-fill="${rev.lootId}"]`);
        if (fill) fill.style.width = `${Math.min(100, rev.progress * 100).toFixed(1)}%`;
      }
      return;
    }

    const cap = Systems.CharacterAdapter.getInventoryCapacity();
    const bagItems = Systems.CharacterAdapter.getInventory ? Systems.CharacterAdapter.getInventory() : [];
    const eqMap = Systems.CharacterAdapter.getEquipment ? Systems.CharacterAdapter.getEquipment() : {};
    const p = Systems.PlayerManager.getLocalPlayer();
    const quickPotionsFull = !!(p && p.potions >= Config.POTION_CHARGES);

    if (el["chest-loot-title"]) {
      if (ch.isGroundDrop) {
        el["chest-loot-title"].textContent = `🎒 바닥 전리품 (${ch.lootItems.length})`;
      } else {
        el["chest-loot-title"].textContent = ch.tier === "boss"
          ? `👑 보스 상자 (${ch.lootItems.length})`
          : `📦 보물상자 (${ch.lootItems.length})`;
      }
    }

    const leftHeadSpan = panel.querySelector(".chest-col-left .chest-col-head span");
    if (leftHeadSpan) {
      leftHeadSpan.textContent = ch.isGroundDrop ? "🎒 바닥 전리품" : "📦 상자 전리품";
    }

    if (el["chest-bag-badge"]) {
      el["chest-bag-badge"].textContent = cap.full
        ? `🎒 가방 ${cap.used}/${cap.max} (가득 참)`
        : `🎒 가방 ${cap.used}/${cap.max}`;
      el["chest-bag-badge"].classList.toggle("is-full", cap.full);
    }

    const eqSig = (Systems.Storage.getEquipSlotKeys ? Systems.Storage.getEquipSlotKeys() : [])
      .map((k) => eqMap[k] ? eqMap[k].uid : "-").join(",");
    const fitSig = ch.lootItems.map((entry) => {
      if (!entry.revealed) return "?";
      if (entry.kind === "item") return Systems.CharacterAdapter.canFitLoot(entry.item) ? "1" : "0";
      if (entry.kind === "gold") return Systems.CharacterAdapter.canFitGold(entry.amount).ok ? "1" : "0";
      if (entry.kind === "potion" && quickPotionsFull) return Systems.CharacterAdapter.canFitLoot({ slot: "consumable", gridW: 1, gridH: 1 }) ? "1" : "0";
      return "1";
    }).join("");

    const sig = [
      ch.id,
      ch.lootItems.map((it) => `${it.id}:${it.gridX},${it.gridY}:${it.revealed ? 1 : 0}:${it.amount || 0}`).join(","),
      fitSig,
      bagItems.map((it) => `${it.uid}:${it.gridX},${it.gridY}:${it.amount || 0}`).join(","),
      eqSig,
      cap.used, cap.max,
      quickPotionsFull ? 1 : 0,
      rev ? rev.lootId : ""
    ].join("|");

    if (sig !== lastChestRenderKey) {
      lastChestRenderKey = sig;

      renderChestLootGrid(el["chest-loot-grid"], ch, rev, quickPotionsFull);

      renderSpatialBagGrid(el["chest-bag-grid"], bagItems, {
        cellSize: 33,
        gap: 3,
        draggable: true,
        chestDropGridEl: el["chest-loot-grid"],
        chestDropMeta: {
          chestId: ch.id,
          cols: ch.gridCols || (Config.INVENTORY && Config.INVENTORY.CHEST_COLS) || 6,
          rows: ch.gridRows || (Config.INVENTORY && Config.INVENTORY.CHEST_ROWS) || 5,
          cell: 33,
          gap: 3
        },
        onItemClick: (item) => {
          openItemDetail({ source: "chest-bag", chestId: ch.id, item });
        },
        onMoved: () => {
          lastChestRenderKey = "";
          updateChestLootPanel();
        },
        onDropToChest: (item, tx, ty) => {
          Systems.Combat.putBagItemToChest(ch.id, item.uid, tx, ty);
          lastChestRenderKey = "";
          updateChestLootPanel();
        }
      });
    }

    if (rev && el["chest-loot-grid"]) {
      const fill = el["chest-loot-grid"].querySelector(`[data-rev-fill="${rev.lootId}"]`);
      const pct = Math.min(100, rev.progress * 100);
      if (fill) fill.style.width = `${pct.toFixed(1)}%`;
    }
  }

  // ==================== 모달 제어 ====================
  function hideAllModals() {
    closeItemDetail();
    [
      "modal-patchnotes", "modal-pause", "modal-escape",
      "modal-inventory", "modal-skills", "modal-skill-pick",
      "modal-stages", "modal-rewards", "modal-victory", "modal-gameover"
    ].forEach((id) => {
      const n = document.getElementById(id);
      if (n) n.classList.add("hidden");
    });
  }

  function isModalOpen(id) {
    const n = document.getElementById(id);
    return !!(n && !n.classList.contains("hidden"));
  }

  function isItemDetailOpen() {
    return !!(el["item-detail-overlay"] && !el["item-detail-overlay"].classList.contains("hidden"));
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
      <div>💰 가방 골드: <strong style="color:#f4c96b">+${Utils.formatNumber(Systems.CharacterAdapter.getBagGoldTotal())} G</strong></div>
      <div>📦 획득 전리품: <strong>${world.stageLoot.length}개</strong> (로비 보관함으로 이동)</div>
    `;
  }

  function renderEquipSlotHtml(slotKey, item) {
    const slotName = (Config.SLOT_NAMES && Config.SLOT_NAMES[slotKey]) || slotKey;
    const placeholderSrc = Data.Items.getSlotPlaceholderSrc(slotKey);
    if (!item) {
      return `
        <div class="pd-slot empty" data-slot-key="${slotKey}" data-equip-slot="${slotKey}" title="${slotName} (비어있음)">
          <img class="pd-empty-png" src="${placeholderSrc}" alt="${slotName}" draggable="false" />
          <span class="pd-slot-label">${slotName}</span>
        </div>
      `;
    }
    const r = Config.RARITIES[item.rarity] || Config.RARITIES.common;
    const iconSrc = Data.Items.getItemIconSrc(item);
    const shortName = item.name.length > 6 ? item.name.slice(0, 6) + "…" : item.name;
    return `
      <div class="pd-slot filled rarity-${item.rarity}" data-slot-key="${slotKey}" data-inspect-equip="${slotKey}"
        style="border-color:${r.color};background:linear-gradient(180deg, ${r.color}26 0%, rgba(16,13,28,0.96) 100%);"
        title="[${r.name}] ${item.name} · 클릭: 상세 / 끌기: 가방으로 해제">
        <img class="pd-item-png" src="${iconSrc}" alt="${item.name}" draggable="false" />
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
    const bagGoldVal = Systems.CharacterAdapter.getBagGoldTotal ? Systems.CharacterAdapter.getBagGoldTotal() : 0;
    if (el["inv-gold"]) {
      el["inv-gold"].textContent = bagGoldVal > 0
        ? `💰 ${Utils.formatNumber(save.gold)} G (+${Utils.formatNumber(bagGoldVal)}G)`
        : `💰 ${Utils.formatNumber(save.gold)} G`;
    }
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

    if (el["bag-count"]) {
      el["bag-count"].textContent = cap.full ? `${cap.used}/${cap.max} 가득 참!` : `${cap.used}/${cap.max}`;
      el["bag-count"].classList.toggle("is-full", cap.full);
    }

    // 오른쪽: 8x5 가방 격자 (즉시 드래그 이동 + 장비창으로 드래그 장착 + 클릭 상세정보)
    renderSpatialBagGrid(el["inv-bag-grid"], save.bag, {
      cellSize: 38,
      gap: 3,
      draggable: true,
      enablePaperdollDrop: true,
      onItemClick: (item) => {
        openItemDetail({ source: "inv-bag", item });
      },
      onMoved: (movedOk, item) => {
        if (movedOk) {
          setInvFeedback(`${item.name} 위치를 이동했습니다.`, "info");
        } else {
          setInvFeedback("다른 아이템과 겹쳐 원래 자리로 돌아갔습니다.", "error");
        }
        renderInventoryModal();
      },
      onDropToEquip: (item) => {
        const res = Systems.Storage.equipItem(item.uid);
        if (res && res.ok) {
          Systems.Audio.playLoot();
          Systems.Combat.syncHeroStatsFromStorage();
          setInvFeedback(`${item.name} 장착 완료!`, "success");
          renderInventoryModal();
          renderLobby();
        } else {
          Systems.Audio.playHurt();
          setInvFeedback((res && res.reason) || "교체할 가방 공간이 부족합니다!", "error");
        }
      }
    });

    // 왼쪽: 장착 슬롯 클릭(상세정보) & 가방 격자로 드래그(해제)
    const paperdollPane = document.querySelector(".inv-paperdoll-pane");
    const bagPaneEl = document.querySelector(".inv-bag-pane");
    if (paperdollPane) {
      bindPaperdollSlotInteraction(paperdollPane, eq, el["inv-bag-grid"], bagPaneEl, 38, 3);
    }

    if (el["inv-feedback-bar"]) {
      el["inv-feedback-bar"].textContent = invFeedbackMsg;
      el["inv-feedback-bar"].className = `inv-feedback-bar type-${invFeedbackType}`;
    }

    if (el["inv-bag-footer"]) {
      const potCnt = save.bag.filter((it) => Data.Items.isPotionItem(it)).length;
      const goldCnt = save.bag.filter((it) => Data.Items.isGoldItem(it)).length;
      const eqCnt = save.bag.length - potCnt - goldCnt;
      el["inv-bag-footer"].innerHTML = `
        <span class="bag-action-hint">장비 ${eqCnt} · 포션 ${potCnt} · 가방 골드 ${Utils.formatNumber(bagGoldVal)}G · 빈 칸 ${Math.max(0, cap.max - cap.used)}칸</span>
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
      <div>💰 가방 획득 골드: <strong style="color:#f4c96b">+${Utils.formatNumber(Systems.CharacterAdapter.getBagGoldTotal())} G</strong></div>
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
    updateChestLootPanel,
    syncSoundButtons,
    showBagNotif,
    showSkillNotif,
    showRoomBanner,
    hideAllModals,
    openModal,
    isModalOpen,
    isItemDetailOpen,
    closeItemDetail,
    renderInventoryModal,
    renderSkillsModal,
    openSkillPickModal,
    openStagesModal,
    openPatchNotesModal,
    showVictoryModal
  };
})();
