/**
 * 메인 게임 엔진 & 상태 머신 (TITLE / PLAYING / PAUSED / STAGE_CLEAR / GAME_OVER)
 */
window.Abyss.Engine = (function () {
  const { Data, Systems } = window.Abyss;

  let gameState = "TITLE";
  let currentStageIndex = 0;
  let lastFrame = 0;

  function init() {
    Systems.Storage.load();
    Systems.Renderer.init();

    Systems.Input.init({
      skillQ: () => gameState === "PLAYING" && Systems.Combat.useSkillQ(),
      skillE: () => gameState === "PLAYING" && Systems.Combat.useSkillE(),
      ult: () => gameState === "PLAYING" && Systems.Combat.useUltimate(),
      dash: () => gameState === "PLAYING" && Systems.Combat.useDash(),
      potion: () => gameState === "PLAYING" && Systems.Combat.usePotion(),
      toggleAuto: () => toggleAutoBattle(),
      toggleInventory: () => openInventory(),
      togglePause: () => togglePause()
    });

    Systems.UI.init({
      onStartLatestStage: () => startStage(Systems.Storage.get().unlockedStageIndex),
      onSelectStage: (idx) => startStage(idx),
      onTogglePause: () => togglePause(),
      onResume: () => resumeGame(),
      onRestartStage: () => startStage(currentStageIndex),
      onNextStage: () => startStage(Math.min(Data.Stages.STAGES.length - 1, currentStageIndex + 1)),
      onOpenInventory: () => openInventory(),
      onOpenStages: () => openStages(),
      onToggleAuto: () => toggleAutoBattle(),
      onModalClosed: () => {
        if (gameState === "PAUSED") resumeGame();
      }
    });

    lastFrame = performance.now();
    requestAnimationFrame(loop);
  }

  function startStage(stageIndex) {
    currentStageIndex = Math.max(0, Math.min(Data.Stages.STAGES.length - 1, stageIndex));
    const stageData = Data.Stages.STAGES[currentStageIndex];

    const dungeon = Systems.Dungeon.generate(stageData);
    Systems.Combat.createWorld(stageData);
    Systems.Combat.setupRoom(Systems.Dungeon.getCurrentRoom(), null);

    Systems.UI.hideAllModals();
    Systems.UI.updateHUD();
    gameState = "PLAYING";
  }

  function togglePause() {
    if (gameState === "PLAYING") {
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
      lastFrame = performance.now();
    }
  }

  function openInventory() {
    if (gameState === "PLAYING") {
      gameState = "PAUSED";
      Systems.Input.resetJoy();
    }
    Systems.UI.hideAllModals();
    Systems.UI.renderInventoryModal();
    Systems.UI.openModal("modal-inventory");
  }

  function openStages() {
    if (gameState === "PLAYING") {
      gameState = "PAUSED";
      Systems.Input.resetJoy();
    }
    Systems.UI.hideAllModals();
    Systems.UI.openStagesModal((idx) => startStage(idx));
  }

  function toggleAutoBattle() {
    const s = Systems.Storage.get();
    s.autoBattle = !s.autoBattle;
    Systems.Storage.save();
    Systems.UI.syncAutoButton();
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;

    if (gameState === "PLAYING") {
      const event = Systems.Combat.update(dt);
      Systems.UI.updateHUD();

      if (event === "STAGE_CLEAR") {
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

  return {
    init,
    startStage
  };
})();
