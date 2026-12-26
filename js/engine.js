window.Abyss.Engine = (function () {
  const { Config, Data, Systems } = window.Abyss;

  let gameState = "LOBBY";
  let prevPlayState = "LOBBY";
  let currentStageIndex = 0;
  let bossVictoryShown = false;
  let lastFrame = 0;
  let rafId = null;
  const MIN_FRAME_MS = 15.5; // 120Hz/144Hz 모바일 기기에서 60fps 상한 유지 (60Hz 기기는 매 프레임 유지)

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function startLoop() {
    if (rafId !== null || document.hidden || gameState !== "PLAYING") return;
    lastFrame = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function updateViewportLayout() {
    const vv = window.visualViewport;
    const vw = Math.max(1, Math.min(window.innerWidth || 99999, vv ? vv.width : window.innerWidth));
    const vh = Math.max(1, Math.min(window.innerHeight || 99999, vv ? vv.height : window.innerHeight));

    const uiW = Config.VIEWPORT.UI_WIDTH || 740;
    const uiH = Config.VIEWPORT.UI_HEIGHT || 416;
    const canvasW = Config.VIEWPORT.CANVAS_WIDTH || 960;
    const canvasH = Config.VIEWPORT.CANVAS_HEIGHT || 540;

    // 항상 가로모드(16:9) 유지: 기기가 세로 상태(vw < vh)면 자동으로 90도 회전해 전체 화면 활용
    const isPortraitDevice = vh > vw * 1.05;
    const shouldRotate = !!Config.VIEWPORT.FORCE_LANDSCAPE && isPortraitDevice;
    Config.VIEWPORT.isRotated = shouldRotate;

    const shell = document.getElementById("app-shell");
    const vp = document.getElementById("game-viewport");
    const canvas = document.getElementById("game-canvas");
    if (!vp || !canvas) return;

    if (shell) {
      shell.style.width = vw + "px";
      shell.style.height = vh + "px";
      shell.style.top = (vv ? vv.offsetTop : 0) + "px";
      shell.style.left = (vv ? vv.offsetLeft : 0) + "px";
    }

    vp.classList.add("landscape");
    vp.classList.toggle("rotated-landscape", shouldRotate);
    vp.style.width = uiW + "px";
    vp.style.height = uiH + "px";

    if (shouldRotate) {
      const scale = Math.min(vh / uiW, vw / uiH) * 0.992;
      vp.style.transform = `translate(-50%, -50%) rotate(90deg) scale(${scale})`;
    } else {
      const scale = Math.min(vw / uiW, vh / uiH) * 0.992;
      vp.style.transform = `translate(-50%, -50%) scale(${scale})`;
    }

    if (Config.CANVAS_WIDTH !== canvasW || Config.CANVAS_HEIGHT !== canvasH) {
      Config.CANVAS_WIDTH = canvasW;
      Config.CANVAS_HEIGHT = canvasH;
      canvas.width = canvasW;
      canvas.height = canvasH;
      if (gameState !== "LOBBY" && Systems.Renderer && Systems.Renderer.render) {
        Systems.Renderer.render();
      }
    }
  }

  function init() {
    updateViewportLayout();
    setTimeout(updateViewportLayout, 120);
    setTimeout(updateViewportLayout, 400);
    window.addEventListener("resize", updateViewportLayout);
    window.addEventListener("orientationchange", () => setTimeout(updateViewportLayout, 80));
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", updateViewportLayout);
      window.visualViewport.addEventListener("scroll", updateViewportLayout);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopLoop();
        if (Systems.Input && Systems.Input.resetJoy) Systems.Input.resetJoy();
        if (Systems.Audio && Systems.Audio.suspend) Systems.Audio.suspend();
      } else if (gameState === "PLAYING") {
        startLoop();
      }
    });

    Systems.Storage.load();
    Systems.Renderer.init();
    Systems.Assets.loadAll(() => {
      Systems.UI.renderLobby();
    });

    Systems.Input.init({
      slotQ: () => gameState === "PLAYING" && Systems.Combat.useSkillSlot("slotQ"),
      slotE: () => gameState === "PLAYING" && Systems.Combat.useSkillSlot("slotE"),
      slotR: () => gameState === "PLAYING" && Systems.Combat.useSkillSlot("slotR"),
      dash:  () => gameState === "PLAYING" && Systems.Combat.useDash(),
      potion:() => gameState === "PLAYING" && Systems.Combat.usePotion(),
      toggleInventory: () => {
        if (Systems.UI.isModalOpen && Systems.UI.isModalOpen("modal-inventory")) {
          resumeGame();
        } else if (gameState === "PLAYING" || gameState === "PAUSED") {
          openInventory();
        }
      },
      toggleSkills: () => {
        if (Systems.UI.isModalOpen && Systems.UI.isModalOpen("modal-skills")) {
          resumeGame();
        } else if (gameState === "PLAYING" || gameState === "PAUSED") {
          openSkills();
        }
      },
      togglePause: () => {
        if (gameState === "PLAYING" || gameState === "PAUSED") togglePause();
      }
    });

    Systems.UI.init({
      onStartSelectedStage: () => startStage(Systems.Storage.get().selectedStageIndex),
      onSelectStage: (idx) => startStage(idx),
      onTogglePause: () => togglePause(),
      onResume: () => resumeGame(),
      onRestartStage: () => startStage(currentStageIndex),
      onNextStage: () => startStage(Math.min(Data.Stages.STAGES.length - 1, currentStageIndex + 1)),
      onReturnLobby: (reason) => enterLobby(reason || "escape"),
      onOpenEscape: () => openEscapeModal(),
      onOpenInventory: () => openInventory(),
      onOpenSkills: () => openSkills(),
      onOpenStages: () => openStages(),
      onOpenPatchNotes: () => openPatchNotes(),
      onModalClosed: () => {
        if (gameState === "PAUSED" && prevPlayState === "PLAYING") resumeGame();
        else if (prevPlayState === "LOBBY") {
          gameState = "LOBBY";
          stopLoop();
          Systems.UI.renderLobby();
        }
      }
    });

    // 시작 시 새 로비 화면이 먼저 뜨도록 대기 상태 유지 (로비에서는 던전 루프 완전 정지)
    gameState = "LOBBY";
    prevPlayState = "LOBBY";
    Systems.UI.hideAllModals();
    Systems.UI.showLobbyScreen(true);
  }

  function enterLobby(reason) {
    const world = Systems.Combat.getWorld();
    const exitReason = reason || "escape";
    let settledGold = 0;

    if (world) {
      if (exitReason === "defeat") {
        // 사망 시 던전에서 먹은 골드 및 가방 골드 칸 전부 손실
        if (Systems.Combat.onPlayerDefeated) Systems.Combat.onPlayerDefeated();
        settledGold = 0;
      } else {
        // 탈출/클리어 귀환 시 가방에 챙긴 골드를 정산
        const bagGold = Systems.CharacterAdapter.clearBagGold ? Systems.CharacterAdapter.clearBagGold() : 0;
        if (bagGold > 0) {
          Systems.CharacterAdapter.grantGold(bagGold);
        }
        settledGold = bagGold;
        world.stageGoldEarned = bagGold;
      }
    }

    const summary = world ? {
      reason: exitReason,
      elapsed: world.elapsed || 0,
      kills: world.kills || 0,
      goldEarned: settledGold,
      loot: Array.isArray(world.stageLoot)
        ? world.stageLoot.filter((it) => it && !Data.Items.isGoldItem(it))
        : [],
      stageName: world.stage ? world.stage.name : ""
    } : { reason: exitReason, elapsed: 0, kills: 0, goldEarned: 0, loot: [] };

    gameState = "LOBBY";
    prevPlayState = "LOBBY";
    bossVictoryShown = false;
    stopLoop();
    if (Systems.Combat.closeChestLoot) Systems.Combat.closeChestLoot();
    Systems.Input.resetJoy();
    Systems.UI.hideAllModals();
    Systems.UI.showLobbyScreen(true);

    if (window.Abyss.Lobby && window.Abyss.Lobby.App) {
      window.Abyss.Lobby.App.returnFromDungeon(summary);
    }
  }

  function startStage(stageIndex) {
    currentStageIndex = Math.max(0, Math.min(Data.Stages.STAGES.length - 1, stageIndex));
    bossVictoryShown = false;
    const stageData = Data.Stages.STAGES[currentStageIndex];

    // 던전 시작 시 가방을 비워 0/12 빈 인벤토리로 출발
    if (Systems.CharacterAdapter && Systems.CharacterAdapter.clearInventory) {
      Systems.CharacterAdapter.clearInventory();
    }

    // 6x6 독립 방 던전 생성 + 플레이어 배열(로컬 + 다른 방 더미) 초기화
    Systems.Dungeon.generate(stageData);
    Systems.Combat.createWorld(stageData);
    Systems.Combat.onEnterRoom(Systems.Combat.getActiveRoom());

    Systems.UI.hideAllModals();
    Systems.UI.showLobbyScreen(false);
    updateViewportLayout();
    Systems.UI.updateHUD(true);
    gameState = "PLAYING";
    prevPlayState = "PLAYING";
    Systems.Renderer.render();
    startLoop();
  }

  function togglePause() {
    if (gameState === "PLAYING") {
      prevPlayState = "PLAYING";
      gameState = "PAUSED";
      stopLoop();
      Systems.Input.resetJoy();
      Systems.UI.openModal("modal-pause");
    } else if (gameState === "PAUSED") {
      resumeGame();
    }
  }

  function openEscapeModal() {
    if (gameState !== "PLAYING" && gameState !== "PAUSED") return;
    prevPlayState = "PLAYING";
    gameState = "PAUSED";
    stopLoop();
    Systems.Input.resetJoy();
    Systems.UI.hideAllModals();
    Systems.UI.renderEscapeModal();
    Systems.UI.openModal("modal-escape");
  }

  function resumeGame() {
    Systems.UI.hideAllModals();
    if (Systems.Combat.getWorld()) {
      gameState = "PLAYING";
      prevPlayState = "PLAYING";
      Systems.UI.updateHUD(true);
      startLoop();
    }
  }

  function openInventory() {
    if (gameState === "PLAYING") {
      prevPlayState = "PLAYING";
      gameState = "PAUSED";
      stopLoop();
      Systems.Input.resetJoy();
    } else if (gameState === "LOBBY") {
      prevPlayState = "LOBBY";
    }
    Systems.UI.hideAllModals();
    Systems.UI.renderInventoryModal();
    Systems.UI.openModal("modal-inventory");
  }

  function openSkills() {
    if (gameState === "PLAYING") {
      prevPlayState = "PLAYING";
      gameState = "PAUSED";
      stopLoop();
      Systems.Input.resetJoy();
    } else if (gameState === "LOBBY") {
      prevPlayState = "LOBBY";
    }
    Systems.UI.hideAllModals();
    Systems.UI.renderSkillsModal();
    Systems.UI.openModal("modal-skills");
  }

  function openStages() {
    if (gameState === "PLAYING") {
      prevPlayState = "PLAYING";
      gameState = "PAUSED";
      stopLoop();
      Systems.Input.resetJoy();
    } else if (gameState === "LOBBY") {
      prevPlayState = "LOBBY";
    }
    Systems.UI.hideAllModals();
    Systems.UI.openStagesModal((idx) => startStage(idx));
  }

  function openPatchNotes() {
    if (gameState === "PLAYING") {
      prevPlayState = "PLAYING";
      gameState = "PAUSED";
      stopLoop();
      Systems.Input.resetJoy();
    } else if (gameState === "LOBBY") {
      prevPlayState = "LOBBY";
    }
    Systems.UI.hideAllModals();
    Systems.UI.openPatchNotesModal();
  }

  function loop(now) {
    rafId = null;
    if (document.hidden || gameState !== "PLAYING") return;

    const elapsedMs = now - lastFrame;
    if (elapsedMs < MIN_FRAME_MS) {
      rafId = requestAnimationFrame(loop);
      return;
    }

    const dt = Math.min(0.05, Math.max(0, elapsedMs / 1000));
    lastFrame = now;

    const event = Systems.Combat.update(dt);
    Systems.UI.updateHUD();

    if (event === "GAME_OVER") {
      gameState = "GAME_OVER";
      Systems.Input.resetJoy();
      Systems.UI.openModal("modal-gameover");
    } else {
      // 보스 처치 후 보스 상자까지 열면 승리/탈출 모달 표시
      const world = Systems.Combat.getWorld();
      const room = Systems.Combat.getActiveRoom();
      if (
        world && world.bossDefeated && !bossVictoryShown &&
        room && room.type === "boss" && room.chests.length > 0 &&
        room.chests.every((c) => c.opened && (!c.lootItems || c.lootItems.length === 0))
      ) {
        bossVictoryShown = true;
        gameState = "VICTORY";
        Systems.Input.resetJoy();
        Systems.UI.showVictoryModal();
      }
    }

    Systems.Renderer.render();

    if (gameState === "PLAYING" && !document.hidden) {
      rafId = requestAnimationFrame(loop);
    }
  }


  function handleBackButton() {
    if (Systems.UI.isItemDetailOpen && Systems.UI.isItemDetailOpen()) {
      if (Systems.UI.closeItemDetail) Systems.UI.closeItemDetail();
      return;
    }
    if (Systems.Combat.getActiveChestObject && Systems.Combat.getActiveChestObject()) {
      if (Systems.Combat.closeChestLoot) Systems.Combat.closeChestLoot();
      if (Systems.UI.updateChestLootPanel) Systems.UI.updateChestLootPanel();
      return;
    }
    if (gameState === "PAUSED") {
      resumeGame();
      return;
    }
    if (gameState === "GAME_OVER") {
      enterLobby("defeat");
      return;
    }
    if (gameState === "VICTORY") {
      enterLobby("victory");
      return;
    }
    if (gameState === "PLAYING") {
      openEscapeModal();
    }
  }

  return { init, startStage, enterLobby, updateViewportLayout, openEscapeModal, handleBackButton };
})();
