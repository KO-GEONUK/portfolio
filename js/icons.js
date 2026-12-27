// 文字の中の絵文字を、Sprout Lands（UI Pack の Icons・Emoji_Spritesheet、各パックの小物）のドット絵に置き換える。
// 合う絵がない絵文字は、そのまま少し小さく出す（.emo）。国旗は別（art.js の図形）。
(function () {
  const SP = window.Sprout, { mk } = window.Pix;
  // いなずま（ラッシュ・도파민）：パックに合う絵がないので、ここで16×16のドット絵をかく（o：ふち、y：明るい色、a：かげ）
  const bolt = mk(16, 16);
  ['.......ooooo....', '......oyyyyo....', '......oyyyo.....', '.....oyyyyo.....', '.....oyyyo......', '....oyyyyoooo...', '....oyyyyyyyo...', '....oooayyyo....', '......oyyyo.....', '......oyyo......', '.....oyyao......', '.....oyao.......', '....oyao........', '....oao.........', '....oo..........', '................']
    .forEach((row, y) => [...row].forEach((c, x) => { if (c === '.') return; const q = bolt.getContext('2d'); q.fillStyle = { o: '#754c60', y: '#ffb347', a: '#e8763c' }[c]; q.fillRect(x, y, 1, 1); }));
  // key: [画像, sx, sy, w, h]
  const DEF = {
    cat: [SP.catIdle, 7, 11, 16, 12],          // 主人公の白ねこ（ikoiku。1コマ目の絵の部分だけ。キャンバス用）
    home: [SP.uiIcons, 272, 32, 16, 16],       // 家（こげ茶）
    work: [SP.uiEmoji, 32, 512, 32, 32],       // かなづち
    sky: [SP.uiEmoji, 32, 576, 32, 32],        // 雲（空港）
    sakura: [SP.cherryBiom, 32, 32, 16, 16],   // 桜の花（日本）
    ai: [SP.uiEmoji, 128, 352, 32, 32],        // 小さなロボット
    sun: [SP.uiEmoji, 0, 576, 32, 32],         // お日さま（旅行）
    game: [SP.uiEmoji, 0, 352, 32, 32],        // ゲームパッド
    star: [SP.uiSpecial, 0, 16, 16, 16],       // 星（スキル）
    trophy: [SP.uiIcons, 208, 16, 16, 16],
    check: [SP.uiIcons, 192, 32, 16, 16],      // チェック（こげ茶。訪問した数）
    info: [SP.uiIcons, 208, 0, 16, 16],        // ？（ランキング・確率）
    heart: [SP.uiEmoji, 96, 256, 32, 32],
    fish: [SP.fishSprites, 96, 0, 16, 16],
    basket: [SP.piknikBasket, 0, 0, 16, 16],
    chest: [SP.chestGolden, 8, 18, 16, 14],
    chick: [SP.uiEmoji, 0, 544, 32, 32],
    moon: [SP.uiEmoji, 128, 576, 32, 32],
    sprout: [SP.uiEmoji, 0, 384, 32, 32],
    invader: [SP.uiEmoji, 0, 320, 32, 32],     // ゲームの宇宙人（趣味のゲーム）
    wheat: [SP.uiEmoji, 32, 416, 32, 32],      // 麦（ご飯）
    // にゃんルーレットの結果の絵
    can: [SP.uiEmoji, 64, 512, 32, 32],        // じょうろ（ちびっ子おそうじ）
    coin: [SP.uiEmoji, 32, 256, 32, 32],       // 金のコイン（スコア2倍）
    gstar: [SP.uiEmoji, 128, 256, 32, 32],     // 金の星（金色かくてい・金色の生きもの）
    catPunch: [SP.uiEmoji, 128, 160, 32, 32],  // おこったねこ（ねこパンチ）
    catEx: [SP.uiEmoji, 64, 160, 32, 32],      // 「！」のびっくりねこ（흔들림）
    catX: [SP.uiEmoji, 32, 192, 32, 32],       // 目が×の ふらふらねこ（キャラクター消し）
    catQ: [SP.uiEmoji, 0, 192, 32, 32],        // はてなのねこ（はずれ：つぎを隠す）
    clover: [SP.uiEmoji, 64, 384, 32, 32],     // 四つ葉（ルーレット）
    cloverC: [SP.uiEmoji, 70, 384, 26, 26, [[0, 23, 3, 3]]],   // 四つ葉の葉だけ（左下のきらきらを外して、まん中に来るように。最後は消す範囲）
    crown: [SP.uiIcons, 224, 16, 16, 16],      // 王冠（順位表の1位）
    bolt: [bolt, 0, 0, 16, 16],
    bee: [SP.bee, 0, 0, 16, 16],               // ミツバチ（ミツバチ消し）
    // 確率の表の生きもの（まわりの余白は切る）
    anBee: [SP.bee, 0, 0, 16, 16, 'trim'], anSpider: [SP.spiderGrey, 0, 0, 16, 16, 'trim'], anMouse: [SP.mouse, 0, 16, 16, 16, 'trim'], anFrog: [SP.frog, 0, 32, 16, 16, 'trim'],
    anBat: [SP.batSmall, 0, 0, 32, 32, 'trim'], anCat: [SP.catIdle, 0, 0, 32, 32, 'trim'], anChicken: [SP.chicken, 0, 0, 16, 16, 'trim'], anCow: [SP.cow, 0, 0, 32, 32, 'trim'],
    rock: [SP.biom, 128, 16, 16, 16],          // 石（ルーレットの石ころ）
  };
  const EMO = {
    '🐱': 'cat', '🐾': 'cat', '🏠': 'home', '💼': 'work', '🛫': 'sky', '🛬': 'sky', '🗾': 'sakura', '🤖': 'ai', '✈️': 'sun', '✈': 'sun',
    '🕹️': 'game', '🕹': 'game', '📜': 'star', '🏆': 'trophy', '🐟': 'fish', '🧺': 'basket', '💰': 'chest', '🎉': 'heart', '🌙': 'moon', '🌉': 'sprout',
    '🎮': 'game', '🖥️': 'invader', '🖥': 'invader', '⚙️': 'work', '⚙': 'work', '🍚': 'wheat',
    '🚿': 'can', '🌱': 'sprout', '🪙': 'coin', '⭐': 'gstar', '😾': 'catPunch', '🙈': 'catQ', '😵': 'catX', '🙀': 'catEx', '🎡': 'clover', '🐝': 'bee', '🎰': 'chest', '🪨': 'rock', '💥': 'catPunch', '🍀': 'clover',
    '✨': 'sun', '⚡': 'bolt', '👑': 'crown',   // ✨ はフィーバー（スペシャルスロットのお日さまと同じ絵）
  };
  const cache = {};
  // 余白を切って、4倍に拡大（小さく表示してもドットがそろう）
  function trim(c) {
    const { width: w, height: h } = c, d = c.getContext('2d').getImageData(0, 0, w, h).data;
    let l = w, t = h, r = 0, b = 0;
    for (let i = 0; i < w * h; i++) if (d[i * 4 + 3]) { const x = i % w, y = i / w | 0; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    const W = r - l + 1, H = b - t + 1, o = mk(W * 4, H * 4), q = o.getContext('2d');
    q.imageSmoothingEnabled = false; q.drawImage(c, l, t, W, H, 0, 0, W * 4, H * 4);
    return o;
  }
  function canvas(key) {
    if (cache[key]) return cache[key];
    const [img, sx, sy, w, h, clear] = DEF[key], c = mk(w, h), q = c.getContext('2d');
    q.drawImage(img, sx, sy, w, h, 0, 0, w, h);
    if (clear === 'trim') return (cache[key] = trim(c));
    if (clear) for (const r of clear) q.clearRect(...r);
    return (cache[key] = c);
  }
  const urls = {};
  const url = key => urls[key] || (urls[key] = canvas(key).toDataURL());
  // 「わたしのねこ」は主人公の白ねこ（ikoiku WhiteCat）。待機のコマのうち、足まで見える 0 と 5 を CSS で交互に出す（2〜4 はしゃがんで足がかくれるので使わない。原本はそのまま、2倍に拡大して切り出すだけ）
  const st = document.createElement('style');
  st.textContent = `.wcat { display: inline-block; width: 36px; height: 28px; vertical-align: -0.45em; background: url(${window.SPROUT_SRC.catIdle}) no-repeat;
    background-size: 64px 384px; background-position: -12px -18px; image-rendering: pixelated; animation: wcat 1.4s steps(1) infinite; margin: -8px -2px -4px; flex: none; }
@keyframes wcat { 0% { background-position: -12px -18px; } 50% { background-position: -12px -338px; } }`;
  document.head.appendChild(st);
  const html = key => key === 'cat' ? '<span class="wcat" aria-hidden="true"></span>'
    : `<img class="pxi${DEF[key][5] !== 'trim' && DEF[key][3] <= 16 ? ' px16' : ''}" src="${url(key)}" alt="">`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const RE = /(\p{Extended_Pictographic}️?)/u;
  // 文字列 → HTML（絵文字はドット絵か、小さめの絵文字に）。escape: false なら、もとの HTML をそのまま使う
  function rich(text, escape = true) {
    return String(text).split(RE).map((part, i) => {
      if (i % 2 === 0) return escape ? esc(part) : part;
      const k = EMO[part] || EMO[part.replace('️', '')];
      return k ? html(k) : `<span class="emo">${part}</span>`;
    }).join('');
  }
  // キャンバス用：先頭の絵文字を絵に。{ icon: canvas | null, emoji: 文字 | '', text: 残り }
  function lead(text) {
    const m = String(text).match(/^(\p{Extended_Pictographic}️?)\s*/u);
    if (!m) return { icon: null, emoji: '', text: String(text) };
    const k = EMO[m[1]] || EMO[m[1].replace('️', '')];
    return { icon: k ? canvas(k) : null, emoji: k ? '' : m[1], text: String(text).slice(m[0].length) };
  }
  const keyOf = e => EMO[e] || EMO[e.replace('️', '')];
  const animals = ['anBee', 'anSpider', 'anMouse', 'anFrog', 'anBat', 'anCat', 'anChicken', 'anCow'];   // 確率の表の順（小さい順）
  const animal = i => html(animals[i]);
  window.Icons = { animal, canvas, html, rich, lead, keyOf };
})();
