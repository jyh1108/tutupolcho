window.Abyss.Engine = (function () {
  const { Data, Systems } = window.Abyss;

  let gameState = "LOBBY";
  let prevPlayState = "LOBBY";
  let currentStageIndex = 0;
  let lastFrame = 0;

  function init() {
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
