// 町の絵：Sprout Lands（Cup Nooble。Basic pack と Sorry Pack）のタイルと小物を切り出して組み立てる。
// 建物は Village pack の家（石れんがの家・小さな家・小さな小屋）を等倍で置く。空港だけは「屋根＋正面の壁」を組み合わせる。
// 国旗だけは正確さを優先して、ドットではなく図形（円・長方形）で描く。
(function () {
  const T = 16, SP = window.Sprout, { mk } = window.Pix;

  // ───── 切り出し・塗り替え ─────
  function crop(img, sx, sy, w, h) { const c = mk(w, h); c.getContext('2d').drawImage(img, sx, sy, w, h, 0, 0, w, h); return c; }
  const hexNum = h => parseInt(h.slice(1), 16);
  // map: { '#元の色': '#新しい色' }
  function recolor(src, map) {
    const c = mk(src.width, src.height), g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), a = d.data, m = new Map();
    for (const k in map) m.set(hexNum(k), hexNum(map[k]));
    for (let i = 0; i < a.length; i += 4) {
      if (!a[i + 3]) continue;
      const to = m.get((a[i] << 16) | (a[i + 1] << 8) | a[i + 2]);
      if (to !== undefined) { a[i] = to >> 16; a[i + 1] = (to >> 8) & 255; a[i + 2] = to & 255; }
    }
    g.putImageData(d, 0, 0);
    return c;
  }
  // 色見本（Sprout Lands default palette）から、屋根の茶色5段（濃い→明るい）に対応する色の並び
  const BROWN = ['#754c60', '#90625d', '#aa7959', '#b68962', '#c49a6c'];
  const ROOF = {
    brown: BROWN,
    red: ['#713970', '#a35b70', '#af6776', '#bd757e', '#d99a9a'],
    grey: ['#474a4b', '#6b7470', '#818b83', '#9da89a', '#c1c8b9'],
    green: ['#566560', '#67835c', '#78a158', '#8db15d', '#a4c263'],
    blue: ['#4c468b', '#5f699c', '#7180b1', '#8599c7', '#92b2d4'],
    orange: ['#6b4b5b', '#a16159', '#ba7c54', '#d79e61', '#eeba77'],
    teal: ['#4a588e', '#658ca1', '#7ba6b4', '#8cbfc2', '#9bd4c3'],
    purple: ['#583f83', '#7b568c', '#90689f', '#a77bb3', '#c89dd1'],
    yellow: ['#795e53', '#b09643', '#bfa954', '#d4c169', '#eae178'],
  };
  const roofCache = {};
  function roofSheet(color) {
    if (roofCache[color]) return roofCache[color];
    const map = {}; BROWN.forEach((c, i) => { map[c] = ROOF[color][i]; });
    return (roofCache[color] = color === 'brown' ? SP.roof : recolor(SP.roof, map));
  }

  // 小物の画像。{ img, ox, oy, w, h }（ox, oy はタイル左上からのずれ）
  const item = (img, ox, oy) => ({ img, ox, oy, w: img.width, h: img.height });
  const memo = {};
  const once = (k, fn) => memo[k] || (memo[k] = fn());
  const B = SP.biom;
  const CB = SP.cherryBiom;

  // 木：big（大きい木 32×32）・apple（りんごの木）・small（細い木 16×32）
  // 日本側の桜（Cherry Blossom Biom）：sakura（大きい桜 40×48）・sakuraM（中くらい）・sakuraS（細い桜）
  function tree(kind) {
    if (kind === 'small') return once('t-small', () => item(crop(B, 0, 0, 16, 32), 0, -13));
    if (kind === 'apple') return once('t-apple', () => item(crop(B, 48, 0, 32, 32), -8, -16));
    if (kind === 'sakura') return once('t-sakura', () => item(crop(CB, 116, 0, 40, 48), -12, -32));
    if (kind === 'sakuraM') return once('t-sakuraM', () => item(crop(CB, 84, 16, 24, 31), -4, -15));
    if (kind === 'sakuraS') return once('t-sakuraS', () => item(crop(CB, 65, 18, 14, 29), 1, -13));
    return once('t-big', () => item(crop(B, 16, 0, 32, 32), -8, -16));
  }
  const cell = (k, img, sx, sy) => once(k, () => item(crop(img, sx, sy, 16, 16), 0, 0));
  const bush = berry => cell('bush' + (berry ? 1 : 0), B, berry ? 0 : 16, 48);
  const FLOWERS = [[96, 32], [112, 32], [96, 48], [112, 48], [80, 48]];
  const flower = i => cell('flower' + (i % 5), B, ...FLOWERS[i % 5]);
  const mushroom = i => cell('mush' + (i % 4), B, [80, 96, 112, 128][i % 4], 0);
  const rock = () => cell('rock', B, 128, 16);
  const log = () => cell('log', B, 80, 32);
  const stump = () => cell('stump', B, 64, 32);
  const pot = i => cell('pot' + (i % 3), SP.furniture, [64, 80, 48][i % 3], 0);
  const chest = () => cell('chest', SP.chest, 16, 16);
  const chicken = () => cell('chicken', SP.chicken, 0, 0);
  // 日本側の小物（桜色の茂み・切り株・丸太・花）と、韓国側の小物（ミツバチの巣箱・切り株・ピクニック）
  const cherryBush = i => cell('cbush' + (i % 3), CB, [64, 80, 112][i % 3], 64);
  const cherryStump = () => cell('cstump', CB, 64, 48);
  const cherryLog = () => once('clog', () => item(crop(CB, 128, 48, 32, 16), -8, 0));
  const cherryFlower = () => cell('cflower', CB, 32, 32);
  const beehive = () => once('hive', () => item(crop(SP.beehive, 0, 0, 32, 32), -8, -12));
  const stump2 = () => cell('stump2', SP.treesV2, 16, 112);
  const blanket = () => once('blanket', () => item(crop(SP.piknikBlanket, 0, 0, 48, 48), 0, 0));
  const basket = () => cell('basket', SP.piknikBasket, 0, 0);
  const sunflower = () => once('sunflower', () => item(crop(B, 128, 32, 16, 32), 0, -16));
  const cow = () => once('cow', () => item(crop(SP.cow, 0, 0, 32, 32), -8, -16));
  // 柵（横一列）：kind = 'l' 左端・'m' 中・'r' 右端
  const fence = kind => cell('fence' + kind, SP.fences, { l: 16, m: 32, r: 48 }[kind], 48);

  // ───── 地面 ─────
  // G 草 / P 道 / W 水 / B 橋
  function tile(g, img, col, row, x, y) { g.drawImage(img, col * T, row * T, T, T, x, y, T, T); }
  // 草・土の模様は位置から決まる乱数（あとで一部の地面を描き直しても、ほかの場所の模様が変わらない）
  const hr = (x, y, k) => { let h = Math.imul(x * 374761393 + y * 668265263 + k * 2147483647, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function ground(g, grid, COLS, ROWS) {
    const at = (x, y) => (x < 0 || y < 0 || x >= COLS || y >= ROWS) ? 'G' : grid[y][x];
    const wet = t => t === 'W' || t === 'B';
    const road = t => t === 'P';
    // 1) いちばん下に水
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) tile(g, SP.water, 0, 0, x * T, y * T);
    // 2) 陸は草。水に面したところは縁のタイル（3×3 の自動タイル）
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (wet(at(x, y))) continue;
      const N = wet(at(x, y - 1)), S = wet(at(x, y + 1)), Wt = wet(at(x - 1, y)), E = wet(at(x + 1, y));
      if (N || S || Wt || E) { tile(g, SP.grass, Wt ? 0 : E ? 2 : 1, N ? 0 : S ? 2 : 1, x * T, y * T); continue; }
      const v = hr(x, y, 1);
      if (v < 0.78) tile(g, SP.grass, 1, 1, x * T, y * T);
      else tile(g, SP.grass, (v * 1000 | 0) % 6, v < 0.9 ? 5 : 6, x * T, y * T);
    }
    // 3) 道は土。道のマスを少し広げた角の丸い四角を重ねて「道の形」を一枚の型にし、縁どり（1ドット）と土の模様をその型で抜く。
    //    継ぎ目・T 字・入り口の小道が一つの形になるので、境目の線が重ならない。水（橋）の手前では縁をひっこめ、道の端が丸く終わる
    const WW = COLS * T, WH = ROWS * T, E = 4, RR = 6;
    const mask = mk(WW, WH), mg = mask.getContext('2d');
    mg.fillStyle = '#000';
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (!road(at(x, y))) continue;
      const side = (dx, dy) => road(at(x + dx, y + dy)) ? E + 2 : wet(at(x + dx, y + dy)) ? -3 : E;
      const l = side(-1, 0), r = side(1, 0), t = side(0, -1), bt = side(0, 1);
      const X = x * T - l, Y = y * T - t, w = T + l + r, h = T + t + bt;
      mg.beginPath(); if (mg.roundRect) mg.roundRect(X, Y, w, h, RR); else mg.rect(X, Y, w, h); mg.fill();
    }
    // ふちをぼかさない（ドットの絵に合わせて、半分より濃いところだけ残す）
    const md = mg.getImageData(0, 0, WW, WH), ma = md.data;
    for (let i = 3; i < ma.length; i += 4) ma[i] = ma[i] >= 128 ? 255 : 0;
    mg.putImageData(md, 0, 0);
    // 縁どり：型を上下左右に1ドットずらして重ね、縁の色で塗る
    const rim = mk(WW, WH), rg = rim.getContext('2d');
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) rg.drawImage(mask, dx, dy);
    rg.globalCompositeOperation = 'source-in'; rg.fillStyle = '#dcb98a'; rg.fillRect(0, 0, WW, WH);
    // 土：Sprout Lands の土のタイル（ところどころ小石の模様）を敷きつめて、型で抜く
    const dirt = mk(WW, WH), dg = dirt.getContext('2d');
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const v = hr(x, y, 2);
      if (v < 0.8) tile(dg, SP.dirt, 1, 1, x * T, y * T); else tile(dg, SP.dirt, (v * 1000 | 0) % 3, 5, x * T, y * T);
    }
    dg.globalCompositeOperation = 'destination-in'; dg.drawImage(mask, 0, 0);
    g.drawImage(rim, 0, 0); g.drawImage(dirt, 0, 0);
    // 4) 橋（2段：上の段は柱が上、下の段は柱が下）
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const t = at(x, y), X = x * T, Y = y * T;
      if (t === 'B') {
        const col = at(x - 1, y) !== 'B' ? 2 : at(x + 1, y) !== 'B' ? 4 : 3, row = at(x, y - 1) === 'B' ? 1 : 0;
        tile(g, SP.bridge, col, row, X, Y);
      }
    }
  }

  // ───── 建物 ─────
  // Village pack の家（等倍）。入り口（扉）を loc.spot の列にそろえ、絵の下の端を足もとの下の端にそろえる。
  // 当たり判定の足もと（x, y, w, h）は絵の大きさから決め直す（foot）。大事な時期ほど大きな家に。
  // 絵：[画像, sx, sy, 絵の左・右・上の端, 扉の中心 x, 下の端 y, 影, 影の上の端からのずれ]
  const HOUSE = {
    brick: (v) => ({ img: SP.brickHouse, sx: v * 96, sy: 0, cw: 96, ch: 80, l: 5, r: 87, t: 5, door: 48, bot: 76, sh: SP.brickShadow, shY: 50 }),
    house: (c, r) => ({ img: SP.smallHouse, sx: c * 64, sy: r * 64, cw: 64, ch: 64, l: 4, r: 59, t: 0, door: 40, bot: 61, sh: SP.smallHouseShadow, shY: 50 }),
    hut: (c, r) => ({ img: SP.smallHut, sx: c * 64, sy: r * 64, cw: 64, ch: 64, l: 4, r: 59, t: 9, door: 40, bot: 61, sh: SP.smallHutShadow, shY: 50 }),
  };
  const LOOK = {
    home: HOUSE.house(1, 1),          // 시작 집：桃色の小さな家
    factory: HOUSE.brick(1),          // 첫 직장：石れんがの家
    shops: HOUSE.brick(0),            // 일본 직장 생활：つたの石れんがの家（いちばん長い時期）
    lab: HOUSE.hut(1, 2),             // AI 연구소：青い小屋
    arcade: HOUSE.house(2, 0),        // 냥이의 놀이터：黄色の小さな家
    calendar: HOUSE.hut(2, 1),        // 한일 달력：桃色の屋根の小屋
  };
  const CHIMNEY = { factory: { x: 66, y: 15 } };
  function building(loc) {
    if (loc.kind === 'board') return noticeBoard(loc);
    if (loc.kind === 'airport') return assembled(loc, { roof: 'blue' });
    if (loc.kind === 'office') return assembled(loc, { roof: 'teal' });   // ⑥ 프리랜서：2つのサービスをまとめた大きな家（青緑の屋根）
    const L = LOOK[loc.kind] || LOOK.home;
    const img = crop(L.img, L.sx, L.sy, L.cw, L.ch);
    // 絵の左上（ワールドのドット座標）：扉の中心＝入り口の列の中心、下の端＝足もとの下の端
    const wx = (loc.spot[0] + 0.5) * T - L.door, wy = (loc.y + loc.h) * T - 1 - L.bot;
    const x0 = Math.floor((wx + L.l + 3) / T), x1 = Math.floor((wx + L.r - 3) / T);
    const h = Math.min(loc.h, Math.ceil((L.bot - L.t) / T)), y0 = loc.y + loc.h - h;
    const foot = { x: x0, y: y0, w: x1 - x0 + 1, h };
    const ox = wx - x0 * T, oy = wy - y0 * T;
    const ch = CHIMNEY[loc.kind];
    return { img, ox, oy, w: img.width, h: img.height, foot, top: y0 * T - (wy + L.t),
      shadow: L.sh, shadowAt: [wx, wy + L.shY], chimney: ch ? { x: ox + ch.x, y: oy + ch.y } : null };
  }
  // 屋根＋正面の壁を組み合わせた建物（空港）。loc の x, y, w, h（タイル）が足もと
  const SIDE = 6;
  const ROOF_ROW = { cap: 0, upper: 1, ridge: 2, lower: 3, eave: 4 };
  function assembled(loc, look) {
    const H = SP.house, RS = roofSheet(look.roof);
    const w = loc.w, h = loc.h, floors = h >= 4 ? 2 : 1;   // 壁の段数（大きい建物は2段で窓を上にも）
    const top = 7;                                       // 足もとの上端から上へのはみ出し（屋根の上の縁）
    const c = mk(w * T + SIDE * 2, h * T + top), g = c.getContext('2d');
    const X = i => SIDE + i * T, Y = j => top + j * T;   // 足もとのタイル座標 → 画像の座標
    const doorCol = Math.max(0, Math.min(w - 1, loc.spot[0] - loc.x));
    // 正面の壁（下から floors 段）。両端は柱、扉は入り口の列、窓は扉から2つおき
    for (let f = 0; f < floors; f++) {
      const j = h - 1 - f;
      for (let i = -1; i <= w; i++) {
        if (i === -1 || i === w) { g.drawImage(H, i === -1 ? 0 : 32, 48, T, T, X(i), Y(j), T, T); continue; }
        if (f === 0 && i === doorCol) { g.drawImage(H, 16, 48, T, T, X(i), Y(j), T, T); g.drawImage(SP.doors, 0, 16, T, T, X(i), Y(j), T, T); continue; }
        const win = f > 0 ? i % 2 === 0 : Math.abs(i - doorCol) % 2 === 0;
        g.drawImage(H, 16, win ? 0 : 48, T, T, X(i), Y(j), T, T);
      }
    }
    // 屋根：上の縁（足もとのすぐ上）・本体（真ん中に棟）・下の縁（壁の上にかぶる）。左右の縁はタイルの外へ
    const body = h - floors, rows = ['cap'];
    for (let r = 0; r < body; r++) rows.push(r === Math.floor(body / 2) ? 'ridge' : r < body / 2 ? 'upper' : 'lower');
    rows.push('eave');
    rows.forEach((kind, r) => {
      for (let i = -1; i <= w; i++) g.drawImage(RS, (i === -1 ? 0 : i === w ? 2 : 1) * T, ROOF_ROW[kind] * T, T, T, X(i), Y(r - 1), T, T);
    });
    // 影（足もとの下に別の画像として）
    const sh = mk(w * T + SIDE * 2, 6), sg = sh.getContext('2d');
    sg.fillStyle = 'rgba(80,64,134,0.18)'; sg.fillRect(SIDE - 2, 0, w * T + 4, 4); sg.fillRect(SIDE, 4, w * T, 1);
    return { img: c, ox: -SIDE, oy: -top, w: c.width, h: c.height, shadow: sh, shadowAt: [loc.x * T - SIDE, (loc.y + h) * T - 1], top, chimney: null };
  }
  // UI Pack の木枠・木の板を、角（m ドット）はそのまま、まん中だけのばして w×h にする
  function nine(g, img, m, x, y, w, h) {
    const W = img.width, H = img.height, X = [0, m, W - m, W], Y = [0, m, H - m, H], DX = [x, x + m, x + w - m, x + w], DY = [y, y + m, y + h - m, y + h];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) g.drawImage(img, X[i], Y[j], X[i + 1] - X[i], Y[j + 1] - Y[j], DX[i], DY[j], DX[i + 1] - DX[i], DY[j + 1] - DY[j]);
  }
  // 板の足：柵の杭（6×11）のまん中をのばす。板より先に描いて、上の端を板の後ろにかくす（y0〜y1）
  const post = (g, x, y0, y1) => { const F = SP.fences, h = y1 - y0; g.drawImage(F, 5, 49, 6, 3, x, y0, 6, 3); g.drawImage(F, 5, 53, 6, 2, x, y0 + 3, 6, h - 6); g.drawImage(F, 5, 57, 6, 3, x, y1 - 3, 6, 3); };
  // 掲示板（スキル）：木枠に金の星を3つ
  function noticeBoard(loc) {
    const w = loc.w * T, top = 8, c = mk(w + SIDE * 2, loc.h * T + top), g = c.getContext('2d'), bx = SIDE - 2, bw = w + 4;
    for (const px of [bx + 5, bx + bw - 11]) post(g, px, 18, c.height);
    nine(g, SP.uiFrame, 7, bx, 0, bw, 30);
    for (let i = 0; i < 3; i++) g.drawImage(SP.uiSpecial, 0, 0, 16, 16, Math.round(bx + bw / 2 - 8 + (i - 1) * 12), 7, 16, 16);
    return { img: c, ox: -SIDE, oy: -top, w: c.width, h: c.height, shadow: mk(1, 1), shadowAt: [0, 0], top };
  }

  // はじめの画面の看板（板 26×19、高さ 31）。国旗やアイコンは、ゲーム側が板の上に描く
  const signBoard = () => once('sign', () => {
    const c = mk(26, 31), g = c.getContext('2d');
    for (const px of [3, 17]) post(g, px, 10, 31);
    nine(g, SP.uiPlank, 4, 0, 0, 26, 19);
    return item(c, -5, -15);
  });

  // ───── 国旗（図形で正確に。幅 w・高さ w×2/3、(x, y) は左上） ─────
  // 太極旗（大韓民国国旗法の規格）：太極の直径＝縦の1/2、卦の長さ＝縦の1/4、棒の太さ＝縦の1/24、
  // 棒の間・切れ目＝縦の1/48、太極から卦までの間＝縦の1/8。卦は対角線の上に置き、
  // 左上 건(☰)・右下 곤(☷)・右上 감(☵)・左下 리(☲)。太極は左上→右下の対角線にそって赤が上・青が下。
  function flagKR(g, x, y, w = 36) {
    const h = w * 2 / 3, cx = x + w / 2, cy = y + h / 2, R = h / 4;
    g.save();
    g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h);
    g.translate(cx, cy); g.rotate(Math.atan2(2, 3));   // 横軸を左上→右下の対角線にそろえる
    g.fillStyle = '#0047a0'; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#cd2e3a'; g.beginPath(); g.arc(0, 0, R, Math.PI, Math.PI * 2); g.fill();   // 上半分が赤
    g.beginPath(); g.arc(-R / 2, 0, R / 2, 0, Math.PI * 2); g.fill();                      // 左上側のふくらみは赤
    g.fillStyle = '#0047a0'; g.beginPath(); g.arc(R / 2, 0, R / 2, 0, Math.PI * 2); g.fill();   // 右下側のふくらみは青
    g.restore();
    const bar = h / 24, gap = h / 48, len = h / 4, dist = R + h / 8, n = Math.hypot(3, 2);
    const TRI = [[-3, -2, [1, 1, 1]], [3, 2, [0, 0, 0]], [3, -2, [0, 1, 0]], [-3, 2, [1, 0, 1]]];
    g.fillStyle = '#000000';
    for (const [dx, dy, bars] of TRI) {
      g.save();
      g.translate(cx + dx / n * dist, cy + dy / n * dist);
      g.rotate(Math.atan2(dy, dx));                     // x：中心から外向き、y：棒の長さの向き
      bars.forEach((solid, k) => {
        const bx = k * (bar + gap);
        if (solid) g.fillRect(bx, -len / 2, bar, len);
        else { g.fillRect(bx, -len / 2, bar, len / 2 - gap / 2); g.fillRect(bx, gap / 2, bar, len / 2 - gap / 2); }
      });
      g.restore();
    }
  }
  // 日章旗：縦横 2:3、日の丸の直径は縦の 3/5、中心に置く
  function flagJP(g, x, y, w = 36) {
    const h = w * 2 / 3;
    g.save();
    g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h);
    g.fillStyle = '#bc002d'; g.beginPath(); g.arc(x + w / 2, y + h / 2, h * 0.3, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  // 小さなドットの画面（場面の絵・ミニゲーム）では国旗がつぶれるので、画面の上に高解像度の小さな canvas を重ねて描く。
  // list: [{ lang: 'ko' | 'ja', x, y, w }]（x, y, w はその画面のドット単位）。空の配列で消える。毎フレーム呼んでも変化がなければ何もしない。
  function flagOverlay(cv, list) {
    const par = cv.parentElement; if (!par) return;
    let box = cv._flagBox;
    if (!box) {
      if (getComputedStyle(par).position === 'static') par.style.position = 'relative';
      box = cv._flagBox = document.createElement('div');
      box.style.cssText = 'position:absolute;pointer-events:none;overflow:hidden';
      cv.insertAdjacentElement('afterend', box);   // 後ろの要素（案内・結果）が上に来るように、canvas のすぐ後ろへ
    }
    const sx = cv.clientWidth / cv.width, sy = cv.clientHeight / cv.height, dpr = window.devicePixelRatio || 1;
    const key = JSON.stringify(list) + [cv.offsetLeft, cv.offsetTop, cv.clientWidth, cv.clientHeight, dpr].join();
    if (cv._flagKey === key) return;
    cv._flagKey = key;
    Object.assign(box.style, { left: cv.offsetLeft + 'px', top: cv.offsetTop + 'px', width: cv.clientWidth + 'px', height: cv.clientHeight + 'px' });
    box.innerHTML = '';
    for (const f of list) {
      const W = f.w * sx, H = f.w * 2 / 3 * sy, c = mk(Math.round(W * dpr), Math.round(H * dpr));
      c.style.cssText = `position:absolute;left:${f.x * sx}px;top:${f.y * sy}px;width:${W}px;height:${H}px;box-shadow:0 0 0 1px rgba(117,76,96,.35)`;
      (f.lang === 'ko' ? flagKR : flagJP)(c.getContext('2d'), 0, 0, c.width);
      box.appendChild(c);
    }
  }

  // ───── そのほか（ミニゲーム・場面の絵で使う道具） ─────
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.5);
  const dith = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  const Rr = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  // 球のような陰影（丸の集まり）。pal = [ハイライト, 基本, 影, 濃い影]
  function blobs(g, list, pal, seed = 1) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [cx, cy, r] of list) { x0 = Math.min(x0, cx - r); y0 = Math.min(y0, cy - r); x1 = Math.max(x1, cx + r); y1 = Math.max(y1, cy + r); }
    for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) {
      let best = null;
      for (const b of list) { const d = Math.hypot(x + 0.5 - b[0], y + 0.5 - b[1]) / b[2]; if (d <= 1 && (!best || b[1] - best[1] > 0 || d < best.d)) best = Object.assign([...b], { d }); }
      if (!best) continue;
      const nx = (x + 0.5 - best[0]) / best[2], ny = (y + 0.5 - best[1]) / best[2];
      const l = -0.55 * nx - 0.8 * ny + dith(x + seed, y) * 0.35;
      Rr(g, x, y, 1, 1, l > 0.5 ? pal[0] : l > -0.05 ? pal[1] : l > -0.6 ? pal[2] : pal[3]);
    }
  }
  // さかな（拾うアイテム）：Sprout Lands の色で
  const fishImg = (() => {
    const c = mk(12, 8), g = c.getContext('2d');
    for (const [x, y, w, h] of [[3, 1, 6, 1], [2, 2, 1, 1], [9, 2, 1, 1], [1, 3, 1, 2], [2, 5, 1, 1], [3, 6, 6, 1], [9, 5, 1, 1], [10, 2, 1, 4], [11, 1, 1, 1], [11, 6, 1, 1]]) Rr(g, x, y, w, h, '#4a588e');
    Rr(g, 2, 3, 8, 2, '#8cbfc2'); Rr(g, 3, 2, 6, 1, '#b1e0be'); Rr(g, 3, 5, 6, 1, '#7ba6b4'); Rr(g, 9, 3, 1, 2, '#7ba6b4');
    Rr(g, 11, 2, 1, 4, '#7ba6b4'); Rr(g, 3, 3, 1, 1, '#353738'); Rr(g, 5, 2, 2, 1, '#d6f1cd');
    return c;
  })();

  window.Art = {
    T, crop, recolor, ROOF, ground, building, tree, bush, cherryBush, cherryStump, cherryLog, cherryFlower, beehive, stump2, blanket, basket, sunflower, flower, mushroom, rock, log, stump, pot, chest, chicken, cow, fence,
    signBoard, flagKR, flagJP, flagOverlay, blobs, fishImg, dith, water: SP.water,
  };
})();
