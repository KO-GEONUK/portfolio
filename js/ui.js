// 画面の上に重なるUI：上部バー、説明パネル（上部にドット絵のミニアニメ）、トースト、地図、エンディング、履歴書ビュー。
(function () {
  const PF = window.PF, Cat = window.Cat, A = window.Art, I = window.Icons, { mk } = window.Pix;
  const $ = s => document.querySelector(s);
  let lang = 'ko';
  let panelScene = null;
  const ui = () => PF.ui[lang];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ───── トースト ─────
  let toastTimer = 0;
  function toast(msg, ms = 2400) {
    const el = $('#toast');
    el.innerHTML = I.rich(msg); el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  // ───── 上部バー ─────
  // 中身が変わったときだけ書きかえる（毎回書きかえると、アイコンの絵が読み直されてちらつく・はねる）
  const setH = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
  // 言語を切り替えても上のバーの札の幅が変わらない（となりが動かない）ように、もう一方の言語の文言を見えないまま重ねておく
  const other = () => PF.ui[lang === 'ko' ? 'ja' : 'ko'];
  const dual = (a, b) => `<span class="dual"><span>${a}</span><span aria-hidden="true">${b}</span></span>`;
  function hud(s) {
    const u = ui(), o = other();
    document.documentElement.lang = u.htmlLang;
    setH($('#brand'), I.rich(u.brand));
    setH($('#progress'), I.html('check') + ` ${dual(esc(u.visited), esc(o.visited))} ` + `<b class="num">${s.visited}/${s.total}</b>`);
    // さかなの数：ほかの札と同じ大きさ。アイコンは動かさない（説明の小窓は出さない）
    const fc = $('#fishc');
    setH(fc, I.html('fish') + `<b class="num">${s.fish}<i>/${s.fishTotal}</i></b>`);
    fc.setAttribute('aria-label', u.fishLabel + ' ' + s.fish + '/' + s.fishTotal);
    fc.classList.toggle('full', s.fish === s.fishTotal);
    const next = $('#next');
    if (s.next) { setH(next, `<span class="lbl">${dual(esc(u.nextShort), esc(o.nextShort))}</span> <span class="nt">${s.nextNum} ${dual(I.rich(s.next), I.rich(s.nextAlt || s.next))}</span>`); next.classList.remove('done'); }
    else { setH(next, dual(I.rich('🎉 ' + u.allVisited), I.rich('🎉 ' + o.allVisited))); next.classList.add('done'); }
    setH($('#secretBtn'), dual(I.rich(u.secretBtn), I.rich(o.secretBtn)) + '<kbd>F</kbd>');   // ショートカットのキーを小さく添える（F・Q・R）
    $('#secretBtn').hidden = !s.secret;
    $('#autoBtn').hidden = !s.auto; setH($('#autoBtn'), I.rich(u.autoBar) + '<kbd>Q</kbd>');
    setH($('#resumeBtn'), `<span class="rl">${dual(esc(u.resumeBtn), esc(o.resumeBtn))}</span><span class="rs">${dual(esc(u.resumeShort), esc(o.resumeShort))}</span><kbd>R</kbd>`);   // rs：せまいとき用の短い名前
    const fab = $('#autoFab');                 // 左下の「自動で見てまわる」（自動モード中は「やめる」）。窓・ゲーム・エンディングが開いているあいだは隠す
    fab.hidden = !s.started || !!s.modal; fab.classList.toggle('on', !!s.auto); setH(fab, (s.auto ? dual(I.rich(u.autoStop), I.rich(o.autoStop)) : dual(I.rich(u.autoStart), I.rich(o.autoStart))) + '<kbd>Q</kbd>');
    fitBar();
  }
  // 「つぎ」の札：名前が入りきらないとき（または右のボタンがはみ出すとき）は、札ごと隠す（頭の上の矢印で分かる）
  function fitBar() {
    const b = $('#bar'), n = $('#next');
    n.classList.remove('squeeze'); b.classList.remove('tight');
    if (b.scrollWidth > b.clientWidth + 1) b.classList.add('tight');   // 右のボタンがはみ出す：「履歴書」だけの短い名前に
    const nt = n.querySelector('.nt'), cut = nt && nt.scrollWidth > nt.clientWidth + 1;   // 名前が入りきらず「…」になる（名前は一つのかたまりなので、切れると読めない）
    if (n.offsetWidth && (cut || b.scrollWidth > b.clientWidth + 1)) n.classList.add('squeeze');
  }
  addEventListener('resize', fitBar);

  // ───── 説明パネル ─────
  const panel = () => $('#panel');
  function openPanel(title, html, scene, extra) {
    const p = panel();
    p.querySelector('h2').innerHTML = I.rich(title);
    const body = p.querySelector('.body');
    body.innerHTML = I.rich(html, false).replace(/(<span data-an="(\d)"[^>]*>)/g, (m, tag, i) => tag + I.animal(+i));   // 確率の表：生きものは名前のかわりに絵で。本文の絵文字も、合うドット絵に
    // 期間・役割・技術の行（・区切り）は、小さな札に分けて並べる（文言はそのまま）
    body.querySelectorAll('p.meta').forEach(m => { const parts = m.innerHTML.split(/\s+[·・]\s*|\s*[·・]\s+/); if (parts.length > 1) m.innerHTML = parts.map(t => `<span>${t}</span>`).join(''); });
    p.querySelector('.close').textContent = ui().close;
    const play = p.querySelector('.play');
    play.hidden = !extra; if (extra) { play.innerHTML = I.rich(extra.label); play.onclick = extra.fn; }
    play.classList.toggle('swap', !!(extra && extra.left));   // 「エンディングをもう一度」は左下（エンディングの「はじめの家の説明を見る」と同じ位置）
    p.querySelector('.body').scrollTop = 0;
    panelScene = scene || 'home';
    p.classList.toggle('prof', panelScene === 'secret');   // プロフィールは地図を大きめに
    p.classList.add('open');
    sizeScene();
  }
  function closePanel() { panel().classList.remove('open'); panelScene = null; }
  // プロフィールの趣味②「一緒に遊びませんか？」：押すとすぐ Discord の ID をコピーし、横に結果を出す（Tab → Space / Enter でも押せる）
  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) { /* file:// などで使えないときは下へ */ }
    const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* 無視 */ } ta.remove(); return ok;
  }
  panel().querySelector('.body').addEventListener('click', async e => {
    const btn = e.target.closest('.dcbtn'); if (!btn) return;
    const ok = await copyText(PF.discord), row = btn.closest('.dcrow');
    let out = row.querySelector('.dcbox');
    if (!out) { out = document.createElement('span'); out.className = 'dcbox'; out.setAttribute('role', 'status'); row.appendChild(out); }
    // コピーできなかったときも ID は見せる（選んでコピーできるように）
    out.innerHTML = esc((ok ? ui().dcCopied : ui().dcFail)).replace('{id}', `<span class="dcid">${esc(PF.discord)}</span>`);
    out.classList.toggle('ok', ok);
  });
  const isPanelOpen = () => panel().classList.contains('open');

  // シーンは高さ SH ドットで描き、CSS で整数倍に拡大（ドットのまま）
  const SH = 88;
  function sizeScene(cv = $('#scene')) {
    if (!cv.clientHeight || (cv.id === 'scene' && panelScene === 'secret')) return;   // プロフィールの地図は画面の解像度で描く（drawScene）
    const w = Math.max(60, Math.round(cv.clientWidth / (cv.clientHeight / SH)));
    if (cv.width !== w || cv.height !== SH) { cv.width = w; cv.height = SH; }
  }
  window.addEventListener('resize', () => { if (panelScene) sizeScene(); if (isEndOpen()) sizeScene($('#endscene')); });

  // ───── 説明パネルの上の絵 ─────
  // 町の絵（World.full：Sprout Lands のタイル・建物・木。2倍）から、その場所のまわりを等倍で切り出し、白ねこを重ねる。文字は入れない
  const W = window.World, T = W.T;
  const loc = id => PF.locations.find(l => l.id === id);
  function town(g, w, h, cx, by) {
    const x0 = Math.max(0, Math.min(W.WW - w, Math.round(cx - w / 2))), y0 = Math.max(0, Math.min(W.WH - h, Math.round(by - h)));
    g.drawImage(W.full, x0 * 2, y0 * 2, w * 2, h * 2, 0, 0, w, h);
    return { x0, y0 };
  }
  // 場所の建物を真ん中に（下の端は入り口の前の道が少し見えるところ）。ねこの足もと（入り口）も返す
  function at(id, g, w, h) {
    const l = loc(id), o = town(g, w, h, (l.x + l.w / 2) * T, (l.y + l.h) * T + 16);
    return { fx: (l.spot[0] + 0.5) * T - o.x0, fy: (l.spot[1] + 0.8) * T - o.y0 };
  }
  const sit = (g, x, y, t) => g.drawImage(Cat.frame('idle', t / 160 | 0), Math.round(x - Cat.FOOT.x), Math.round(y - Cat.FOOT.y));
  const walk = (g, w, y, t, kind = 'run', speed = 30) => g.drawImage(Cat.frame(kind, t / (kind === 'rush' ? 40 : 90) | 0), Math.round(((t / speed) % (w + 40)) - 30 - Cat.FOOT.x), Math.round(y - Cat.FOOT.y));
  let sceneFlags = [];   // 場面の国旗は drawScene のあとで高解像度で重ねる（Art.flagOverlay）
  const flags = (g, w) => { sceneFlags.push({ lang: 'ko', x: 4, y: 4, w: 24 }, { lang: 'ja', x: w - 28, y: 4, w: 24 }); };
  const visit = id => (g, w, h, t) => { const p = at(id, g, w, h); sit(g, p.fx, p.fy, t); };
  const pass = (id, kind, speed) => (g, w, h, t) => { const p = at(id, g, w, h); walk(g, w, p.fy, t, kind, speed); };

  const SCENES = {
    home: visit('home'),
    factory: pass('factory'),
    plane(g, w, h, t) { visit('airport')(g, w, h, t); flags(g, w); },
    tokyo: pass('tokyo'),
    ai: visit('ai'),
    travel: pass('travel'),   // ⑥ フリーランス：2つのサービスをまとめた大きな家の前を、ねこが走り抜ける
    arcade(g, w, h, t) {
      const p = at('arcade', g, w, h), its = window.Games && window.Games.itemImgs;
      if (its) for (let i = 0; i < 3; i++) { const im = its[i], x = p.fx + (i - 1) * 40 + (i > 0 ? 10 : -10); g.drawImage(im, Math.round(x - im.width / 2), Math.round(p.fy - im.height + 6 - Math.abs(Math.sin(t / 250 + i)) * 4)); }
      sit(g, p.fx, p.fy, t);
    },
    skills: visit('skills'),
    calendar: visit('calendar'),
    // エンディング：はじめの家の前に帰ってきたねこ（夕方のやわらかい色を重ねる）
    ending(g, w, h, t) {
      const p = at('home', g, w, h);
      g.fillStyle = 'rgba(255,168,120,0.16)'; g.fillRect(0, 0, w, h);
      sit(g, p.fx, p.fy, t);
      sceneFlags.push({ lang: 'ko', x: 4, y: 4, w: 24 });
    },
  };

  // ───── プロフィールの上の絵：町の本当の地図（全体）と、隠れたさかなの本当の場所 ─────
  // 白ねこがさかなを一匹ずつ食べに歩き、ぜんぶ食べると、さかながまた現れて、くり返す。
  // 地図は縮小（なめらかに）、ねこ・さかなはドットのまま整数倍（ねこの絵は原本のまま。左向きは反転だけ）
  const prof = { x: W.start.x, y: W.start.y, eaten: new Set(), target: null, rest: 0.6, left: false, last: 0, pops: [], respawn: 0 };
  function profStep(dt) {
    if (prof.respawn > 0) { prof.respawn -= dt; if (prof.respawn <= 0) { prof.eaten.clear(); W.fish.forEach(f => prof.pops.push({ x: f.x, y: f.y, l: 0.5 })); prof.rest = 0.5; } return; }
    if (prof.rest > 0) { prof.rest -= dt; return; }
    if (!prof.target) {                                          // いちばん近い、まだ食べていないさかなへ
      let bd = Infinity; for (const f of W.fish) if (!prof.eaten.has(f.id)) { const d = Math.hypot(f.x - prof.x, f.y - prof.y); if (d < bd) { bd = d; prof.target = f; } }
      if (!prof.target) { prof.respawn = 1.2; return; }
    }
    const f = prof.target, dx = f.x - prof.x, dy = f.y - prof.y, d = Math.hypot(dx, dy), v = 150 * dt;
    if (Math.abs(dx) > 1) prof.left = dx < 0;
    if (d > v) { prof.x += dx / d * v; prof.y += dy / d * v; return; }
    prof.x = f.x; prof.y = f.y; prof.eaten.add(f.id); prof.pops.push({ x: f.x, y: f.y, l: 0.5, eat: true }); prof.target = null; prof.rest = 0.45;
  }
  // 地図の左：お礼の文（ことばの切れ目で折り返す）／右：見つけたさかな7匹（ふわふわ）
  function profSide(g, t, x0, w, h, s, dpr, xr) {
    const txt = ui().fishThanks, ja = lang === 'ja', fs = Math.round(Math.min(15, Math.max(12, w / dpr / 10)) * dpr);
    g.font = `800 ${fs}px "Segoe UI", "Yu Gothic UI", "Malgun Gothic", sans-serif`;
    // 韓国語はことば（空白）の切れ目で、日本語は1字ずつ（、。！は行の頭に来ないように前の行へ）
    const parts = ja ? [...txt] : txt.split(' ').map((p, i, a) => i < a.length - 1 ? p + ' ' : p);
    const lines = []; let cur = '';
    for (const p of parts) { if (cur && g.measureText(cur + p).width > w && !(ja && /^[、。！？」]$/.test(p))) { lines.push(cur.trim()); cur = p; } else cur += p; }
    if (cur) lines.push(cur.trim());
    const lh = fs * 1.35, y0 = h / 2 - (lines.length - 1) * lh / 2;
    g.fillStyle = '#ffe7a8'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, x0 + w / 2, y0 + i * lh));
    const fi = A.fishImg, n = W.fish.length, fz = Math.max(2, Math.min(3, Math.floor(w / (fi.width * 4.6) / s))), fsz = fi.width * s * fz, cols = w >= fsz * 4 + 12 * dpr ? 4 : 3, rows = Math.ceil(n / cols), gap = 4 * dpr;
    const gx = xr + (w - (cols * fsz + (cols - 1) * gap)) / 2, gy = h / 2 - (rows * fi.height * s * fz + (rows - 1) * gap) / 2;
    g.imageSmoothingEnabled = false;
    for (let i = 0; i < n; i++) {
      const c = i % cols, r = i / cols | 0, rowN = Math.min(cols, n - r * cols), ox = (cols - rowN) * (fsz + gap) / 2, bob = Math.round(Math.sin(t / 300 + i) * 1.5 * dpr);
      g.drawImage(fi, Math.round(gx + ox + c * (fsz + gap)), Math.round(gy + r * (fi.height * s * fz + gap) + bob), fsz, fi.height * s * fz);
    }
  }
  function drawProfile(cv, t) {
    const dpr = window.devicePixelRatio || 1, cw = Math.round(cv.clientWidth * dpr), chh = Math.round(cv.clientHeight * dpr);
    if (!cw || !chh) return;
    if (cv.width !== cw || cv.height !== chh) { cv.width = cw; cv.height = chh; }
    const dt = Math.min(0.05, prof.last ? (t - prof.last) / 1000 : 0); prof.last = t;
    profStep(dt);
    for (const p of prof.pops) p.l -= dt;
    prof.pops = prof.pops.filter(p => p.l > 0);
    const g = cv.getContext('2d');
    // まわり：パネルの見出しと同じ紺に、うすい星
    g.fillStyle = '#3a3058'; g.fillRect(0, 0, cw, chh);
    g.fillStyle = 'rgba(255,248,230,0.25)';
    for (let i = 0; i < 40; i++) { const x = (i * 97.3) % cw, y = (i * 53.7) % chh; if ((t / 600 + i) % 3 < 2) g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(dpr)), Math.max(1, Math.round(dpr))); }
    // 地図（縦いっぱい、木の枠）
    const pad = Math.round(8 * dpr), mh = chh - pad * 2, k = mh / W.WH, mw = Math.round(W.WW * k), mx = Math.round((cw - mw) / 2), my = pad;
    const fr = Math.round(3 * dpr);
    g.fillStyle = '#754c60'; g.fillRect(mx - fr - 1, my - fr - 1, mw + fr * 2 + 2, mh + fr * 2 + 2);
    g.fillStyle = '#c49a6c'; g.fillRect(mx - fr, my - fr, mw + fr * 2, mh + fr * 2);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(W.full, mx, my, mw, mh);
    g.imageSmoothingEnabled = false;
    const X = x => mx + x * k, Y = y => my + y * k;
    const s = Math.max(1, Math.round(dpr * (cv.clientHeight >= 140 ? 1 : 0.67)));   // ドットの倍率（整数）
    const side = mx - fr - pad * 2, wide = side >= 120 * dpr;
    const pnl = panel(); if (pnl.classList.contains('pwide') !== wide) pnl.classList.toggle('pwide', wide);   // 広いときは、本文の上のお礼の一行を隠す（地図の左に出す）
    if (wide) profSide(g, t, pad, side, chh, s, dpr, mx + mw + fr + pad);
    // さかな（ふわふわ。食べられたものは消える）
    const fi = A.fishImg;
    for (const f of W.fish) {
      if (prof.eaten.has(f.id) || prof.respawn > 0) continue;
      const bob = Math.round(Math.sin(t / 300 + f.id) * 1.5) * s;
      g.drawImage(fi, Math.round(X(f.x) - fi.width * s / 2), Math.round(Y(f.y) - fi.height * s - 2 * s + bob), fi.width * s, fi.height * s);
    }
    // 食べたとき・現れたときの、きらっとした粒
    for (const p of prof.pops) {
      const e = 1 - p.l / 0.5, n = 8;
      g.fillStyle = p.eat ? '#fff6a8' : '#9fe8ff';
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = (3 + e * 9) * s; g.fillRect(Math.round(X(p.x) + Math.cos(a) * r), Math.round(Y(p.y) - 4 * s + Math.sin(a) * r), s, s); }
    }
    // 白ねこ
    const moving = prof.target && prof.rest <= 0 && prof.respawn <= 0;
    const img = moving ? Cat.frame('run', t / 90 | 0, prof.left) : Cat.frame('idle', t / 160 | 0, prof.left);
    const fx = prof.left ? Cat.W - 1 - Cat.FOOT.x : Cat.FOOT.x;
    g.drawImage(img, Math.round(X(prof.x) - fx * s), Math.round(Y(prof.y) - Cat.FOOT.y * s), Cat.W * s, Cat.H * s);
  }

  function drawScene(t) {
    for (const [cv, scene] of [[$('#scene'), panelScene], [$('#endscene'), isEndOpen() ? 'ending' : null]]) {
      if (scene === 'secret' && cv.id === 'scene') { if (cv._flagKey) A.flagOverlay(cv, []); drawProfile(cv, t); continue; }
      if (!scene || !cv.height) { if (cv._flagKey) A.flagOverlay(cv, []); continue; }
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, cv.width, cv.height);
      sceneFlags = [];
      (SCENES[scene] || SCENES.home)(g, cv.width, SH, t);
      A.flagOverlay(cv, sceneFlags);
    }
  }

  // ───── 大きい地図（ワープ） ─────
  let mapPick = null;
  function openMap(full, items, sel, onPick, locked) {
    mapPick = onPick;
    const el = $('#mapov');
    el.querySelector('h3').innerHTML = I.rich(locked ? ui().mapTitleLocked : ui().mapTitle);
    el.querySelector('.hint').textContent = locked ? ui().mapHintLocked : ui().mapHint;
    const cv = el.querySelector('canvas'), g = cv.getContext('2d');
    cv.width = full.width; cv.height = full.height;
    g.drawImage(full, 0, 0);
    const pins = el.querySelector('.pins');
    pins.innerHTML = '';
    items.forEach((it, i) => {
      const b = document.createElement('button');
      b.className = 'pin'; b.style.left = (it.fx * 100) + '%'; b.style.top = (it.fy * 100) + '%';
      b.innerHTML = I.rich(it.label); b.dataset.i = i;
      b.addEventListener('click', () => mapPick && mapPick(i));
      pins.appendChild(b);
    });
    setMapSel(sel);
    el.classList.add('open');
  }
  function setMapSel(i) { document.querySelectorAll('#mapov .pin').forEach((b, k) => b.classList.toggle('sel', k === i)); }
  function closeMap() { $('#mapov').classList.remove('open'); }
  const isMapOpen = () => $('#mapov').classList.contains('open');

  // ───── エンディング ─────
  let endArgs = null;   // 言語を切り替えたら、同じボタンのまま作り直す
  function openEnding(onResume, onStay, onHome) {
    endArgs = [onResume, onStay, onHome];
    const el = $('#ending'), u = ui();
    el.querySelector('h2').innerHTML = I.rich(u.endTitle);
    el.querySelector('.body').innerHTML = PF.ending[lang];
    const [b0, b1, b2] = el.querySelectorAll('.foot button');
    b0.innerHTML = I.rich(u.endHome); b0.onclick = onHome;   // 左下：はじめの家の説明へ（家の窓の「エンディングをもう一度」と対になる）
    b1.textContent = u.endResume; b2.textContent = u.endStay;
    b1.onclick = onResume; b2.onclick = onStay;
    el.classList.add('open');
    sizeScene($('#endscene'));
  }
  function closeEnding() { $('#ending').classList.remove('open'); }
  function isEndOpen() { return $('#ending').classList.contains('open'); }

  // ───── 記録（Top 10）─────
  // 냥이의 놀이터の順位表：「일반 / 도파민」の札で切り替えられる（game は 'merge_normal'（일반）か 'merge'（도파민））
  async function renderBoard(box, game, hi = -1, msg, adminNote) {
    const rows = await window.Leaderboard.list(game), u = ui(), calm = game === 'merge_normal';
    const tabs = `<span class="lbtabs"><button type="button" data-g="merge_normal" class="${calm ? 'on' : ''}">${esc(u.calmRank)}</button><button type="button" data-g="merge" class="${calm ? '' : 'on'}">${I.html('bolt')} ${esc(u.dopaRank)}</button></span>`;
    box.innerHTML = (msg ? `<b class="lbmsg">${esc(msg)}</b>` : '') + `<b class="lbt">${I.rich(u.lbTitle)}</b>` + tabs +
      (rows.length
        ? `<ol class="lb">${rows.map((r, i) => `<li class="${i === hi ? 'me' : ''}"><span class="rk">${i + 1}</span><span class="nm">${esc(r.name)}</span><span class="pt">${(+r.score || 0).toLocaleString('en-US')}</span></li>`).join('')}</ol>`
        : `<p class="lbempty">${esc(u.lbEmpty)}</p>`) +
      `<small class="lbnote">${esc(u.lbNote)}</small>`;
    box.querySelectorAll('.lbtabs button').forEach(b => b.addEventListener('click', e => { e.currentTarget.blur(); if (b.dataset.g !== game) renderBoard(box, b.dataset.g); }));
    if (window.LBAdmin) window.LBAdmin.decorate(box, rows, note => renderBoard(box, game, hi, msg, note), adminNote, game);   // ?admin のときだけ
  }

  // ───── 履歴書ビュー ─────
  let resumeLangChange = null;
  function renderResume() {
    const u = ui();
    const byId = id => PF.locations.find(l => l.id === id);
    const head = lang === 'ja'
      ? `<h1>高 建旭（コ・ゴヌク / KO GEONUK）</h1><p class="role">${u.subtitle}</p>`
      : `<h1>고건욱 (KO GEONUK)</h1><p class="role">${u.subtitle}</p>`;
    const secs = PF.resume.map(s => `<section><h2>${s.h[lang]}</h2>${byId(s.loc).body[lang]}${s.add ? s.add[lang] : ''}</section>`).join('');
    $('#resume .sheet').innerHTML =
      `<div class="tools"><button class="back">${u.backToGame}</button>
        <span class="rlang"><button data-l="ko" class="${lang === 'ko' ? 'on' : ''}">한국어</button><button data-l="ja" class="${lang === 'ja' ? 'on' : ''}">日本語</button></span>
        <button class="print">${u.print}</button></div>` +
      head + `<p class="contact"><a href="mailto:${PF.email}">${PF.email}</a>　GitHub <a href="${PF.github}" target="_blank" rel="noopener">${PF.github.replace('https://', '')}</a></p><p class="intro">${PF.resumeIntro[lang]}</p>` + secs;
    $('#resume .back').addEventListener('click', closeResume);
    $('#resume .print').addEventListener('click', () => window.print());
    document.querySelectorAll('#resume .rlang button').forEach(b => b.addEventListener('click', () => resumeLangChange && resumeLangChange(b.dataset.l)));
  }
  function openResume() { renderResume(); $('#resume').classList.add('open'); $('#resume').scrollTop = 0; }
  function closeResume() { $('#resume').classList.remove('open'); }
  const isResumeOpen = () => $('#resume').classList.contains('open');

  function setLang(l) { lang = l; if (isResumeOpen()) renderResume(); if (isEndOpen() && endArgs) openEnding(...endArgs); }

  window.UI = {
    toast, hud, openPanel, closePanel, isPanelOpen, drawScene, openResume, closeResume, isResumeOpen, setLang,
    openMap, setMapSel, closeMap, isMapOpen, renderBoard, openEnding, closeEnding, isEndOpen,
    onResumeLang(fn) { resumeLangChange = fn; },
  };
})();
