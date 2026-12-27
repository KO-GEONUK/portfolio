// 町のマップをつくる：タイル、当たり判定、建物・小物の配置、案内の柱、看板、さかな。
// 道は「横の大通り2本＋たての連絡路2本」。日本へは空港から飛行機で渡る。はじめて飛ぶと下の大通りに橋がかかり、
// 日本側の場所（④〜⑥）をすべて回ると上の大通りにも橋がかかる。韓国側の左上のすみには、歩き回った人だけが見つける抜け道（茂みの下の穴。냥이의 놀이터の道の西の桜の木につながる）がある。
// 1マス＝16ドット。絵は Sprout Lands のタイル（js/art.js）を等倍で並べ、描くときに整数倍に拡大する。
(function () {
  const A = window.Art, PF = window.PF, T = A.T, R = 1;
  const COLS = 50, ROWS = 33, WW = COLS * T, WH = ROWS * T;
  const SEA = [21, 24], JP_X = 23;
  const ROAD1 = [12, 13], ROAD2 = [25, 26];

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill('G'));
  const solid = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  const reserved = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  const inMap = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
  const set = (x, y, t) => { if (inMap(x, y)) grid[y][x] = t; };
  const fill = (x, y, w, h, t) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, t); };
  const reserve = (x, y, w = 1, h = 1, m = 0) => { for (let j = y - m; j < y + h + m; j++) for (let i = x - m; i < x + w + m; i++) if (inMap(i, j)) reserved[j][i] = true; };

  // ───── 地面 ─────
  fill(SEA[0], 0, SEA[1] - SEA[0] + 1, ROWS, 'W');
  for (const y of ROAD1) for (let x = 1; x < COLS - 1; x++) if (grid[y][x] !== 'W') set(x, y, 'P');   // 上の大通り：川の上は、橋がかかるまで水のまま
  // 下の大通り：川の上は、はじめて飛行機で日本へ渡ったあとに橋がかかる
  for (const y of ROAD2) for (let x = 1; x < COLS - 1; x++) if (grid[y][x] !== 'W') set(x, y, 'P');
  fill(10, 14, 2, 11, 'P'); fill(40, 14, 2, 11, 'P');                 // たての連絡路
  for (const l of PF.locations) set(l.spot[0], l.spot[1], 'P');         // 入り口から大通りへの短い道
  fill(35, 8, 1, 4, 'P');                                               // 한일 달력の家から大通りへの細い道
  fill(29, 8, 1, 4, 'P');                                               // 隠れた냥이의 놀이터への細い道
  fill(44, 28, 3, 2, 'W');                                              // 日本庭園の池

  // 予約（木を置かない場所）
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (grid[y][x] !== 'G') reserve(x, y);
  for (let x = 1; x < COLS - 1; x++) { reserve(x, 1); reserve(x, ROWS - 2); }   // 外周の小道（さかなまで必ず歩ける）
  for (let y = 1; y < ROWS - 1; y++) { reserve(1, y); reserve(COLS - 2, y); }
  reserve(43, 27, 5, 4, 1);

  // ───── 小物 ─────
  const objects = [];   // { img, x, y, w, h, base }
  const shadows = [];
  function addObj(spr, tx, ty, opts = {}) {
    const o = { img: spr.img, x: tx * T + spr.ox, y: ty * T + spr.oy, w: spr.w, h: spr.h, base: opts.base ?? (ty + 1) * T };
    objects.push(o);
    if (opts.solid !== false) { const w = opts.w || 1, h = opts.h || 1; for (let j = ty; j < ty + h; j++) for (let i = tx; i < tx + w; i++) if (inMap(i, j)) solid[j][i] = true; }
    reserve(tx, ty, opts.w || 1, opts.h || 1, opts.margin ?? 0);
    return o;
  }

  // 建物（屋根の高さ top はラベルの位置に使う）。Village pack の家は、絵に合わせて足もと（当たり判定）を決め直す
  const smoke = [];
  for (const l of PF.locations) {
    const b = A.building(l);
    if (b.foot) Object.assign(l, b.foot);
    l.top = b.top;
    addObj(b, l.x, l.y, { w: l.w, h: l.h, base: (l.y + l.h) * T, margin: 1 });
    shadows.push([b.shadow, ...b.shadowAt]);
    if (b.chimney) smoke.push({ x: l.x * T + b.chimney.x, y: l.y * T + b.chimney.y - 2 });
  }

  // 入り口の右どなりは空けておく（もと案内の柱の場所。木の並びも変わらない）
  for (const l of PF.locations) if (l.n > 0) reserve(l.spot[0] + 1, l.spot[1], 1, 1, 0);

  // もとの国境の看板と言語の足場があった場所（いまは置かない）。木の並びが変わらないように、空けておく場所はそのまま
  for (const [x, y] of [[20, 16], [25, 16], [15, 16], [17, 16]]) reserve(x, y, 1, 1, 1);

  // ひみつの抜け道：韓国側の左上のすみ（茂みの下にかくれた穴） ⇄ 냥이의 놀이터の道の西どなりの桜の木（穴は描かない。木の下から幹に向かって歩くと入る）。案内はなし
  const holes = [{ id: 'a', x: 0, y: 2, out: [1, 2], dir: 'right', bush: true }, { id: 'b', x: 27, y: 9, out: [27, 10], dir: 'down', tree: true }];
  addObj(A.tree('sakura'), 27, 9, { margin: 0 });                     // 出口の桜（幹はぶつかる。ねこはこの木の下から飛び出す）
  reserve(27, 10); reserve(28, 9, 1, 3);                               // 木の下と道までのあいだは空けておく
  reserve(32, 2, 4, 6);                                               // もとの穴のまわり（木の並びが変わらないように残す）
  addObj(A.bush(false), 0, 2, { solid: false });                       // 穴 a をかくす茂み（上を通れる。ねこは茂みにもぐる）
  for (const h of holes) reserve(h.x, h.y, 1, 1, 1);
  // さかな磁石：川の東岸と냥이의 놀이터の家の左上の角のあいだの草地（マス 25〜26 の境め・y=5）。家の壁から離し、1366×768・1920×1080 の始まりの画面に入るいちばん上に置く。
  // 川のとなりのマスはもとから木や花を置かない（nearRoad）ので、ここを空けても木の並びは変わらない
  const MAG = [25, 5], MAG_DX = 0.5;                                  // 絵はマスの右はしに置く（川と家のまん中）
  reserve(MAG[0], MAG[1]); reserve(MAG[0] + 1, MAG[1]);

  for (const [x, y] of PF.fish) reserve(x, y, 1, 1, 0);

  // 花・植木鉢・丸太のベンチ・柵など（もとの街灯・ベンチの位置）
  // 해바라기・植木鉢・花・きのこ・かご・切り株のような小さな飾りは、上を通れる（ぶつからない）
  for (const [x, y] of [[10, 11], [12, 11], [19, 11], [8, 24], [12, 24], [12, 14]]) addObj(A.sunflower(), x, y, { solid: false });
  [[25, 11], [30, 11], [25, 24], [33, 24], [39, 24], [42, 24], [33, 14], [42, 14]].forEach(([x, y], i) => addObj(A.pot(i), x, y, { solid: false }));
  for (const [x, y] of [[3, 16], [6, 16], [29, 16], [46, 16]]) addObj(A.log(), x, y);
  addObj(A.stump(), 31, 6, { solid: false });
  // 韓国側：ミツバチの巣箱・切り株・ピクニック（しき物は地面に描く）
  for (const [x, y] of [[2, 20], [4, 21]]) addObj(A.beehive(), x, y);
  for (const [x, y] of [[7, 3], [17, 30]]) addObj(A.stump2(), x, y, { solid: false });
  const ground2 = [];                                                   // 地面に描く小物（上を歩ける）
  const flat = (spr, tx, ty, w, h) => { ground2.push([spr.img, tx * T + spr.ox, ty * T + spr.oy]); reserve(tx, ty, w, h); };
  flat(A.blanket(), 5, 28, 3, 3); addObj(A.basket(), 8, 29, { solid: false });
  // 日本側：お花見（桜の下のしき物とかご）、桜の切り株・丸太・茂み
  flat(A.blanket(), 34, 16, 3, 3); addObj(A.basket(), 37, 17, { solid: false });
  for (const [x, y] of [[33, 15], [38, 15]]) addObj(A.tree('sakura'), x, y, { margin: 0 });
  addObj(A.cherryStump(), 27, 17, { solid: false }); addObj(A.cherryLog(), 36, 29, { w: 2 });
  [[31, 28], [47, 18], [26, 30]].forEach(([x, y], i) => addObj(A.cherryBush(i), x, y));
  // 動物（家のまわり。ぶつからない）
  for (const [x, y] of [[4, 18], [7, 19], [15, 17]]) addObj(A.chicken(), x, y, { solid: false });
  addObj(A.cow(), 6, 3, { w: 2 });

  // ───── 木・草花 ─────
  const rnd = mulberry32(20261215);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const jp = x >= JP_X;
    const border = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
    if (border) {
      if (grid[y][x] === 'W') continue;
      if (holes.some(h => !h.tree && h.x === x && h.y === y)) continue;  // 抜け道の穴（木を置かず、通れる）
      if ((x + y) % 2 === 0) addObj(A.tree(jp ? (rnd() < 0.5 ? 'sakura' : 'sakuraM') : (rnd() < 0.5 ? 'big' : 'apple')), x, y);
      else solid[y][x] = true;
      continue;
    }
    if (grid[y][x] !== 'G' || reserved[y][x] || solid[y][x]) continue;
    const nearRoad = [[0, -1], [0, 1], [-1, 0], [1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([a, b]) => inMap(x + a, y + b) && grid[y + b][x + a] !== 'G');
    if (nearRoad) continue;
    const v = rnd();
    if (v < (jp ? 0.13 : 0.1)) {                                       // 日本側は桜の林（少し多め）
      const kind = jp ? (rnd() < 0.4 ? 'sakura' : rnd() < 0.6 ? 'sakuraM' : 'sakuraS') : (rnd() < 0.45 ? 'big' : rnd() < 0.5 ? 'apple' : 'small');
      addObj(A.tree(kind), x, y, { margin: 0 });
      reserve(x - 1, y, 3, 1);
    } else if (v < 0.13) addObj(jp ? A.cherryBush((rnd() * 3) | 0) : A.bush(rnd() < 0.4), x, y);
    else if (v < 0.15) addObj(A.rock(), x, y);
    else if (v < 0.24) addObj(jp && rnd() < 0.5 ? A.cherryFlower() : rnd() < 0.7 ? A.flower((rnd() * 5) | 0) : A.mushroom((rnd() * 4) | 0), x, y, { solid: false });
  }
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (grid[y][x] === 'W') solid[y][x] = true;

  objects.sort((a, b) => a.base - b.base);

  // ───── 地面の画像（等倍）と全体図（ミニマップ・大きい地図用。ドットのまま2倍、看板の国旗も描く） ─────
  const groundCv = document.createElement('canvas');
  groundCv.width = WW; groundCv.height = WH;
  const gg = groundCv.getContext('2d');
  const FS = 2;
  const full = document.createElement('canvas');
  full.width = WW * FS; full.height = WH * FS;
  const fg = full.getContext('2d');
  const water = [];
  function render() {
    A.ground(gg, grid, COLS, ROWS);
    for (const [img, x, y] of shadows) gg.drawImage(img, x, y);
    for (const [img, x, y] of ground2) gg.drawImage(img, x, y);
    for (const h of holes) if (!h.tree) drawHole(gg, h.x * T, h.y * T, h.bush);
    fg.imageSmoothingEnabled = false;
    fg.drawImage(groundCv, 0, 0, full.width, full.height);
    for (const o of objects) fg.drawImage(o.img, o.x * FS, o.y * FS, o.w * FS, o.h * FS);
    water.length = 0;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (grid[y][x] === 'W') water.push([x, y]);
  }
  // 抜け道の穴：草の中の小さな暗い穴（ふちに草の葉）。目立ちすぎないように小さめ。small は茂みの下からすき間だけ見える穴
  function drawHole(q, x, y, small) {
    const P = (a, b, w, h, c) => { q.fillStyle = c; q.fillRect(x + a, y + b, w, h); };
    if (small) { P(4, 12, 8, 3, '#3b2a33'); P(5, 13, 6, 2, '#24181f'); return; }
    P(3, 6, 10, 7, '#5a7a3a'); P(2, 7, 12, 5, '#5a7a3a');                 // ふちの濃い草
    P(4, 7, 8, 5, '#3b2a33'); P(3, 8, 10, 3, '#3b2a33');                  // 穴
    P(5, 8, 6, 3, '#24181f');                                           // 奥
    P(4, 12, 8, 1, '#7da24f');
    for (const [a, b] of [[2, 5], [12, 5], [7, 4], [1, 10], [13, 10]]) { P(a, b, 1, 2, '#7da24f'); P(a + 1, b - 1, 1, 1, '#9bc35f'); }
  }
  // 橋（tiles は橋になる水のマス）。upper：上の大通り（日本側をすべて回ったら）、lower：下の大通り（はじめて飛んだら）
  const mkBridge = rows => ({ open: false, tiles: rows.flatMap(y => Array.from({ length: SEA[1] - SEA[0] + 1 }, (_, i) => [SEA[0] + i, y])), cx: (SEA[0] + SEA[1] + 1) / 2 * T, cy: (rows[0] + 1) * T });
  const bridges = { upper: mkBridge(ROAD1), lower: mkBridge(ROAD2) };
  render();
  function openBridge(key = 'upper') {
    const b = bridges[key];
    if (!b || b.open) return;
    b.open = true;
    for (const [x, y] of b.tiles) { set(x, y, 'B'); solid[y][x] = false; }
    render();
  }

  window.World = {
    T, R, COLS, ROWS, WW, WH, JP_X, grid, objects, ground: groundCv, full, water, holes, smoke, magnet: { tx: MAG[0], ty: MAG[1], x: (MAG[0] + 0.5 + MAG_DX) * T, y: (MAG[1] + 0.7) * T }, bridge: bridges.upper, bridges, openBridge,
    start: { x: 16.5 * T, y: 12.7 * T },
    solidAt(px, py) {
      const tx = Math.floor(px / T), ty = Math.floor(py / T);
      return !inMap(tx, ty) || solid[ty][tx];
    },
    fish: PF.fish.map(([x, y], i) => ({ id: i, x: (x + 0.5) * T, y: (y + 0.7) * T })),
  };
})();
