window.Abyss = window.Abyss || {
  Config: {},
  Data: {},
  Systems: {},
  Engine: null,
  Utils: {}
};

(function (Utils) {
  Utils.clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  Utils.lerp = (a, b, t) => a + (b - a) * t;
  Utils.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  Utils.angle = (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1);
  Utils.rand = (min, max) => Math.random() * (max - min) + min;
  Utils.randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  Utils.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  Utils.shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  Utils.formatNumber = (n) => Math.floor(n).toLocaleString("ko-KR");
  Utils.formatTime = (sec) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  };
  Utils.uid = () => "id_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
})(window.Abyss.Utils);
