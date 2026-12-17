/**
 * HUD, 미니맵, 인벤토리/강화, 스테이지 선택, 결과 모달 관리 시스템
 */
window.Abyss.Systems.UI = (function () {
  const { Utils, Config, Data, Systems } = window.Abyss;

  let bannerTimer = null;
  const el = {};

  function init(callbacks) {
    const ids = [
      "p1-lv", "p2-lv", "p1-hp-bar", "p2-hp-bar", "p1-hp-text", "p2-hp-text",
      "hud-gold", "p2-status", "hud-timer", "hud-stage-label", "room-counter",
      "minimap-canvas", "boss-hud", "boss-name", "boss-hp-bar", "boss-hp-text",
      "auto-state-text", "btn-auto-toggle", "sound-icon", "bag-notif",
      "room-banner", "room-banner-title", "room-banner-sub",
      "potion-count", "inv-stats-bar", "inv-gold", "equipped-grid", "bag-list", "bag-count",
      "stage-list", "reward-preview-body", "victory-stage-name", "victory-stats", "victory-loot"
    ];
    ids.forEach((id) => (el[id] = document.getElementById(id)));

    // 상단/사이드 버튼 바인딩
    document.getElementById("btn-start-game").addEventListener("click", () => {
      Systems.Audio.init();
      hideAllModals();
      callbacks.onStartLatestStage();
    });

    document.getElementById("btn-title-stages").addEventListener("click", () => {
      Systems.Audio.init();
      openStagesModal(callbacks.onSelectStage);
    });

    document.getElementById("btn-pause").addEventListener("click", () => callbacks.onTogglePause());
    document.getElementById("btn-menu").addEventListener("click", () => callbacks.onOpenInventory());
    document.getElementById("btn-inventory").addEventListener("click", () => callbacks.onOpenInventory());
    document.getElementById("btn-stages").addEventListener("click", () => callbacks.onOpenStages());

    document.getElementById("btn-sound").addEventListener("click", () => {
      const s = Systems.Storage.get();
      s.soundEnabled = !s.soundEnabled;
      Systems.Audio.setEnabled(s.soundEnabled);
      Systems.Storage.save();
      syncSoundButton();
    });

    el["btn-auto-toggle"].addEventListener("click", () => callbacks.onToggleAuto());

    document.getElementById("btn-boss-reward-preview").addEventListener("click", () => {
      openRewardPreviewModal();
    });

    // 일시정지 모달 버튼
    document.getElementById("btn-resume").addEventListener("click", () => callbacks.onResume());
    document.getElementById("btn-pause-inv").addEventListener("click", () => callbacks.onOpenInventory());
    document.getElementById("btn-pause-stages").addEventListener("click", () => callbacks.onOpenStages());
    document.getElementById("btn-restart-stage").addEventListener("click", () => callbacks.onRestartStage());

    // 인벤토리 액션 버튼
    document.getElementById("btn-auto-equip").addEventListener("click", () => {
      if (Systems.Storage.autoEquipBest()) {
        Systems.Audio.playLoot();
        Systems.Combat.syncHeroStatsFromStorage();
        renderInventoryModal();
      }
    });

    document.getElementById("btn-salvage-low").addEventListener("click", () => {
      const res = Systems.Storage.salvageLowRarity();
      if (res.count > 0) {
        Systems.Audio.playLoot();
        renderInventoryModal();
      }
    });

    // 결과 모달 버튼
    document.getElementById("btn-next-stage").addEventListener("click", () => callbacks.onNextStage());
    document.getElementById("btn-victory-inv").addEventListener("click", () => callbacks.onOpenInventory());
    document.getElementById("btn-victory-replay").addEventListener("click", () => callbacks.onRestartStage());

    document.getElementById("btn-retry-stage").addEventListener("click", () => callbacks.onRestartStage());
    document.getElementById("btn-defeat-inv").addEventListener("click", () => callbacks.onOpenInventory());
    document.getElementById("btn-defeat-stages").addEventListener("click", () => callbacks.onOpenStages());

    // 닫기 버튼 공통 처리
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-close-modal");
        document.getElementById(target).classList.add("hidden");
        callbacks.onModalClosed();
      });
    });

    syncAutoButton();
    syncSoundButton();
  }

  function syncAutoButton() {
    const on = Systems.Storage.get().autoBattle;
    el["btn-auto-toggle"].classList.toggle("active", on);
    el["auto-state-text"].textContent = on ? "ON" : "OFF";
  }

  function syncSoundButton() {
    const on = Systems.Storage.get().soundEnabled;
    Systems.Audio.setEnabled(on);
    el["sound-icon"].textContent = on ? "🔊" : "🔇";
  }

  function showBagNotif(flag) {
    el["bag-notif"].classList.toggle("hidden", !flag);
  }

  function showRoomBanner(title, sub) {
    el["room-banner-title"].textContent = title;
    el["room-banner-sub"].textContent = sub;
    el["room-banner"].classList.remove("hidden");
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      el["room-banner"].classList.add("hidden");
    }, 2400);
  }

  function updateHUD() {
    const world = Systems.Combat.getWorld();
    const save = Systems.Storage.get();
    if (!world) return;

    const { p1, p2 } = world;
    el["p1-lv"].textContent = `Lv.${save.level}`;
    el["p2-lv"].textContent = `Lv.${save.level}`;

    el["p1-hp-bar"].style.width = `${Math.max(0, (p1.hp / p1.maxHp) * 100)}%`;
    el["p1-hp-text"].textContent = `${Utils.formatNumber(p1.hp)} / ${Utils.formatNumber(p1.maxHp)}`;

    el["p2-hp-bar"].style.width = `${Math.max(0, (p2.hp / p2.maxHp) * 100)}%`;
    el["p2-hp-text"].textContent = `${Utils.formatNumber(p2.hp)} / ${Utils.formatNumber(p2.maxHp)}`;
    el["p2-status"].textContent = p2.hp > 0 ? "AI 지원중" : `복귀 ${Math.ceil(p2.reviveTimer)}s`;

    el["hud-gold"].textContent = `💰 ${Utils.formatNumber(save.gold)}`;
    el["hud-timer"].textContent = Utils.formatTime(world.elapsed);
    el["hud-stage-label"].textContent = world.stage.name;

    const prog = Systems.Dungeon.getProgressCounts();
    el["room-counter"].textContent = `${prog.cleared}/${prog.total} 방`;
    el["potion-count"].textContent = `x${world.potions}`;

    // 보스 체력바
    if (world.boss) {
      el["boss-hud"].classList.remove("hidden");
      el["boss-name"].textContent = world.boss.name;
      const pct = Math.max(0, (world.boss.hp / world.boss.maxHp) * 100);
      el["boss-hp-bar"].style.width = `${pct}%`;
      el["boss-hp-text"].textContent = `${Math.ceil(pct)}%`;
    } else {
      el["boss-hud"].classList.add("hidden");
    }

    // 스킬 쿨타임 오버레이
    updateSkillCooldownUI("skillQ", world.cooldowns.skillQ, Data.Skills.skillQ.cooldown);
    updateSkillCooldownUI("skillE", world.cooldowns.skillE, Data.Skills.skillE.cooldown);
    updateSkillCooldownUI("ult", world.cooldowns.ult, Data.Skills.ult.cooldown);
    updateSkillCooldownUI("dash", world.cooldowns.dash, Data.Skills.dash.cooldown);
    updateSkillCooldownUI("potion", world.cooldowns.potion, Config.POTION_COOLDOWN, false);

    drawMinimap();
  }

  function updateSkillCooldownUI(key, rem, max, showText = true) {
    const ov = document.getElementById(`cd-${key}`);
    const tx = document.getElementById(`cd-text-${key}`);
    if (ov) {
      ov.style.transform = `scaleY(${max > 0 ? Math.min(1, rem / max) : 0})`;
    }
    if (tx && showText) {
      tx.textContent = rem > 0.05 ? (rem >= 1 ? Math.ceil(rem) : rem.toFixed(1)) : "";
    }
  }

  function drawMinimap() {
    const dungeon = Systems.Dungeon.getDungeon();
    const canvas = el["minimap-canvas"];
    if (!dungeon || !canvas) return;
    const g = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    g.clearRect(0, 0, W, H);

    const rooms = Array.from(dungeon.rooms.values());
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    rooms.forEach((r) => {
      minX = Math.min(minX, r.x); maxX = Math.max(maxX, r.x);
      minY = Math.min(minY, r.y); maxY = Math.max(maxY, r.y);
    });

    const spanX = Math.max(1, maxX - minX + 1);
    const spanY = Math.max(1, maxY - minY + 1);
    const cell = Math.min(18, Math.floor((W - 16) / spanX), Math.floor((H - 12) / spanY));
    const offX = Math.floor((W - spanX * cell) / 2);
    const offY = Math.floor((H - spanY * cell) / 2);

    const toPx = (r) => ({
      x: offX + (r.x - minX) * cell + cell / 2,
      y: offY + (r.y - minY) * cell + cell / 2
    });

    // 연결선
    g.strokeStyle = "rgba(180, 165, 220, 0.45)";
    g.lineWidth = 2;
    rooms.forEach((r) => {
      const p1 = toPx(r);
      Object.values(r.doors).forEach((nk) => {
        const nr = dungeon.rooms.get(nk);
        const p2 = toPx(nr);
        g.beginPath(); g.moveTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.stroke();
      });
    });

    // 방 노드
    rooms.forEach((r) => {
      const p = toPx(r);
      const sz = Math.max(9, cell - 5);
      let fill = r.cleared ? "#3d6b52" : r.visited ? "#4d3c73" : "#251e38";
      if (r.type === "boss") fill = "#d62442";
      else if (r.type === "treasure") fill = "#e0ab2d";

      g.fillStyle = fill;
      g.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);

      if (r.key === dungeon.currentKey) {
        g.strokeStyle = "#ffffff";
        g.lineWidth = 2;
        g.strokeRect(p.x - sz / 2 - 1, p.y - sz / 2 - 1, sz + 2, sz + 2);
      }
    });
  }

  // ==================== 모달 제어 ====================
  function hideAllModals() {
    ["modal-title", "modal-pause", "modal-inventory", "modal-stages", "modal-rewards", "modal-victory", "modal-gameover"]
      .forEach((id) => document.getElementById(id).classList.add("hidden"));
  }

  function openModal(id) {
    document.getElementById(id).classList.remove("hidden");
  }

  function renderInventoryModal() {
    showBagNotif(false);
    const save = Systems.Storage.get();
    const st = Systems.Storage.getComputedHeroStats("p1");

    el["inv-gold"].textContent = `💰 ${Utils.formatNumber(save.gold)} G`;
    el["inv-stats-bar"].innerHTML = `
      <div class="stat-cell"><small>공격력</small><strong>${Utils.formatNumber(st.atk)}</strong></div>
      <div class="stat-cell"><small>최대 HP</small><strong>${Utils.formatNumber(st.maxHp)}</strong></div>
      <div class="stat-cell"><small>방어력</small><strong>${Utils.formatNumber(st.def)}</strong></div>
      <div class="stat-cell"><small>치명타</small><strong>${Math.round(st.critRate * 100)}%</strong></div>
    `;

    const slots = ["weapon", "armor", "ring", "relic"];
    el["equipped-grid"].innerHTML = slots.map((slot) => {
      const item = save.equipped[slot];
      if (!item) {
        return `<div class="equip-slot-card"><div class="equip-slot-top"><span>${Config.SLOT_NAMES[slot]}</span><span style="color:#7c7296">비어있음</span></div></div>`;
      }
      const r = Config.RARITIES[item.rarity];
      const s = Data.Items.getItemStats(item);
      const cost = Data.Items.getEnhanceCost(item);
      const enhText = item.enhance > 0 ? `+${item.enhance} ` : "";
      return `
        <div class="equip-slot-card rarity-${item.rarity}">
          <div class="equip-slot-top">
            <span style="color:${r.color}">${item.icon} ${enhText}${item.name}</span>
          </div>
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
        } else {
          btn.textContent = res.reason;
        }
      });
    });

    el["bag-count"].textContent = save.bag.length;
    if (save.bag.length === 0) {
      el["bag-list"].innerHTML = `<div class="modal-desc" style="text-align:center;padding:14px 0;">보유 중인 여분 장비가 없습니다. 보물상자와 보스를 처치해보세요!</div>`;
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
        });
      });
    }
  }

  function openStagesModal(onSelect) {
    const save = Systems.Storage.get();
    const curStage = Systems.Combat.getWorld()?.stage;
    el["stage-list"].innerHTML = Data.Stages.STAGES.map((st) => {
      const unlocked = st.index <= save.unlockedStageIndex;
      const cleared = save.clearedStages.includes(st.index);
      const isCur = curStage && curStage.index === st.index;
      return `
        <div class="stage-card ${unlocked ? "" : "locked"} ${isCur ? "current" : ""}">
          <div class="stage-meta">
            <h3>${st.name} ${cleared ? "✅" : ""}</h3>
            <p>보스: ${st.boss.name}</p>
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
        hideAllModals();
        onSelect(idx);
      });
    });

    openModal("modal-stages");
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

    if (world.stageLoot.length > 0) {
      el["victory-loot"].innerHTML = `<div style="font-weight:800;margin-bottom:4px;color:#ffd966">획득한 장비 (${world.stageLoot.length})</div>` +
        world.stageLoot.map((item) => {
          const r = Config.RARITIES[item.rarity];
          return `<div style="color:${r.color}">• [${r.name}] ${item.icon} ${item.name}</div>`;
        }).join("");
    } else {
      el["victory-loot"].innerHTML = `<div>보상 골드가 지급되었습니다.</div>`;
    }

    const nextBtn = document.getElementById("btn-next-stage");
    nextBtn.style.display = hasNext ? "block" : "none";
    if (hasNext) {
      nextBtn.textContent = `${Data.Stages.STAGES[world.stage.index + 1].id} 다음 층 도전하기 →`;
    }

    openModal("modal-victory");
  }

  return {
    init,
    updateHUD,
    syncAutoButton,
    syncSoundButton,
    showBagNotif,
    showRoomBanner,
    hideAllModals,
    openModal,
    renderInventoryModal,
    openStagesModal,
    showVictoryModal
  };
})();
