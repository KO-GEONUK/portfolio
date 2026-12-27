// ドット絵の道具（Pix）と、白ねこ（横向き：待機・走り・突進）、飛行機・カート。
(function () {
  // ───────── ドット絵の道具 ─────────
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

  // できあがった絵の外周の画素を、その色の暗い版にする（色つきの縁取り）
  function selOutline(c, dark = '#2e2440', t = 0.55, light = 0.3) {
    const g = c.getContext('2d'), img = g.getImageData(0, 0, c.width, c.height), a = img.data, w = c.width, h = c.height;
    const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
    const D = hex(dark), out = new Uint8ClampedArray(a);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!on(x, y)) continue;
      const down = !on(x, y + 1) || !on(x + 1, y), up = !on(x, y - 1) || !on(x - 1, y);
      if (!down && !up) continue;
      const k = down ? t : light, i = (y * w + x) * 4;
      for (let j = 0; j < 3; j++) out[i + j] = a[i + j] + (D[j] - a[i + j]) * k;
    }
    img.data.set(out); g.putImageData(img, 0, 0);
    return c;
  }
  const px = (g, x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

  window.Pix = { mk, selOutline, px };

  // ───────── 白ねこ（横向きのドット絵：待機 6コマ・走り 6コマ・突進 26コマ。どれも 32×32 の縦一列） ─────────
  // 絵は右向きだけなので、左向きは左右反転して使う。足もとは (15, 23)（描く側は x-15, y-23 を基準に整数倍）。
  const W = 32, H = 32, FOOT = { x: 15, y: 23 };
  const SHEETS = { idle: 'catIdle', run: 'catRun', rush: 'catRush' };
  const COUNT = { idle: 6, run: 6, rush: 26 };
  const cache = {};
  function frame(kind = 'idle', i = 0, left = false) {
    const n = COUNT[kind] || 6, f = ((i % n) + n) % n, key = kind + f + (left ? 'L' : 'R');
    if (cache[key]) return cache[key];
    const c = mk(W, H), g = c.getContext('2d');
    if (left) { g.translate(W, 0); g.scale(-1, 1); }
    g.drawImage(window.Sprout[SHEETS[kind]], 0, f * H, W, H, 0, 0, W, H);
    return (cache[key] = c);
  }

  // 小さなねこの頭（乗り物用・10×9。待機の1コマ目の頭の部分）
  let head = null;
  function smallHead() {
    if (head) return head;
    head = mk(10, 9);
    head.getContext('2d').drawImage(window.Sprout.catIdle, 14, 10, 10, 9, 0, 0, 10, 9);
    return head;
  }

  // 飛行機（右向き・40×20）。ねこが操縦席から顔を出す
  const planeCache = {};
  function plane(frame = 0, withCat = true) {
    const key = frame % 2 + (withCat ? 'c' : 'n');
    if (planeCache[key]) return planeCache[key];
    const c = mk(40, 20), g = c.getContext('2d');
    px(g, 3, 3, '#f08a6c', 4, 6); px(g, 4, 2, '#f08a6c', 2, 1); px(g, 4, 4, '#ffb39b', 1, 3);   // 尾翼
    px(g, 2, 8, '#ffffff', 33, 6); px(g, 35, 9, '#ffffff', 2, 4); px(g, 37, 10, '#f2f4f8', 1, 2);  // 胴体
    px(g, 2, 8, '#ffffff', 30, 1); px(g, 3, 12, '#e3e8f1', 33, 2);
    px(g, 2, 11, '#4f7fd8', 34, 1);
    for (let i = 0; i < 5; i++) px(g, 10 + i * 4, 9, '#7cc4ee', 2, 1);
    px(g, 14, 13, '#eef1f8', 10, 2); px(g, 12, 15, '#e3e8f1', 9, 2); px(g, 11, 17, '#cdd5e3', 7, 1);   // 主翼
    if (!withCat) px(g, 32, 9, '#7cc4ee', 2, 1);
    px(g, 38, frame % 2 ? 8 : 11, '#ffffff', 1, 3);                                             // プロペラ
    selOutline(c, '#2e2440', 0.6, 0.25);
    if (withCat) { g.drawImage(smallHead(), 25, 0); px(g, 23, 8, '#bfe4f8', 12, 1); }
    return (planeCache[key] = c);
  }

  // カート（右向き・32×22）。ねこが座っている
  const kartCache = {};
  function kart(frame = 0) {
    const key = frame % 2;
    if (kartCache[key]) return kartCache[key];
    const c = mk(32, 22), g = c.getContext('2d');
    px(g, 1, 7, '#3a3f4c', 2, 6); px(g, 0, 6, '#e8604f', 5, 2);                               // リアウイング
    px(g, 3, 12, '#e8604f', 24, 5); px(g, 27, 13, '#e8604f', 3, 3); px(g, 4, 12, '#ff8f7d', 22, 1);
    px(g, 9, 14, '#ffd36e', 10, 1); px(g, 22, 10, '#3a3f4c', 1, 3); px(g, 20, 10, '#3a3f4c', 3, 1);
    for (const wx of [4, 22]) { px(g, wx, 16, '#2c2f38', 6, 5); px(g, wx + 1, 17, '#5b6070', 4, 3); px(g, wx + 2 + (key ? 1 : 0), 18, '#a3aab8', 1, 1); }
    selOutline(c, '#2e2440', 0.6, 0.25);
    g.drawImage(smallHead(), 11, 4);
    return (kartCache[key] = c);
  }

  window.Cat = { frame, plane, kart, smallHead, W, H, FOOT, COUNT };
})();
