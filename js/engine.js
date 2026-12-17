window.Abyss.Engine = (function () {
  const { Config, Data, Systems } = window.Abyss;

  let gameState = "LOBBY";
  let prevPlayState = "LOBBY";
  let currentStageIndex = 0;
  let lastFrame = 0;

  function updateViewportLayout() {
    const vv = window.visualViewport;
    const vw = Math.max(1, Math.min(window.innerWidth || 99999, vv ? vv.width : window.innerWidth));
    const vh = Math.max(1, Math.min(window.innerHeight || 99999, vv ? vv.height : window.innerHeight));
    const isLandscape = vw > vh * 1.08;

    // 모바일에 보기 편한 1:1에 가까운 논리 UI 크기 (세로 390x694, 가로 740x416)
    const uiW = isLandscape ? 740 : 390;
    const uiH = isLandscape ? 416 : 694;
    // 캔버스 내부 해상도는 고화질 유지 (동일 16:9 / 9:16 비율)
    const canvasW = isLandscape ? 960 : 540;
    const canvasH = isLandscape ? 540 : 960;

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

    vp.classList.toggle("landscape", isLandscape);
    vp.style.width = uiW + "px";
    vp.style.height = uiH + "px";

    const scale = Math.min(vw / uiW, vh / uiH) * 0.992;
    vp.style.transform = `translate(-50%, -50%) scale(${scale})`;

    const prevCX = Config.ARENA.CX;
    const prevCY = Config.ARENA.CY;
    const newCX = isLandscape ? 480 : 270;
    const newCY = isLandscape ? 290 : 492;
    const newRadius = isLandscape ? 204 : 234;
    const newPortalDist = isLandscape ? 176 : 204;

    if (Config.CANVAS_WIDTH !== canvasW || Config.CANVAS_HEIGHT !== canvasH) {
      Config.CANVAS_WIDTH = canvasW;
      Config.CANVAS_HEIGHT = canvasH;
      Config.ARENA.CX = newCX;
      Config.ARENA.CY = newCY;
      Config.ARENA.RADIUS = newRadius;
      Config.ARENA.PORTAL_DIST = newPortalDist;
      canvas.width = canvasW;
      canvas.height = canvasH;
      if (Systems.Combat && Systems.Combat.recenterWorld) {
        Systems.Combat.recenterWorld(newCX - prevCX, newCY - prevCY);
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
      toggleInventory: () => openInventory(),
      toggleSkills: () => openSkills(),
      togglePause: () => togglePause()
    });

    Systems.UI.init({
      onStartSelectedStage: () => startStage(Systems.Storage.get().selectedStageIndex),
      onSelectStage: (idx) => startStage(idx),
      onTogglePause: () => togglePause(),
      onResume: () => resumeGame(),
      onRestartStage: () => startStage(currentStageIndex),
      onNextStage: () => startStage(Math.min(Data.Stages.STAGES.length - 1, currentStageIndex + 1)),
      onReturnLobby: () => enterLobby(),
      onOpenInventory: () => openInventory(),
      onOpenSkills: () => openSkills(),
      onOpenStages: () => openStages(),
      onOpenPatchNotes: () => openPatchNotes(),
      onModalClosed: () => {
        if (gameState === "PAUSED" && prevPlayState === "PLAYING") resumeGame();
        else if (prevPlayState === "LOBBY") {
          gameState = "LOBBY";
          Systems.UI.renderLobby();
        }
      }
    });

    enterLobby();
    lastFrame = performance.now();
    requestAnimationFrame(loop);
  }

  function enterLobby() {
    gameState = "LOBBY";
    prevPlayState = "LOBBY";
    Systems.Input.resetJoy();
    Systems.UI.hideAllModals();
    Systems.UI.showLobbyScreen(true);
  }

  function startStage(stageIndex) {
    currentStageIndex = Math.max(0, Math.min(Data.Stages.STAGES.length - 1, stageIndex));
    const stageData = Data.Stages.STAGES[currentStageIndex];

    Systems.Dungeon.generate(stageData);
    Systems.Combat.createWorld(stageData);
    Systems.Combat.setupRoom(Systems.Dungeon.getCurrentRoom(), null);

    Systems.UI.hideAllModals();
    Systems.UI.showLobbyScreen(false);
    Systems.UI.updateHUD();
    gameState = "PLAYING";
    prevPlayState = "PLAYING";
  }

  function togglePause() {
    if (gameState === "PLAYING") {
      prevPlayState = "PLAYING";
      gameState = "PAUSED";
      Systems.Input.resetJoy();
      Systems.UI.openModal("modal-pause");
    } else if (gameState === "PAUSED") {
      resumeGame();
    }
  }

  function resumeGame() {
    Systems.UI.hideAllModals();
    if (Systems.Combat.getWorld()) {
      gameState = "PLAYING";
      prevPlayState = "PLAYING";
      lastFrame = performance.now();
    }
  }

  function openInventory() {
    if (gameState === "SKILL_PICK") return;
    if (gameState === "PLAYING") {
      prevPlayState = "PLAYING";
      gameState = "PAUSED";
      Systems.Input.resetJoy();
    } else if (gameState === "LOBBY") {
      prevPlayState = "LOBBY";
    }
    Systems.UI.hideAllModals();
    Systems.UI.renderInventoryModal();
    Systems.UI.openModal("modal-inventory");
  }

  function openSkills() {
    if (gameState === "SKILL_PICK") return;
    if (gameState === "PLAYING") {
      prevPlayState = "PLAYING";
      gameState = "PAUSED";
      Systems.Input.resetJoy();
    } else if (gameState === "LOBBY") {
      prevPlayState = "LOBBY";
    }
    Systems.UI.hideAllModals();
    Systems.UI.renderSkillsModal();
    Systems.UI.openModal("modal-skills");
  }

  function openStages() {
    if (gameState === "SKILL_PICK") return;
    if (gameState === "PLAYING") {
      prevPlayState = "PLAYING";
      gameState = "PAUSED";
      Systems.Input.resetJoy();
    } else if (gameState === "LOBBY") {
      prevPlayState = "LOBBY";
    }
    Systems.UI.hideAllModals();
    Systems.UI.openStagesModal((idx) => startStage(idx));
  }

  function openPatchNotes() {
    if (gameState === "SKILL_PICK") return;
    if (gameState === "PLAYING") {
      prevPlayState = "PLAYING";
      gameState = "PAUSED";
      Systems.Input.resetJoy();
    } else if (gameState === "LOBBY") {
      prevPlayState = "LOBBY";
    }
    Systems.UI.hideAllModals();
    Systems.UI.openPatchNotesModal();
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;

    if (gameState === "PLAYING") {
      const event = Systems.Combat.update(dt);
      Systems.UI.updateHUD();

      if (event === "SKILL_PICK") {
        gameState = "SKILL_PICK";
        Systems.Input.resetJoy();
        const evData = Systems.Combat.getWorld().pendingSkillEvent;
        Systems.UI.openSkillPickModal(evData, () => {
          Systems.Combat.getWorld().pendingSkillEvent = null;
          resumeGame();
        });
      } else if (event === "STAGE_CLEAR") {
        gameState = "STAGE_CLEAR";
        Systems.Input.resetJoy();
        Systems.UI.showVictoryModal();
      } else if (event === "GAME_OVER") {
        gameState = "GAME_OVER";
        Systems.Input.resetJoy();
        Systems.UI.openModal("modal-gameover");
      }
    }

    Systems.Renderer.render();
    requestAnimationFrame(loop);
  }

  return { init, startStage, enterLobby };
})();
