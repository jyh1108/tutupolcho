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
      "inv-stats-bar", "inv-gold", "equipped-grid", "bag-list", "bag-count",
      "equipped-skill-grid", "skill-codex-list",
      "skill-pick-badge", "skill-pick-title", "skill-pick-desc", "skill-pick-cards", "skill-equip-prompt",
      "stage-list", "reward-preview-body", "victory-stage-name", "victory-stats", "victory-loot",
      "patch-notes-list", "escape-stats", "chest-loot-panel", "chest-loot-title", "chest-bag-badge", "chest-loot-list", "chest-bag-list", "btn-close-chest-loot", "btn-open-chest", "open-chest-label"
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

  function updateChestLootPanel() {
    const panel = el["chest-loot-panel"];
    const openBtn = el["btn-open-chest"];
    if (!panel) return;

    const world = Systems.Combat.getWorld();
    const ch = Systems.Combat.getActiveChestObject ? Systems.Combat.getActiveChestObject() : null;
    const nearbyCh = Systems.Combat.getNearbyChestObject ? Systems.Combat.getNearbyChestObject() : null;
    const isPanelOpen = !!(world && ch && ch.opened && Array.isArray(ch.lootItems) && ch.lootItems.length > 0);
    const introFrozen = !!(world && world.intro && world.intro.active);

    // 상자 근처에 있고 패널이 닫혀 있을 때만 '상자 열기' 버튼 표시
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

    if (el["chest-loot-title"]) {
      el["chest-loot-title"].textContent = ch.tier === "boss"
        ? `👑 보스 상자 (${ch.lootItems.length})`
        : `📦 보물상자 (${ch.lootItems.length})`;
    }

    if (el["chest-bag-badge"]) {
      el["chest-bag-badge"].textContent = cap.full
        ? `내 가방 ${cap.used}/${cap.max} (가득 참)`
        : `내 가방 ${cap.used}/${cap.max}`;
      el["chest-bag-badge"].classList.toggle("is-full", cap.full);
    }

    const eqSig = ["weapon", "armor", "ring", "relic"].map((k) => eqMap[k] ? `${eqMap[k].uid}:${eqMap[k].enhance || 0}` : "-").join(",");
    const sig = [
      ch.id,
      ch.lootItems.map((it) => `${it.id}:${it.revealed ? 1 : 0}`).join(","),
      bagItems.map((it) => `${it.uid}:${it.enhance || 0}`).join(","),
      eqSig,
      cap.used, cap.max, cap.full ? 1 : 0,
      quickPotionsFull ? 1 : 0,
      rev ? rev.lootId : ""
    ].join("|");

    if (sig !== lastChestRenderKey) {
      lastChestRenderKey = sig;

      // === 왼쪽: 상자 전리품 목록 (고정 높이 슬롯, 숫자 없이 게이지만 표시) ===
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
        const needsBagSlot = entry.kind === "item" || (entry.kind === "potion" && quickPotionsFull);
        const blockedFull = needsBagSlot && cap.full;
        const cmpHtml = entry.kind === "item" ? getEquipCompareTag(entry.item) : "";

        let btnHtml = "";
        if (blockedFull) {
          btnHtml = `<button type="button" class="chest-take-btn is-full" data-take-loot="${entry.id}">가득 참</button>`;
        } else {
          btnHtml = `<button type="button" class="chest-take-btn" data-take-loot="${entry.id}">넣기</button>`;
        }

        return `
          <div class="chest-loot-row rarity-${entry.rarity}" data-loot-row="${entry.id}">
            <div class="chest-loot-row-top">
              <div class="chest-loot-meta">
                <div class="chest-loot-name" style="color:${rInfo.color}">
                  <span class="chest-grade-pill" style="background:${rInfo.color}22;border-color:${rInfo.color};color:${rInfo.color}">${rInfo.name}</span>
                  <span>${entry.icon} ${entry.name}</span>
                </div>
                <div class="chest-loot-stat">${entry.statLine} ${cmpHtml}</div>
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

      // === 오른쪽: 내 가방 (장비는 장착/빼기, 포션은 사용/빼기) ===
      if (el["chest-bag-list"]) {
        if (bagItems.length === 0) {
          el["chest-bag-list"].innerHTML = `<div class="chest-bag-empty">가방이 비어 있습니다 (0/${cap.max})<br/>왼쪽에서 확인된 전리품을 넣어보세요.</div>`;
        } else {
          el["chest-bag-list"].innerHTML = bagItems.map((item) => {
            const rInfo = Config.RARITIES[item.rarity] || Config.RARITIES.common;
            const isPot = Data.Items.isPotionItem(item);
            if (isPot) {
              return `
                <div class="chest-loot-row rarity-${item.rarity}">
                  <div class="chest-loot-row-top">
                    <div class="chest-loot-meta">
                      <div class="chest-loot-name" style="color:${rInfo.color}">
                        <span class="chest-grade-pill" style="background:${rInfo.color}22;border-color:${rInfo.color};color:${rInfo.color}">${rInfo.name}</span>
                        <span>${item.icon} ${item.name}</span>
                      </div>
                      <div class="chest-loot-stat">소모품 · HP +45% 회복</div>
                    </div>
                    <div class="chest-bag-btns">
                      <button type="button" class="chest-mini-use-btn" data-bag-use="${item.uid}">사용</button>
                      <button type="button" class="chest-mini-drop-btn" data-bag-drop="${item.uid}">빼기</button>
                    </div>
                  </div>
                </div>
              `;
            }
            const st = Data.Items.getItemStats(item);
            const cmpHtml = getEquipCompareTag(item);
            return `
              <div class="chest-loot-row rarity-${item.rarity}">
                <div class="chest-loot-row-top">
                  <div class="chest-loot-meta">
                    <div class="chest-loot-name" style="color:${rInfo.color}">
                      <span class="chest-grade-pill" style="background:${rInfo.color}22;border-color:${rInfo.color};color:${rInfo.color}">${rInfo.name}</span>
                      <span>${item.icon} ${item.name}</span>
                    </div>
                    <div class="chest-loot-stat">${Config.SLOT_NAMES[item.slot] || "장비"} · 공+${st.atk} 체+${st.hp} 방+${st.def} ${cmpHtml}</div>
                  </div>
                  <div class="chest-bag-btns">
                    <button type="button" class="chest-mini-equip-btn" data-bag-equip="${item.uid}">장착</button>
                    <button type="button" class="chest-mini-drop-btn" data-bag-drop="${item.uid}">빼기</button>
                  </div>
                </div>
              </div>
            `;
          }).join("");

          el["chest-bag-list"].querySelectorAll("[data-bag-use]").forEach((btn) => {
            btn.addEventListener("pointerdown", (e) => e.stopPropagation());
            btn.addEventListener("click", (e) => {
              e.stopPropagation();
              Systems.Combat.useBagPotion(btn.dataset.bagUse);
              updateChestLootPanel();
            });
          });

          el["chest-bag-list"].querySelectorAll("[data-bag-equip]").forEach((btn) => {
            btn.addEventListener("pointerdown", (e) => e.stopPropagation());
            btn.addEventListener("click", (e) => {
              e.stopPropagation();
              Systems.Combat.equipBagItemFromChest(btn.dataset.bagEquip);
              updateChestLootPanel();
            });
          });

          el["chest-bag-list"].querySelectorAll("[data-bag-drop]").forEach((btn) => {
            btn.addEventListener("pointerdown", (e) => e.stopPropagation());
            btn.addEventListener("click", (e) => {
              e.stopPropagation();
              Systems.Combat.putBagItemToChest(ch.id, btn.dataset.bagDrop);
              updateChestLootPanel();
            });
          });
        }
      }
    }

    // 매 프레임 탐색 게이지 바 너비만 부드럽게 갱신 (숫자 표시 없음)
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

  function renderInventoryModal() {
    showBagNotif(false);
    const save = Systems.Storage.get();
    const st = Systems.Storage.getComputedHeroStats();

    el["inv-gold"].textContent = `💰 ${Utils.formatNumber(save.gold)} G`;
    el["inv-stats-bar"].innerHTML = `
      <div class="stat-cell"><small>공격력</small><strong>${Utils.formatNumber(st.atk)}</strong></div>
      <div class="stat-cell"><small>최대 HP</small><strong>${Utils.formatNumber(st.maxHp)}</strong></div>
      <div class="stat-cell"><small>방어력</small><strong>${Utils.formatNumber(st.def)}</strong></div>
      <div class="stat-cell"><small>치명타</small><strong>${Math.round(st.critRate * 100)}%</strong></div>
    `;

    el["equipped-grid"].innerHTML = ["weapon", "armor", "ring", "relic"].map((slot) => {
      const item = save.equipped[slot];
      if (!item) return `<div class="equip-slot-card"><div class="equip-slot-top"><span>${Config.SLOT_NAMES[slot]}</span><span style="color:#7c7296">비어있음</span></div></div>`;
      const r = Config.RARITIES[item.rarity];
      const s = Data.Items.getItemStats(item);
      const cost = Data.Items.getEnhanceCost(item);
      const enh = item.enhance > 0 ? `+${item.enhance} ` : "";
      return `
        <div class="equip-slot-card rarity-${item.rarity}">
          <div class="equip-slot-top"><span style="color:${r.color}">${item.icon} ${enh}${item.name}</span></div>
          <div class="item-stat-line">공+${s.atk} · 체+${s.hp} · 방+${s.def} · 치+${Math.round(s.crit * 100)}%</div>
          <button class="upgrade-btn" data-enhance-slot="${slot}">강화 (+1) · ${Utils.formatNumber(cost)}G</button>
        </div>
      `;
    }).join("");

    el["equipped-grid"].querySelectorAll("[data-enhance-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const res = Systems.Storage.enhanceEquipped(btn.dataset.enhanceSlot);
        if (res.ok) {
          Systems.Audio.playLoot();
          Systems.Combat.syncHeroStatsFromStorage();
          renderInventoryModal();
          renderLobby();
        } else {
          btn.textContent = res.reason;
        }
      });
    });

    const cap = Systems.CharacterAdapter.getInventoryCapacity();
    el["bag-count"].textContent = cap.full ? `${cap.used}/${cap.max} 가득 참!` : `${cap.used}/${cap.max}`;
    if (save.bag.length === 0) {
      el["bag-list"].innerHTML = `<div class="modal-desc" style="text-align:center;padding:14px 0;">보유 중인 여분 장비가 없습니다.</div>`;
    } else {
      el["bag-list"].innerHTML = save.bag.map((item) => {
        const r = Config.RARITIES[item.rarity] || Config.RARITIES.common;
        if (Data.Items.isPotionItem(item)) {
          return `
            <div class="bag-item-row rarity-${item.rarity}">
              <div>
                <div style="font-size:12px;font-weight:800;color:${r.color}">[${r.name}] ${item.icon} ${item.name}</div>
                <div class="item-stat-line">소모품 · HP +45% 회복 (꺼내 쓰기)</div>
              </div>
              <button class="bag-item-btn potion-use-btn" data-use-potion-uid="${item.uid}">사용</button>
            </div>
          `;
        }
        const s = Data.Items.getItemStats(item);
        return `
          <div class="bag-item-row rarity-${item.rarity}">
            <div>
              <div style="font-size:12px;font-weight:800;color:${r.color}">[${r.name}] ${item.icon} ${item.name}</div>
              <div class="item-stat-line">${Config.SLOT_NAMES[item.slot] || "장비"} · 공+${s.atk} · 체+${s.hp} · 방+${s.def}</div>
            </div>
            <button class="bag-item-btn" data-equip-uid="${item.uid}">장착</button>
          </div>
        `;
      }).join("");

      el["bag-list"].querySelectorAll("[data-use-potion-uid]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const res = Systems.Combat.useBagPotion ? Systems.Combat.useBagPotion(btn.dataset.usePotionUid) : { ok: false };
          if (res && res.ok) {
            updateHUD();
            renderInventoryModal();
          }
        });
      });

      el["bag-list"].querySelectorAll("[data-equip-uid]").forEach((btn) => {
        btn.addEventListener("click", () => {
          Systems.Storage.equipItem(btn.dataset.equipUid);
          Systems.Audio.playLoot();
          Systems.Combat.syncHeroStatsFromStorage();
          renderInventoryModal();
          renderLobby();
        });
      });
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
