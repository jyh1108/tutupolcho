/**
 * PNG 스프라이트 & 아이템 아이콘 프리로더
 */
window.Abyss.Systems.Assets = (function () {
  const MANIFEST = {
    hero_swordsman:         "./assets/sprites/hero_swordsman.png",
    hero_mage:              "./assets/sprites/hero_mage.png",
    hero_ranger:            "./assets/sprites/hero_ranger.png",
    boss_baalzad:           "./assets/sprites/boss_baalzad.png",
    slime_purple:           "./assets/sprites/slime_purple.png",
    slime_green:            "./assets/sprites/slime_green.png",
    slime_lava:             "./assets/sprites/slime_lava.png",
    chest:                  "./assets/sprites/chest.png",
    loot_bag:               "./assets/sprites/loot_bag.png",
    skill_tome:             "./assets/sprites/skill_tome.png",
    item_sword:             "./assets/items/item_sword.png",
    item_sword_solar:       "./assets/items/item_sword_solar.png",
    item_greatsword:        "./assets/items/item_greatsword.png",
    item_greatsword_astral: "./assets/items/item_greatsword_astral.png",
    item_helmet:            "./assets/items/item_helmet.png",
    item_helmet_abyss:      "./assets/items/item_helmet_abyss.png",
    item_armor:             "./assets/items/item_armor.png",
    item_armor_crystal:     "./assets/items/item_armor_crystal.png",
    item_armor_void:        "./assets/items/item_armor_void.png",
    item_pants:             "./assets/items/item_pants.png",
    item_pants_plate:       "./assets/items/item_pants_plate.png",
    item_boots:             "./assets/items/item_boots.png",
    item_boots_knight:      "./assets/items/item_boots_knight.png",
    item_necklace:          "./assets/items/item_necklace.png",
    item_necklace_heart:    "./assets/items/item_necklace_heart.png",
    item_ring:              "./assets/items/item_ring.png",
    item_ring_abyss:        "./assets/items/item_ring_abyss.png",
    item_cloak:             "./assets/items/item_cloak.png",
    item_cloak_wind:        "./assets/items/item_cloak_wind.png",
    item_cloak_cape:        "./assets/items/item_cloak_cape.png",
    item_potion:            "./assets/items/item_potion.png",
    item_gold:              "./assets/items/item_gold.png"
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
