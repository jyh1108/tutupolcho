/**
 * 로비, 직업 선택, 스킬 장착/선택 카드, 장비 강화, 솔로 HUD UI 매니저
 */
window.Abyss.Systems.UI = (function () {
  const { Utils, Config, Data, Systems } = window.Abyss;

  let bannerTimer = null;
  const el = {};
  let cb = {};

  function init(callbacks) {
    cb = callbacks || {};
    const ids = [
      "lobby-screen", "game-hud",
      "lobby-lv", "lobby-exp-bar", "lobby-gold", "btn-lobby-sound", "btn-patch-notes", "patch-ver-tag", "patch-notif-dot", "patch-notes-list",
      "lobby-hero-glow", "lobby-hero-img", "lobby-class-role", "lobby-hero-name", "lobby-hero-desc",
      "lobby-stats-strip", "lobby-class-selector", "lobby-skill-slots",
      "lobby-stage-name", "lobby-stage-sub", "btn-stage-prev", "btn-stage-next",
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
      "stage-list", "reward-preview-body", "victory-stage-name", "victory-stats", "victory-loot"
    ];
    ids.forEach((id) => (el[id] = document.getElementById(id)));

    // 로비 버튼 바인딩
    document.getElementById("btn-enter-dungeon").addEventListener("click", () => {
      Systems.Audio.init();
      cb.onStartSelectedStage();
    });
    document.getElementById("btn-lobby-inv").addEventListener("click", () => cb.onOpenInventory());
    document.getElementById("btn-lobby-skills").addEventListener("click", () => cb.onOpenSkills());
    document.getElementById("btn-lobby-skills-inline").addEventListener("click", () => cb.onOpenSkills());
    document.getElementById("btn-lobby-stages").addEventListener("click", () => cb.onOpenStages());
    el["btn-patch-notes"].addEventListener("click", () => cb.onOpenPatchNotes());
    document.getElementById("btn-lobby-stage-modal").addEventListener("click", () => cb.onOpenStages());

    el["btn-stage-prev"].addEventListener("click", () => changeSelectedStage(-1));
    el["btn-stage-next"].addEventListener("click", () => changeSelectedStage(1));

    const toggleSound = () => {
      const s = Systems.Storage.get();
      s.soundEnabled = !s.soundEnabled;
      Systems.Audio.setEnabled(s.soundEnabled);
      Systems.Storage.save();
      syncSoundButtons();
    };
    el["btn-lobby-sound"].addEventListener("click", toggleSound);
    document.getElementById("btn-sound").addEventListener("click", toggleSound);

    // 인게임 HUD 버튼
    document.getElementById("btn-pause").addEventListener("click", () => cb.onTogglePause());
    document.getElementById("btn-menu").addEventListener("click", () => cb.onOpenInventory());
    document.getElementById("btn-inventory").addEventListener("click", () => cb.onOpenInventory());
    document.getElementById("btn-skills").addEventListener("click", () => cb.onOpenSkills());
    document.getElementById("btn-boss-reward-preview").addEventListener("click", () => openRewardPreviewModal());

    // 일시정지 모달
    document.getElementById("btn-resume").addEventListener("click", () => cb.onResume());
    document.getElementById("btn-pause-inv").addEventListener("click", () => cb.onOpenInventory());
    document.getElementById("btn-pause-skills").addEventListener("click", () => cb.onOpenSkills());
    document.getElementById("btn-restart-stage").addEventListener("click", () => cb.onRestartStage());
    document.getElementById("btn-return-lobby").addEventListener("click", () => cb.onReturnLobby());

    // 인벤토리 액션
    document.getElementById("btn-auto-equip").addEventListener("click", () => {
      if (Systems.Storage.autoEquipBest()) {
        Systems.Audio.playLoot();
        Systems.Combat.syncHeroStatsFromStorage();
        renderInventoryModal();
        renderLobby();
      }
    });
    document.getElementById("btn-salvage-low").addEventListener("click", () => {
      const res = Systems.Storage.salvageLowRarity();
      if (res.count > 0) {
        Systems.Audio.playLoot();
        renderInventoryModal();
        renderLobby();
      }
    });

    // 결과 모달
    document.getElementById("btn-next-stage").addEventListener("click", () => cb.onNextStage());
    document.getElementById("btn-victory-inv").addEventListener("click", () => cb.onOpenInventory());
    document.getElementById("btn-victory-lobby").addEventListener("click", () => cb.onReturnLobby());
    document.getElementById("btn-retry-stage").addEventListener("click", () => cb.onRestartStage());
    document.getElementById("btn-defeat-inv").addEventListener("click", () => cb.onOpenInventory());
    document.getElementById("btn-defeat-lobby").addEventListener("click", () => cb.onReturnLobby());

    // 닫기 버튼
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById(btn.getAttribute("data-close-modal")).classList.add("hidden");
        cb.onModalClosed();
      });
    });

    syncSoundButtons();
    renderLobby();
  }

  function changeSelectedStage(delta) {
    const s = Systems.Storage.get();
    const next = Utils.clamp(s.selectedStageIndex + delta, 0, s.unlockedStageIndex);
    if (next !== s.selectedStageIndex) {
      s.selectedStageIndex = next;
      Systems.Storage.save();
      renderLobby();
    }
  }

  function showLobbyScreen(show) {
    el["lobby-screen"].classList.toggle("hidden", !show);
    el["game-hud"].classList.toggle("hidden", show);
    if (show) renderLobby();
  }

  function renderLobby() {
    const s = Systems.Storage.get();
    const cls = Systems.Storage.getClassData();
    const st = Systems.Storage.getComputedHeroStats();
    const needExp = Systems.Storage.getExpNeeded(s.level);

    el["lobby-lv"].textContent = `Lv.${s.level}`;
    el["lobby-exp-bar"].style.width = `${Math.min(100, (s.exp / needExp) * 100)}%`;
    el["lobby-gold"].textContent = `💰 ${Utils.formatNumber(s.gold)}G`;
    const pn = Data.PatchNotes;
    if (pn) {
      el["patch-ver-tag"].textContent = pn.CURRENT_VERSION;
      el["patch-notif-dot"].classList.toggle("hidden", s.lastSeenPatch === pn.CURRENT_VERSION);
    }

    el["lobby-hero-img"].src = cls.spritePath;
    el["lobby-hero-glow"].style.background = `radial-gradient(circle, ${cls.glowColor} 0%, rgba(160,70,255,0.12) 55%, transparent 72%)`;
    el["lobby-class-role"].textContent = cls.role;
    el["lobby-hero-name"].textContent = cls.name;
    el["lobby-hero-desc"].textContent = cls.desc;

    el["lobby-stats-strip"].innerHTML = `
      <div class="stat-cell"><small>체력</small><strong>${Utils.formatNumber(st.maxHp)}</strong></div>
      <div class="stat-cell"><small>공격력</small><strong>${Utils.formatNumber(st.atk)}</strong></div>
      <div class="stat-cell"><small>방어력</small><strong>${Utils.formatNumber(st.def)}</strong></div>
      <div class="stat-cell"><small>치명타</small><strong>${Math.round(st.critRate * 100)}%</strong></div>
    `;

    // 직업 선택 버튼 3종
    el["lobby-class-selector"].innerHTML = Object.values(Data.Classes).map((c) => `
      <button class="class-card-btn ${c.id === s.selectedClass ? "selected" : ""}" data-pick-class="${c.id}">
        <img src="${c.spritePath}" alt="${c.shortName}" />
        <strong>${c.shortName}</strong>
        <small>${c.role.split("·")[1]?.trim() || ""}</small>
      </button>
    `).join("");

    el["lobby-class-selector"].querySelectorAll("[data-pick-class]").forEach((btn) => {
      btn.addEventListener("click", () => {
        Systems.Audio.init();
        Systems.Audio.playLoot();
        Systems.Storage.selectClass(btn.dataset.pickClass);
        renderLobby();
      });
    });

    // 장착 스킬 3칸 미리보기
    const slotDefs = [
      { key: "slotQ", k: "Q" },
      { key: "slotE", k: "E" },
      { key: "slotR", k: "R" }
    ];
    el["lobby-skill-slots"].innerHTML = slotDefs.map((sd) => {
      const sk = Data.Skills[s.equippedSkills[sd.key]];
      const lv = s.unlockedSkills[sd.key ? s.equippedSkills[sd.key] : ""] || 1;
      return `
        <div class="lobby-skill-chip" data-open-skill-codex="1">
          <span class="sk-ico">${sk ? sk.icon : "❔"}</span>
          <div class="sk-txt">
            <strong>${sk ? sk.name : "비어있음"}</strong>
            <small>[${sd.k}] Lv.${lv}</small>
          </div>
        </div>
      `;
    }).join("");
    el["lobby-skill-slots"].querySelectorAll("[data-open-skill-codex]").forEach((n) => {
      n.addEventListener("click", () => cb.onOpenSkills());
    });

    // 선택 스테이지 바
    const stage = Data.Stages.STAGES[s.selectedStageIndex] || Data.Stages.STAGES[0];
    el["lobby-stage-name"].textContent = stage.name;
    el["lobby-stage-sub"].textContent = stage.subtitle;
    el["btn-stage-prev"].disabled = s.selectedStageIndex <= 0;
    el["btn-stage-next"].disabled = s.selectedStageIndex >= s.unlockedStageIndex;
  }

  function syncSoundButtons() {
    const on = Systems.Storage.get().soundEnabled;
    Systems.Audio.setEnabled(on);
    const ico = on ? "🔊" : "🔇";
    el["sound-icon"].textContent = ico;
    el["btn-lobby-sound"].textContent = ico;
  }

  function showBagNotif(flag) { el["bag-notif"].classList.toggle("hidden", !flag); }
  function showSkillNotif(flag) { el["skill-notif"].classList.toggle("hidden", !flag); }

  function showRoomBanner(title, sub) {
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

    el["hud-hero-portrait"].src = cls.spritePath;
    el["hud-portrait-ring"].style.borderColor = cls.ringColor;
    el["hud-lv"].textContent = `Lv.${profile.level}`;
    el["hud-hero-name"].textContent = cls.name;
    el["hud-class-tag"].textContent = `${cls.shortName} · 포탈${p.portalSpeed.toFixed(1)}x`;

    el["hud-hp-bar"].style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
    el["hud-shield-bar"].style.width = `${Math.min(100, (p.shield / p.maxHp) * 100)}%`;
    el["hud-hp-text"].textContent = `${Utils.formatNumber(p.hp)} / ${Utils.formatNumber(p.maxHp)}`;

    el["hud-gold"].textContent = `💰 ${Utils.formatNumber(profile.gold || 0)}`;
    el["hud-timer"].textContent = Utils.formatTime(world.elapsed);
    el["hud-stage-label"].textContent = `${world.stage.id} · 방 (${room.x + 1},${room.y + 1})`;

    const prog = Systems.Dungeon.getProgressCounts();
    el["room-counter"].textContent = `${prog.cleared}/${prog.total}`;
    el["potion-count"].textContent = `x${p.potions}`;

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

    const cols = dungeon.width || 6;
    const rows = dungeon.height || 6;
    const pad = 4;
    const cell = Math.floor(Math.min((W - pad * 2) / cols, (H - pad * 2) / rows));
    const offX = Math.floor((W - cols * cell) / 2);
    const offY = Math.floor((H - rows * cell) / 2);
    const gap = 2;

    const localPlayer = Systems.PlayerManager.getLocalPlayer();
    const dummies = Systems.PlayerManager.getDummyPlayers();
    const dummyRoomIds = new Set(dummies.map((d) => d.roomId));

    dungeon.rooms.forEach((r) => {
      const rx = offX + r.x * cell + gap / 2;
      const ry = offY + r.y * cell + gap / 2;
      const sz = cell - gap;

      let fill = "#1e182e"; // 미방문
      if (r.type === "boss") fill = r.cleared ? "#6e2234" : "#d62442";
      else if (r.cleared) fill = "#2e6b4a";
      else if (r.visited) fill = r.hasElite ? "#7a4424" : "#4b3975";

      g.fillStyle = fill;
      g.fillRect(rx, ry, sz, sz);

      // 보스방 중앙 표시
      if (r.type === "boss" && !r.cleared) {
        g.fillStyle = "#ffd866";
        g.fillRect(rx + sz / 2 - 1.5, ry + sz / 2 - 1.5, 3, 3);
      }

      // 더미 플레이어가 있는 방 표시 (주황 점)
      if (dummyRoomIds.has(r.id)) {
        g.fillStyle = "#ffae42";
        g.beginPath();
        g.arc(rx + sz / 2, ry + sz / 2, Math.max(2.5, sz * 0.24), 0, Math.PI * 2);
        g.fill();
      }

      // 로컬 플레이어 현재 방 테두리
      if (localPlayer && r.id === localPlayer.roomId) {
        g.strokeStyle = "#ffffff";
        g.lineWidth = 2;
        g.strokeRect(rx + 0.5, ry + 0.5, sz - 1, sz - 1);
      }
    });
  }

  // ==================== 모달 제어 ====================
  function hideAllModals() {
    ["modal-patchnotes", "modal-pause", "modal-inventory", "modal-skills", "modal-skill-pick", "modal-stages", "modal-rewards", "modal-victory", "modal-gameover"]
      .forEach((id) => document.getElementById(id).classList.add("hidden"));
  }

  function openModal(id) { document.getElementById(id).classList.remove("hidden"); }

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

    el["bag-count"].textContent = save.bag.length;
    if (save.bag.length === 0) {
      el["bag-list"].innerHTML = `<div class="modal-desc" style="text-align:center;padding:14px 0;">보유 중인 여분 장비가 없습니다.</div>`;
    } else {
      el["bag-list"].innerHTML = save.bag.map((item) => {
        const r = Config.RARITIES[item.rarity];
        const s = Data.Items.getItemStats(item);
        return `
          <div class="bag-item-row rarity-${item.rarity}">
            <div>
              <div style="font-size:12px;font-weight:800;color:${r.color}">[${r.name}] ${item.icon} ${item.name}</div>
              <div class="item-stat-line">${Config.SLOT_NAMES[item.slot]} · 공+${s.atk} · 체+${s.hp} · 방+${s.def}</div>
            </div>
            <button class="bag-item-btn" data-equip-uid="${item.uid}">장착</button>
          </div>
        `;
      }).join("");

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

  // ==================== 스킬 장착 & 도감 모달 ====================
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

  // ==================== 던전 내 스킬 선택 / 드롭 모달 ====================
  function openSkillPickModal(eventData, onDone) {
    const s = Systems.Storage.get();
    el["skill-equip-prompt"].classList.add("hidden");
    el["skill-equip-prompt"].innerHTML = "";

    const handleChosenSkill = (skillId) => {
      const res = Systems.Storage.unlockOrUpgradeSkill(skillId);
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

      // 새로 얻었거나 미장착 스킬이면 바로 Q/E/R 장착할지 물어보기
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
    if (pn) {
      s.lastSeenPatch = pn.CURRENT_VERSION;
      Systems.Storage.save();
      el["patch-notif-dot"].classList.add("hidden");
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
