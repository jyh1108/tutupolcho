window.addEventListener("DOMContentLoaded", () => {
  window.Abyss.Engine.init();
  if (window.Abyss.Lobby && window.Abyss.Lobby.App) {
    window.Abyss.Lobby.App.init();
  }
});
