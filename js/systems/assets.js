/**
 * PNG 스프라이트 프리로더
 */
window.Abyss.Systems.Assets = (function () {
  const MANIFEST = {
    hero_swordsman: "./assets/sprites/hero_swordsman.png",
    hero_mage:      "./assets/sprites/hero_mage.png",
    hero_ranger:    "./assets/sprites/hero_ranger.png",
    boss_baalzad:   "./assets/sprites/boss_baalzad.png",
    slime_purple:   "./assets/sprites/slime_purple.png",
    slime_green:    "./assets/sprites/slime_green.png",
    slime_lava:     "./assets/sprites/slime_lava.png",
    chest:          "./assets/sprites/chest.png",
    skill_tome:     "./assets/sprites/skill_tome.png"
  };

  const cache = {};
  let loadedCount = 0;

  function loadAll(onComplete) {
    const keys = Object.keys(MANIFEST);
    let done = 0;
    const finishOne = () => {
      done++;
      if (done >= keys.length && onComplete) onComplete();
    };
    keys.forEach((key) => {
      const img = new Image();
      img.onload = () => {
        cache[key] = img;
        loadedCount++;
        finishOne();
      };
      img.onerror = () => {
        console.warn("Sprite load failed:", MANIFEST[key]);
        finishOne();
      };
      img.src = MANIFEST[key];
    });
  }

  function get(key) {
    const img = cache[key];
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  }

  return { loadAll, get, MANIFEST };
})();
