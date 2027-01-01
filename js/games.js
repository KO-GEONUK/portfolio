// ミニゲーム：🐾 냥이의 놀이터／にゃんの遊び場（小物を落として、同じもの同士をくっつけるパズル。記録は Leaderboard へ）。
// 小さなドットの画面を考え、キャンバスは枠いっぱいに拡大して描く（倍率は整数でなくてもよい。絵は最近傍でぼかさない）。文字（点数のポップなど）も同じキャンバスにくっきり描く。
// モードは「일반」（ふつうに合体するだけ）と「도파민」（ルーレット・スロットなど）。ベストスコア・つづきの判・順位表はモードごとに別。
(function () {
  const PF = window.PF, Cat = window.Cat, { mk } = window.Pix;
  const $ = s => document.querySelector(s);
  const el = $('#mg'), cv = el.querySelector('canvas'), g = cv.getContext('2d');
  // キャンバスの文字：絵文字のところは、文字のかわりにドット絵をならべてかく（パソコンごとの絵文字を出さない）
  {
    const EMOJI = /(\p{Extended_Pictographic}\uFE0F?)/u, fill = g.fillText.bind(g), stroke = g.strokeText.bind(g), meas = g.measureText.bind(g);
    const split = t => { const p = String(t).split(EMOJI); return p.length > 1 && p.some((q, i) => i % 2 && window.Icons.keyOf(q)) ? p.map((q, i) => ({ t: q, k: i % 2 ? window.Icons.keyOf(q) : null })).filter(q => q.t) : null; };
    const size = () => Math.round(parseFloat(g.font.match(/([\d.]+)px/)[1]) * 1.3);
    const width = ps => ps.reduce((a, q) => a + (q.k ? size() + 1 : meas(q.t).width), 0);
    const draw = (raw, icons) => (t, x, y, max) => {
      const ps = split(t); if (!ps) return max === undefined ? raw(t, x, y) : raw(t, x, y, max);
      const w = width(ps), z = max < w ? max / w : 1, al = g.textAlign, s = size(), sm = g.imageSmoothingEnabled;
      g.save(); g.translate(x, y); g.scale(z, 1); g.textAlign = 'left'; g.imageSmoothingEnabled = false;
      let cx = al === 'center' ? -w / 2 : al === 'right' ? -w : 0;
      for (const q of ps) {
        if (!q.k) { raw(q.t, cx, 0); cx += meas(q.t).width; continue; }
        if (icons) g.drawImage(window.Icons.canvas(q.k), Math.round(cx), g.textBaseline === 'top' ? -1 : -Math.round(s / 2), s, s);
        cx += s + 1;
      }
      g.restore(); g.imageSmoothingEnabled = sm;
    };
    g.fillText = draw(fill, true); g.strokeText = draw(stroke, false);
    g.measureText = t => { const ps = split(t); return ps ? { width: width(ps) } : meas(t); };
  }
  const wrap = el.querySelector('.mgwrap'), resultEl = el.querySelector('.result');
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 無視 */ } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);

  let cur = null, lang = 'ko', opts = null, last = 0, raf = 0, demo = false;   // demo：自動で遊ぶ（確認用）
  let Z = 1;                                     // キャンバスの1ドット＝Z デバイスピクセル
  const u = () => PF.ui[lang];
  // 言語を切り替えても見出しの札の幅が変わらないように、もう一方の言語の文言を見えないまま重ねる（広いほうの幅になる）
  const o = () => PF.ui[lang === 'ko' ? 'ja' : 'ko'];
  const dual = (a, b) => `<span class="dual"><span>${a}</span><span aria-hidden="true">${b}</span></span>`;

  // ───── 共通：画面の大きさ・案内・結果 ─────
  // 枠いっぱいに拡大する（小さな画面でも余白を残さない。整数倍でなくても、絵は最近傍なのでぼけない）
  function fit() {
    if (!cur) return;
    const aw = wrap.clientWidth - 8, ah = wrap.clientHeight - 8, dpr = window.devicePixelRatio || 1;
    const s = Math.max(0.5, Math.min(aw / cur.BW, ah / cur.BH));   // CSS の倍率
    Z = s * dpr;
    cv.width = Math.round(cur.BW * Z); cv.height = Math.round(cur.BH * Z);
    cv.style.width = cv.width / dpr + 'px'; cv.style.height = cv.height / dpr + 'px';
  }
  // 窓の大きさが変わったら：すぐに拡大率を合わせ、少し落ち着いてから（0.18秒）配置が変わるなら、判をそのまま新しい配置で作り直す（うすく消えて出る）
  let relayT = 0;
  function onResize() { fit(); clearTimeout(relayT); relayT = setTimeout(relayout, 180); }
  function relayout() {
    if (!cur || !cur.layout || opts.layout || asking() || resultEl.classList.contains('show')) return;   // 確かめの小窓・結果のあいだは変えない
    const aw = wrap.clientWidth - 8, ah = wrap.clientHeight - 8, lk = pickLayout(aw, ah);
    if (lk === cur.layout && (!LAYOUTS[lk].grow || Math.abs(growOf(lk, aw, ah) - (cur.grow || 0)) < 6)) return;   // wide・compact：縦の余りが大きく変わったら（全画面など）作り直す
    cv.classList.add('swap');
    setTimeout(() => {
      if (cur && cur.layout) { if (cur.persist) cur.persist(); const kind = cur.kind; cur = make(kind, cur.mode); fit(); head(); }
      cv.classList.remove('swap');
    }, 150);
  }
  addEventListener('resize', onResize);
  if (window.ResizeObserver) new ResizeObserver(onResize).observe(wrap);   // 見出しが2行になったときなど、枠の大きさが変わったら合わせ直す
  addEventListener('pagehide', () => { if (cur && cur.persist) cur.persist(); });   // ページを離れるときも途中の判を残す

  // spec()：{ title, lines, buttons: [[文言, 押したとき, 主ボタンか]] } を返す関数（言語を切り替えたら、もう一度呼んで文言だけ作り直す）
  let resSpec = null, spaceOk = 0;   // spaceOk：この時刻までは、結果の小窓で Space を受けない（連打のままゲームオーバーになると、記録を残す前に「もう一度」が押されていた）
  function showResult(spec, keepFocus) {
    resSpec = spec;
    const { title, lines, buttons } = spec(), lbx = keepFocus ? resultEl.querySelector('.lbx') : null;   // 言語の切り替えのときは、順位表の欄をそのまま残す
    resultEl.innerHTML = `<h4>${window.Icons.rich(title)}</h4>` + lines.map(l => `<p>${l}</p>`).join('') + `<div class="btns"></div>`;
    const box = resultEl.querySelector('.btns');
    if (lbx) resultEl.insertBefore(lbx, box);
    buttons.forEach(([label, fn, main]) => {
      const b = document.createElement('button'); b.textContent = label; if (main) b.className = 'main';
      b.addEventListener('click', fn); box.appendChild(b);
    });
    resultEl.classList.add('show'); if (!keepFocus) spaceOk = performance.now() + 1000;
    const first = box.querySelector('.main') || box.querySelector('button'); if (first && !keepFocus) setTimeout(() => first.focus(), 30);
  }
  const hideResult = () => { resultEl.classList.remove('show'); resSpec = null; };
  // 確かめの小窓（ブラウザの confirm の代わり。木の札の見た目）。開いているあいだはゲームを止める
  const askEl = document.createElement('div'); askEl.className = 'ask'; wrap.appendChild(askEl);
  // qKey・subKey は PF.ui の文言のキー（言語を切り替えたら作り直す）
  let askSpec = null;
  function ask(qKey, subKey, onOk, keepFocus, lab) {   // lab：{ ok, no } ボタンの文言のキー（なければ 확인 / 취소）
    askSpec = [qKey, subKey, onOk, lab];
    askEl.innerHTML = `<div class="abox"><h4>${esc(u()[qKey])}</h4><p>${esc(u()[subKey])}</p><div class="btns"><button class="main ok">${esc(u()[lab ? lab.ok : 'ok'])}</button><button class="no">${esc(u()[lab ? lab.no : 'cancel'])}</button></div></div>`;
    askEl.querySelector('.ok').addEventListener('click', () => { hideAsk(); onOk(); });
    askEl.querySelector('.no').addEventListener('click', hideAsk);
    askEl.classList.add('show');
    if (!keepFocus) setTimeout(() => askEl.querySelector('.no').focus(), 30);
  }
  const hideAsk = () => askEl.classList.remove('show');
  const asking = () => askEl.classList.contains('show');
  // にゃんルーレット：5つの同じ大きさの扇形の盤（10000点ごとに、上の矢印の下で盤がその場で回って止まる。描くのは makeMerge）
  const RL = PF.roulette, TOPA = -Math.PI / 2, TAU = Math.PI * 2;   // 扇形の大きさ＝確率（w。スペシャルスロットだけ細い）
  const RLW = RL.map(q => q.w ?? 1), RLWS = RLW.reduce((a, w) => a + w, 0);
  const RL_A = RLW.reduce((a, w) => (a.push(a[a.length - 1] + w / RLWS * TAU), a), [0]);   // 扇形の境め（矢印から時計回りの角度）
  const rlPick = () => { let v = Math.random() * RLWS, i = 0; while (i < RL.length - 1 && (v -= RLW[i]) >= 0) i++; return i; };
  const fmt = n => Math.round(+n || 0).toLocaleString('en-US');   // 点数は 1,234,567 のように
  const REEL = PF.reel;
  function reelPick(W = REEL) { let v = Math.random() * W.reduce((a, w) => a + w, 0); for (let i = 0; i < W.length; i++) { v -= W[i]; if (v < 0) return i; } return 0; }   // スロットの1つのリール（小さい生きものほど出やすい）
  // 光る段（白ねこ・ニワトリ・ウシ）は、1回のスロットで1種類だけ。あとのリールで別の光る段が出たら、光らない段（ミツバチ〜コウモリ）から選び直す（data.js の PF.slotSpin と同じ決まり）
  const GLOW = PF.glow;
  const pickLow = (W = REEL) => { let v = Math.random() * W.slice(0, GLOW).reduce((a, w) => a + w, 0); for (let i = 0; i < GLOW; i++) { v -= W[i]; if (v < 0) return i; } return 0; };
  const spinReels = (W = REEL) => PF.slotSpin(() => reelPick(W), () => pickLow(W));
  const respinPick = (a, W = REEL) => { const t = reelPick(W); return t >= GLOW && a >= GLOW && t !== a ? pickLow(W) : t; };   // 리스핀の3つ目（光る段は1回に1種類だけ）
  const SP = PF.special;                              // スペシャルスロットのごほうび（5種類）
  // 見出しの点数：狭くなると、先に「최고」の文字、つぎに「점수」の文字を CSS で隠す（数字はいつも見せる）
  function setScore(score, best) { const h = `<span class="l1">${dual(esc(u().score), esc(o().score))} </span><b>${fmt(score)}</b><span class="bs"> · <span class="l2">${dual(esc(u().best), esc(o().best))} </span><span class="bv">${fmt(best)}</span></span>`, sc = el.querySelector('.sc'); if (sc._h !== h) { sc._h = h; sc.innerHTML = h; } }

  // モード（'calm'＝일반 / 'dopa'＝도파민）。最後に選んだモードを覚えておく（確認用 ?mode=calm）。以前の 'normal'（ふつう）・'hard'（ハード）は 도파민 として読む（同じ遊び方なので）
  const normMode = m => m === 'calm' ? 'calm' : m === 'dopa' || m === 'normal' || m === 'hard' ? 'dopa' : null;
  const getMode = () => normMode(opts.mode) || normMode(load('pf5-merge-mode', 'dopa')) || 'dopa';
  try { localStorage.removeItem('pf5-merge-save-hard'); } catch (e) { /* 無視 */ }   // ハードはなくなったので、ハードの途中の判は使わない
  const Sfx = window.Sfx || { play() {}, bgm() {}, bindBtn() {} };   // 音（js/sound.js）
  let ffing = false, bgmBack = null;                // 早送り（確認用）のあいだは鳴らさない・閉じたら町の BGM に戻す
  const sfx = (n, a) => { if (!ffing) Sfx.play(n, a); };
  Sfx.bindBtn(el.querySelector('.mute'));
  function make(kind, mode) { const c = MAKERS[kind](wrap.clientWidth - 8, wrap.clientHeight - 8, mode); c.kind = kind; return c; }
  function open(kind, o) {
    if (cur) return;
    opts = o || {}; lang = opts.lang || 'ko';
    el.classList.add('open');                    // 先に開いて、枠の大きさから配置（横長・中くらい・縦長）を決める
    cur = make(kind, getMode());
    el.dataset.kind = kind;
    head();
    hideResult(); hideAsk();
    fit();
    setScore(cur.score | 0, cur.best);
    demo = +opts.demo || 0;
    ffing = true; if (opts.ff) for (let i = 0; i < opts.ff * 60 && cur; i++) cur.update(1 / 60, 0); ffing = false;
    Sfx.bgm('merge');
    last = performance.now();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  // 見出し・ボタン・下の案内（開いたときと、言語を切り替えたとき）
  function head() {
    el.querySelector('h3').innerHTML = dual(window.Icons.rich(cur.title), window.Icons.rich(`🐾 ${o().mergeName}`));
    el.querySelector('.help').innerHTML = `<span class="dual dualb"><span lang="${lang}">${esc(cur.help)}</span><span lang="${lang === 'ko' ? 'ja' : 'ko'}" aria-hidden="true">${esc(o()[cur.helpKey])}</span></span>`;   // 下の案内も、2つの言語の高いほうにそろえる
    { const sk = el.querySelector('.skip'); sk.innerHTML = `<span class="t">${dual(esc(u().close), esc(o().close))} </span>✕`; sk.title = u().close; sk.setAttribute('aria-label', u().close); }   // 狭い画面では ✕ だけ
    { const nb = el.querySelector('.new'); nb.innerHTML = `<span class="ic">↻</span><span class="t"> ${dual(esc(u().mergeNew), esc(o().mergeNew))}</span>`; nb.title = u().mergeNew; nb.setAttribute('aria-label', u().mergeNew); }   // 狭い画面では ↻ だけ
    { const t = u().details, t2 = o().details, det = el.querySelector('.det'); det.innerHTML = `${window.Icons.html('info')}<span class="t"> ${dual(esc(t), esc(t2))}</span>`; det.title = t; }   // 狭い画面ではアイコンだけ
    { const mb = el.querySelector('.mode'), d = cur.mode === 'dopa'; mb.innerHTML = `<span class="${d ? '' : 'on'}">${dual(esc(u().modeCalm), esc(o().modeCalm))}</span><i>/</i><span class="${d ? 'on' : ''}">${window.Icons.html('bolt')}<span class="mt">${dual(esc(u().modeDopa), esc(o().modeDopa))}</span></span><kbd>H</kbd>`; mb.setAttribute('aria-label', `${u().modeCalm} / ${u().modeDopa} (H)`); el.classList.toggle('dopa', d); }
    if (cur.score !== undefined) setScore(cur.score | 0, cur.best);
  }
  // 上のバーの「한/日」でゲーム中に言語を変えたとき：見出し・小窓・キャンバスの文字（つぎ・ルーレット）をその言語に
  function setLang(l) {
    if (!PF.ui[l] || l === lang) return;
    lang = l; if (opts) opts.lang = l;
    if (!cur) return;
    head();
    if (resultEl.classList.contains('show') && resSpec) showResult(resSpec, true);
    if (asking() && askSpec) ask(askSpec[0], askSpec[1], askSpec[2], true, askSpec[3]);
  }
  // 「일반 / 도파민」の切り替え：いまの判はそのモードのつづきとして残し、もう一方のモードの判（なければ新しい判）に
  function setMode(m) {
    if (!cur || !cur.mode || m === cur.mode) return;
    const go = () => { if (cur.persist) cur.persist(); save('pf5-merge-mode', m); opts.mode = m; const kind = cur.kind; cur = make(kind, m); hideResult(); fit(); head(); };
    if (cur.playing && cur.playing()) ask('modeAsk', 'modeSub', go); else go();
  }
  const toggleMode = () => cur && cur.mode && setMode(cur.mode === 'dopa' ? 'calm' : 'dopa');
  function close(res) {
    if (!cur) return;
    const c = cur; cur = null;
    if (c.persist) c.persist();                  // 途中の判はそのまま残す（次に開いたときに続きから）
    el.classList.remove('open');
    cancelAnimationFrame(raf); if (Sfx.tempo) Sfx.tempo(1); Sfx.bgm('village');
    if (opts.onClose) opts.onClose({ kind: c.kind, score: c.score | 0, best: c.best, ...res });
  }
  function loop(now) {
    if (!cur) return;
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (!asking()) cur.update(dt, now);   // 確かめの小窓のあいだは止める
    if (!cur) return;
    g.setTransform(Z, 0, 0, Z, 0, 0); g.imageSmoothingEnabled = false;
    cur.draw(now);
    raf = requestAnimationFrame(loop);
  }

  // ───── 入力 ─────
  const keys = new Set();
  addEventListener('keydown', e => {
    if (!cur) return;
    const k = e.key.toLowerCase(), typing = /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
    e.stopImmediatePropagation();
    if (k === 'e' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { if (!e.repeat && opts.onLang) opts.onLang(); e.preventDefault(); return; }   // E：言語の切り替え（ゲームの外と同じ）。Q・F・R はゲーム中は使わない
    if (asking()) { if (k === 'escape') { hideAsk(); e.preventDefault(); } return; }   // 小窓のボタンは Enter / Space で押せる
    if (k === 'escape') {   // Esc：遊んでいる途中なら、止めて「나갈까요?」と確かめる（出ても判はそのまま保存）
      if (!e.repeat) { if (cur.playing && cur.playing() && !resultEl.classList.contains('show')) ask('leaveAsk', 'leaveSub', () => close({ skipped: true }), false, { ok: 'leaveGo', no: 'leaveStay' }); else close({ skipped: true }); }
      e.preventDefault(); return;
    }
    if (k === 'h' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { if (!e.repeat) toggleMode(); e.preventDefault(); return; }   // H：일반 / 도파민
    if (resultEl.classList.contains('show')) { if (k === ' ') spaceGuard(e, typing); return; }              // 結果のボタンは Enter/Space で押せる
    if (k.startsWith('arrow') || k === ' ') e.preventDefault();
    if (k.startsWith('arrow') || k === 'a' || k === 'd') ptr.hover = false;   // キーで動かしたら、マウスの位置より優先
    keys.add(k);
    if (cur.onKey && !e.repeat) cur.onKey(k);
  }, true);
  // 結果の小窓の Space：連打が0.6秒止まるまでは効かない（Enter とクリックはいつでも効く）。名前の欄は、はじめの空白だけ入れない
  function spaceGuard(e, typing) {
    if (typing) { if (!e.target.value.trim()) e.preventDefault(); return; }
    const t = performance.now(); if (t < spaceOk) { e.preventDefault(); spaceOk = Math.max(spaceOk, t + 600); }
  }
  addEventListener('keyup', e => { keys.delete(e.key.toLowerCase()); if (cur && e.key === ' ' && resultEl.classList.contains('show')) spaceGuard(e, /^(INPUT|TEXTAREA)$/.test(e.target.tagName)); }, true);
  addEventListener('blur', () => keys.clear());
  const ptr = { on: false, x: 0, y: 0 };
  function toBuf(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cur.BW, (e.clientY - r.top) / r.height * cur.BH]; }
  cv.addEventListener('pointerdown', e => { if (!cur) return; [ptr.x, ptr.y] = toBuf(e); ptr.on = true; cv.setPointerCapture(e.pointerId); cur.onPtr && cur.onPtr('down'); });
  cv.addEventListener('pointermove', e => { if (!cur) return; [ptr.x, ptr.y] = toBuf(e); ptr.hover = true; cur.onPtr && cur.onPtr('move'); });
  const pUp = () => { if (!cur || !ptr.on) return; ptr.on = false; cur.onPtr && cur.onPtr('up'); };
  cv.addEventListener('pointerup', pUp); cv.addEventListener('pointercancel', pUp);
  const axis = (neg, pos) => (pos.some(k => keys.has(k)) ? 1 : 0) - (neg.some(k => keys.has(k)) ? 1 : 0);

  el.querySelector('.skip').addEventListener('click', () => close({ skipped: true }));
  el.querySelector('.det').addEventListener('click', () => close({ details: true }));
  el.querySelector('.mode').addEventListener('click', e => { e.currentTarget.blur(); toggleMode(); });
  el.querySelector('.new').addEventListener('click', e => { e.currentTarget.blur(); if (cur && cur.fresh) cur.fresh(); });

  // ═════════ 🐾 냥이의 놀이터（にゃんの遊び場） ═════════
  // 同じもの同士をくっつけて段を上げる。絵は Sprout Lands（Basic・Sorry Pack）の動く生きもの（からだの小さいもの → 大きいもの、同じ生きものは一度だけ）。
  // 絵は整数倍（1・2・3倍）で、段が上がるほど大きく。順位表は 'merge'。
  const K = 0.85;                                   // 丸の大きさ（箱の幅に対して小さめ）
  const RAD = [9, 11, 13, 16, 19, 23, 28, 34].map(r => r * K);
  const PTS_D = [1, 3, 6, 10, 15, 21, 28, 36].map(v => v * 20);   // 合体の点数：도파민（第12版から10倍）
  const PTS_C = [1, 3, 6, 10, 15, 21, 28, 36].map(v => v * 2);    // 일반：もとの大きさ
  const TOP_D = 5000, TOP_C = 500;                  // ウシ2頭が合体して消えるときのボーナス（도파민・일반）
  const SPR = window.Sprout, A = window.Art;
  // 絵：[画像, sx, sy, w, h, コマ数, コマ/秒, 倍率, 縦並び]。縦並び（v）はコマが下へ並ぶシート（白ねこ）で、使うコマの番号の配列（白ねこは町でダッシュしたときと同じ突進シートの 15〜25：横にのびて飛ぶコマ）
  // 꿀벌 → 거미（灰色・原本のまま） → 생쥐 → 개구리 → 박쥐 → 흰 고양이（ikoiku。絵は原本のまま、2倍に拡大するだけ） → 닭（その場で動く待機のコマ。歩かない） → 소
  const ITEMS = [[SPR.bee, 0, 0, 16, 16, 8, 10, 1], [SPR.spiderGrey, 0, 0, 16, 16, 15, 9, 1], [SPR.mouse, 0, 16, 16, 16, 13, 7, 2], [SPR.frog, 0, 32, 16, 16, 14, 7, 2],
    [SPR.batSmall, 0, 0, 32, 32, 5, 9, 2], [SPR.catRush, 0, 0, 32, 32, 11, 10, 2, [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25]], [SPR.chicken, 0, 0, 16, 16, 2, 2.5, 3], [SPR.cow, 0, 0, 32, 32, 3, 3, 2]];
  const frXY = (it, f) => it.v ? [it.sx, it.sy + it.v[f % it.v.length] * it.h] : [it.sx + f * it.w, it.sy];   // f コマ目の切り出し位置（v：縦並びのシートで使うコマの番号）
  // 丸の色：8段とも色相をはっきり分け（ピンク系は使わない）、中の生きものの色と合う色に。[中の色, 縁の色]
  // 꿀벌：はちみつの黄 / 거미：灰色（クモと同じ無彩色） / 생쥐：空色 / 개구리：みどり / 박쥐：むらさき / 흰 고양이：うすい青みどり（足が見える突進のコマなので、白い体が色づかないよう淡く） / 닭：オレンジ（とさか・くちばし） / 소：茶色
  const PLATE = [['#f6e39a', '#b8933c'], ['#e0e1e5', '#6c7180'], ['#d3e7fb', '#5b8fd0'], ['#dcedb8', '#6a8f4c'],
    ['#ddd6f2', '#6a5fa0'], ['#d6f0e8', '#5aa896'], ['#fbd9b0', '#d77a2e'], ['#e2c69c', '#8a5a3c']];
  const BOX = '#f5ecd2', LINE = '#ebdfbf';
  const ROCK = ['#e2ddd4', '#7d746c'];             // 石ころの丸（くっつかない）
  const ROCK_HITS = 10;                            // 石ころは、すぐとなりで10回合体すると割れる（残りの回数を石の上に出す）
  try { localStorage.removeItem('pf5-skin'); } catch (e) { /* 無視 */ }   // 以前のテーマの選択（いまはテーマが一つ）
  // 絵の不透明な部分（全コマを合わせた範囲）の中心を求め、丸のまん中に来るようにする
  const bboxCv = mk(64, 64), bboxG = bboxCv.getContext('2d', { willReadFrequently: true });
  function center(it) {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let f = 0; f < it.n; f++) {
      const [fx, fy] = frXY(it, f);
      bboxG.clearRect(0, 0, 64, 64); bboxG.drawImage(it.img, fx, fy, it.w, it.h, 0, 0, it.w, it.h);
      const d = bboxG.getImageData(0, 0, it.w, it.h).data;
      for (let y = 0; y < it.h; y++) for (let x = 0; x < it.w; x++) if (d[(y * it.w + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    }
    return x1 < 0 ? { cx: it.w / 2, cy: it.h / 2, bw: it.w, bh: it.h } : { cx: Math.round((x0 + x1 + 1) / 2), cy: Math.round((y0 + y1 + 1) / 2), bw: x1 - x0 + 1, bh: y1 - y0 + 1 };   // bw・bh：絵の部分の大きさ
  }
  ITEMS.forEach(([img, sx, sy, w, h, n, fps, s, v], i) => { const it = { img, sx, sy, w, h, n, fps, s, v }; ITEMS[i] = Object.assign(it, center(it)); });
  ITEMS[5].cy -= 2;   // 白ねこ：飛ぶコマまで含めた範囲の中心だと浮いて見えるので、少し下げる（原寸で2ドット）
  // 説明の画面（냥이의 놀이터）の小さな絵：生きものを丸の上に
  const itemImgs = [1, 2, 3].map(t => {
    const r = RAD[t], s = Math.ceil(r * 2) + 16, c = mk(s, s), gg = c.getContext('2d'), o = s / 2;
    const [fill, edge] = PLATE[t], it = ITEMS[t];
    gg.fillStyle = edge; gg.beginPath(); gg.arc(o, o, r, 0, Math.PI * 2); gg.fill();
    gg.fillStyle = fill; gg.beginPath(); gg.arc(o, o, r - 1.2, 0, Math.PI * 2); gg.fill();
    gg.imageSmoothingEnabled = false;
    gg.drawImage(it.img, it.sx, it.sy, it.w, it.h, Math.round(o - it.cx * it.s), Math.round(o - it.cy * it.s), it.w * it.s, it.h * it.s);
    return c;
  });

  // ───── 小物の描き方（ゲーム中・つぎ・進化の順番で共通） ─────
  const GOLD = ['#ffd84a', '#a86f00'];   // 金色の生きものの丸（中・縁）。ふつうの丸より濃い金で、外に光の輪
  function plate(t, r, gold, rock) {
    const [fill, edge] = gold ? GOLD : rock ? ROCK : PLATE[t];
    if (gold) { g.strokeStyle = '#fff3a0'; g.lineWidth = 2; g.globalAlpha *= 0.85; g.beginPath(); g.arc(0, 0, r + 1.5, 0, Math.PI * 2); g.stroke(); g.globalAlpha /= 0.85; }
    g.fillStyle = edge; g.globalAlpha *= gold ? 1 : 0.8; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.globalAlpha /= gold ? 1 : 0.8;     // 縁（段の色がひと目で分かるように濃いめ）
    const gr = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    gr.addColorStop(0, gold ? '#fffbe0' : '#fffdf4'); gr.addColorStop(0.55, fill); gr.addColorStop(1, gold ? '#f0b51e' : fill);
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r - 1, 0, Math.PI * 2); g.fill();
  }
  function sprite(t, ang, now, seed = 0) {
    const it = ITEMS[t], f = it.n > 1 ? Math.floor(now / 1000 * it.fps + seed) % it.n : 0, [fx, fy] = frXY(it, f);
    g.drawImage(it.img, fx, fy, it.w, it.h, -it.cx * it.s, -it.cy * it.s, it.w * it.s, it.h * it.s);   // 立てたまま（回さない）
  }
  // 生きものの絵を、大きさ s の四角のまん中に収めて描く（スロットのリール・キャラクタールーレット）。(0, 0) が四角の中心
  function spriteFit(t, s, now, seed = 0) {
    const it = ITEMS[t], f = it.n > 1 ? Math.floor(now / 1000 * it.fps + seed) % it.n : 0, [fx, fy] = frXY(it, f), k = s / Math.max(it.bw, it.bh);
    g.drawImage(it.img, fx, fy, it.w, it.h, -it.cx * k, -it.cy * k, it.w * k, it.h * k);
  }
  // 大きい段は、丸の上がさびしくないように小さな光を添える
  function deco(t, r, now) {
    if (t < 4) return;
    g.globalAlpha = 1; g.fillStyle = '#ffffff';
    g.fillRect(Math.round(r * 0.6), Math.round(-r * 0.68), 1, 1);   // 光は縁のそばだけ（絵の上に重ねない）
    if ((now / 700 + t) % 2 < 1) g.fillRect(Math.round(-r * 0.86), Math.round(r * 0.25), 1, 1);
  }
  // b: { x, y, t, r, a（回転）, sq（つぶれ具合）, sqA（つぶれる向き）, id }
  function drawFood(b, now, alpha = 1, scale = 1) {
    g.save(); g.globalAlpha = alpha; g.translate(b.x, b.y);
    const k = Math.max(-0.15, Math.min(0.15, b.sq || 0));   // 第50回：つぶれ・のびは 15% まで
    if (k) { g.rotate(b.sqA || 0); g.scale(1 - k, 1 + k); g.rotate(-(b.sqA || 0)); }   // 当たった向きにつぶれて、横にふくらむ
    if (scale !== 1) g.scale(scale, scale);
    if (b.q) { qPlate(b.r); g.restore(); return; }   // ランダム変身の途中：正体が出るまで「？」
    plate(b.t, b.r, b.gold, b.rock);
    if (b.rock) rockArt(b.hits, b.r); else { sprite(b.t, b.a || 0, now, (b.id || 0) * 3); deco(b.t, b.r, now); }
    if (b.gold) glint(b.r, now, b.id || 0);
    g.restore();
  }
  // 「？」の丸（ランダム変身で、正体が出る前）。大きさは今のまま
  function qPlate(r) {
    g.fillStyle = '#8a7a74'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    g.fillStyle = '#d9d2c6'; g.beginPath(); g.arc(0, 0, r - 1.2, 0, TAU); g.fill();
    g.font = '900 ' + Math.max(8, Math.round(r * 1.15)) + 'px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#754c60'; g.fillText('?', 0, 1);
  }
  // 石ころの絵（Sprout Lands の石）。ひびが増えていき、右下に「あと何回で割れるか」の数
  let rockC = null;
  function rockArt(hits, r) {
    if (!rockC) { const it = A.rock(); rockC = Object.assign({ img: it.img, sx: 0, sy: 0, w: 16, h: 16, n: 1 }); Object.assign(rockC, center(rockC)); }
    g.drawImage(rockC.img, 0, 0, 16, 16, -rockC.cx, -rockC.cy, 16, 16);
    if (hits >= 3) { g.fillStyle = '#3c3236'; g.fillRect(-1, -4, 1, 3); g.fillRect(0, -1, 1, 2); g.fillRect(1, 1, 1, 3); g.fillRect(-3, 0, 2, 1); }
    if (hits >= 6) { g.fillRect(2, -3, 1, 2); g.fillRect(3, -1, 2, 1); g.fillRect(-3, 2, 1, 2); }   // 6回目から：ひびが増える
    const left = Math.max(0, ROCK_HITS - (hits || 0)), bx = Math.round(r * 0.62), by = Math.round(r * 0.58);
    g.fillStyle = '#754c60'; g.beginPath(); g.arc(bx, by, 5.2, 0, TAU); g.fill();
    g.fillStyle = left <= 3 ? '#ffb48a' : '#fff8e6'; g.beginPath(); g.arc(bx, by, 4.2, 0, TAU); g.fill();
    g.font = '900 7px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#4a2f3c'; g.fillText(String(left), bx, by + 0.5);
  }
  // 金色の丸のきらめき（小さな十字の光が、縁のまわりで順に光る）
  function glint(r, now, seed) {
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 3; i++) {
      const ph = (now / 600 + i / 3 + seed * 0.37) % 1, a = (i / 3 + seed * 0.21) * Math.PI * 2, x = Math.round(Math.cos(a) * r * 0.78), y = Math.round(Math.sin(a) * r * 0.78);
      if (ph > 0.5) continue;
      const s = ph < 0.25 ? 1 : 2;
      g.fillRect(x, y - s, 1, s * 2 + 1); g.fillRect(x - s, y, s * 2 + 1, 1);
    }
  }

  // 配置：枠の形に合わせて、箱がいちばん大きく見えるものを選ぶ（pickLayout）
  // wide：左に野原（ねこ）・まん中に箱・右につぎとルーレット。compact：野原を省いた横長（中くらいの画面）。tall：上から ルーレットの帯・箱・ねこの草むら・進化の順番（いちばん狭い・縦長の画面）
  // 進化の順番はどれも箱の下に1列。横長は盤面の丸と同じ大きさ（1:1）、縦長は s 倍に縮めて1列に収める
  // pet：ねこが歩きまわる範囲（足もとの座標 [x, y, 幅, 高さ]）。重なっている範囲どうしを通って行き来する（池・柵・箱をよける）
  // roul：ルーレットの板（x, y, w, h）、盤の中心と半径（cx, cy, r）、結果の行（resX, resY）、次までのゲージ（barX, barY, barW）、確率表（tx, ty, cols, colW, rowH, ic＝絵の大きさ）、スロットゲージの行（sY）
  // pond：野原の池（タイル。wide は第41回で 4×3 → 3×2 に小さくし、ねこの通れる所を広く）、deco：つぎの箱の下の花と茂み
  const LAYOUTS = {
    // grow のある wide・compact は、pet・fly を growLY() で作る（画面の縦に余りがあるぶん、箱の上と進化の順番の下にも草の帯を作る）
    wide: { field: true, grow: true, BW: 520, BH: 236, L: 156, Rw: 372, TOP: 16, DROP_Y: 36, DANGER: 50, F: 182, next: { x: 384, y: 6 }, pond: [1, 9, 3, 2], deco: { flowers: [[404, 96], [418, 150]], bush: [404, 128] },
      roul: { x: 436, y: 2, w: 82, h: 166, cx: 477, cy: 40, r: 31, resX: 477, resY: 81, barX: 442, barY: 88, barW: 70, tx: 441, ty: 94, cols: 1, colW: 72, rowH: 9, ic: 9, sY: 155 },
      chain: { rows: [[0, 1, 2, 3, 4, 5, 6, 7]], base: [233], x0: 157 } },
    compact: { grow: true, BW: 370, BH: 236, L: 6, Rw: 222, TOP: 16, DROP_Y: 36, DANGER: 50, F: 182, next: { x: 234, y: 6 }, pond: null, deco: { flowers: [[254, 96], [268, 150]], bush: [254, 128] },
      roul: { x: 286, y: 2, w: 82, h: 166, cx: 327, cy: 40, r: 31, resX: 327, resY: 81, barX: 292, barY: 88, barW: 70, tx: 291, ty: 94, cols: 1, colW: 72, rowH: 9, ic: 9, sY: 155 },
      chain: { rows: [[0, 1, 2, 3, 4, 5, 6, 7]], base: [233], x0: 7 } },   // ねこは、つぎの箱の下・箱の上の帯・進化の順番の下の帯で遊ぶ
    // tall（スマホ）：ルーレットは回るときにまん中へ大きく出るので、ふだんは小さな盤＋短いゲージ＋小さな表（2列。colW は列ごとの幅、fs は文字の大きさ、resW は結果・ゲージの欄の幅）。あいた所は箱の下の草地（ねこが走る）に回す
    // tallx：縦に長いスマホ（390×844 など）。箱は tall と同じ大きさのまま、下の草地を広くする（ねこ 31匹まで）
    tall: { BW: 300, BH: 398, L: 25, Rw: 275, TOP: 70, DROP_Y: 92, DANGER: 110, F: 288, next: { x: 244, y: 6 }, pet: [[24, 314, 252, 20]], pond: null, deco: null,
      roul: { x: 4, y: 4, w: 232, h: 58, cx: 32, cy: 34, r: 22, resX: 91, resY: 15, resW: 60, barX: 62, barY: 22, barW: 58, tx: 124, ty: 12, cols: 2, colW: [51, 59], rowH: 16, ic: 8, fs: 6, sY: 41 }, chain: { rows: [[0, 1, 2, 3, 4, 5, 6, 7]], base: [393], s: 0.8 } },
    tallx: { BW: 300, BH: 476, L: 25, Rw: 275, TOP: 70, DROP_Y: 92, DANGER: 110, F: 288, next: { x: 244, y: 6 }, pet: [[16, 312, 268, 96]], pond: null,
      deco: { flowers: [[22, 318], [270, 400], [150, 404], [96, 330]], bush: [262, 318] },
      roul: { x: 4, y: 4, w: 232, h: 58, cx: 32, cy: 34, r: 22, resX: 91, resY: 15, resW: 60, barX: 62, barY: 22, barW: 58, tx: 124, ty: 12, cols: 2, colW: [51, 59], rowH: 16, ic: 8, fs: 6, sY: 41 }, chain: { rows: [[0, 1, 2, 3, 4, 5, 6, 7]], base: [471], s: 0.8 } },
  };
  // wide・compact の縦の余り（0〜34）：箱がいちばん大きく見える縦横比より縦に長い画面なら、そのぶん BH をのばす（箱の大きさは変わらない）
  // （判を作るときは まだ見出しの行が入っていないので、枠が 15〜19px ほど高く測れる。20px 引いておき、あとで箱が小さくならないように）
  const growOf = (k, aw, ah) => LAYOUTS[k].grow ? Math.max(0, Math.min(34, Math.floor((ah - 20) * LAYOUTS[k].BW / aw - LAYOUTS[k].BH))) : 0;
  // 余り e の6割だけ 箱・つぎ・ルーレットの板・進化の順番を下げ（上の帯）、のこりは進化の順番の下（下の帯）。左の野原（木・池）は動かさない
  // pet：ねこの歩く範囲 [x, y, 幅, 高さ, 重み]（wide は左の野原・池の右の通り道も。上の帯・下の帯・つぎの箱の下）。重なった所を通って行き来する。fly：러시 타임に飛ぶ範囲
  // calm（일반）：ルーレットの板がないので、つぎの箱の下は右はしまで、板のあった所も上から下まで ねこの範囲
  // compact は左の野原がないので、上の帯はほかとつながらない（上の帯のねこは上の帯だけを行き来する。箱の上を横切らない）
  function growLY(k, e, calm) {
    const W = LAYOUTS[k], d = Math.round(e * 0.6), BH = W.BH + e, r = W.roul, TOP = W.TOP + d, ny = W.next.y + d, base = W.chain.base[0] + d;
    const x0 = W.field ? 14 : W.L + 6, rx = W.next.x + 8;   // 上の帯は足もと15から（それより上だと頭が画面の上で切れる。すき間のない画面では、足が箱のふちのうしろに少しかくれる）
    const T = [x0, 15, W.Rw - x0, Math.max(2, TOP - 17), 2], B = [x0, base - 4, W.BW - 10 - x0, BH - 2 - (base - 4), 2], Rz = [rx, ny + 62, (calm ? W.BW - 10 : r.x - 10) - rx, BH - 2 - (ny + 62)];
    const Pc = calm ? [[r.x + 4, 12, r.w - 8, BH - 14]] : [];
    const left = W.field ? [[14, 12, 122, 130], [70, 130, 66, 60], [14, 180, 122, BH - 182]] : [], leftF = W.field ? [[14, 16, 122, BH - 18]] : [];
    return { ...W, BH, TOP, DROP_Y: W.DROP_Y + d, DANGER: W.DANGER + d, F: W.F + d, next: { x: W.next.x, y: ny },
      deco: { flowers: W.deco.flowers.map(([x, y]) => [x, y + d]), bush: [W.deco.bush[0], W.deco.bush[1] + d] },
      roul: { ...r, y: r.y + d, cy: r.cy + d, resY: r.resY + d, barY: r.barY + d, ty: r.ty + d, sY: r.sY + d }, chain: { ...W.chain, base: [base] },
      pet: [...left, Rz, T, B, ...Pc], fly: [...leftF, ...(TOP >= 19 ? [[x0, 16, T[2], TOP - 18]] : []), B, Rz, ...Pc.map(q => [q[0], 16, q[2], q[3] - 4])] };   // 飛ぶときの絵は足もとより上が高いので、上は16から（すき間がないときは上の帯は飛ばない）
  }
  // 箱が画面でいちばん大きくなる配置。野原のある wide は、箱が 85% 以上の大きさなら優先する（大きい画面）
  function pickLayout(aw, ah) {
    const size = k => { const ly = LAYOUTS[k]; return Math.min(aw / ly.BW, ah / ly.BH) * (ly.Rw - ly.L); };
    const top = Math.max(...Object.keys(LAYOUTS).map(size));
    const tl = size('tallx') >= size('tall') * 0.99 ? 'tallx' : 'tall';   // 縦に十分長ければ、草地の広い tallx（箱の大きさは同じ）
    return size('wide') >= top * 0.85 ? 'wide' : size('compact') >= size(tl) ? 'compact' : tl;
  }
  const GAP = 12;                                    // 丸と丸のあいだ（矢印が入る）

  function makeMerge(aw, ah, mode) {
    const LK = opts.layout && LAYOUTS[opts.layout] ? opts.layout : pickLayout(aw, ah), LY = LAYOUTS[LK].grow ? growLY(LK, growOf(LK, aw, ah), mode === 'calm') : LAYOUTS[LK];   // 確認用 ?mlayout=compact など
    const { BW, BH, L, Rw, TOP, DROP_Y, DANGER, F } = LY;
    // 도파민（dopa）：ルーレット・スロット・金色・石・ラッシュ・フィーバー・復活チャンス・点数10倍。일반（calm）：ふつうに合体するだけ（点数はもとの大きさ）。ベスト・つづき・順位表はモードごと
    const dopa = mode !== 'calm', SFX = dopa ? '' : '-calm', BOARD = dopa ? 'merge' : 'merge_normal';
    const PTS = dopa ? PTS_D : PTS_C, TOP_BONUS = dopa ? TOP_D : TOP_C;
    const best = load('pf5-merge-best' + SFX, 0);
    // 進化の順番の位置と矢印
    const NT = RAD.length, chainPos = [], arrows = [];
    {
      const rows = LY.chain.rows, cs = LY.chain.s || 1;
      rows.forEach((ids, row) => {
        const base = LY.chain.base[row], wsum = ids.reduce((s, i) => s + RAD[i] * 2 * cs, 0) + (ids.length - 1) * GAP + (row < rows.length - 1 ? GAP : 0);
        let x = LY.chain.x0 ?? (BW - wsum) / 2;
        for (const i of ids) { const r = RAD[i] * cs; chainPos[i] = { x: x + r, y: base - r, r, s: cs }; if (i < NT - 1) arrows.push([x + r * 2 + GAP / 2, base - 8, 'right']); x += r * 2 + GAP; }
      });
    }
    // 背景：Sprout Lands の草のタイル・池・木・花・柵で「動物たちが遊ぶ野原」。箱のまわりだけに置き、上から淡く白をかけてパステルに
    let bgCache = null;
    function background() {
      if (bgCache) return bgCache;
      const bg = mk(BW, BH), q = bg.getContext('2d'), bR = (x, y, w, h, c) => { q.fillStyle = c; q.fillRect(x, y, w, h); };
      q.imageSmoothingEnabled = false;
      const C = Math.ceil(BW / 16), Rr = Math.ceil(BH / 16), grid = Array.from({ length: Rr }, () => Array(C).fill('G'));
      const pond = LY.pond;                                               // 小さな池（タイル）
      if (pond) for (let y = pond[1]; y < pond[1] + pond[3]; y++) for (let x = pond[0]; x < pond[0] + pond[2]; x++) grid[y][x] = 'W';
      A.ground(q, grid, C, Rr);
      const put = (it, x, y) => q.drawImage(it.img, Math.round(x + it.ox), Math.round(y + it.oy));
      if (LY.field) {
        put(A.tree('big'), 8, 4); put(A.tree('apple'), 66, 14); put(A.tree('small'), 128, 40);
        put(A.bush(true), 92, 104); put(A.rock(), 84, 152);
        [[44, 92], [104, 132], [12, 118], [118, 180], [30, 186], [62, 184]].forEach(([x, y], i) => put(A.flower(i), x, y));
        put(A.mushroom(1), 74, 112); put(A.sunflower(), 120, 2);
        for (let x = 0; x < 128; x += 16) put(A.fence(x === 0 ? 'l' : x >= 112 ? 'r' : 'm'), x, BH - 14);
      }
      if (LY.deco) { LY.deco.flowers.forEach(([x, y], i) => put(A.flower(6 + i), x, y)); put(A.bush(false), ...LY.deco.bush); }
      q.fillStyle = 'rgba(255,252,236,0.32)'; q.fillRect(0, 0, BW, BH);
      // 箱・柱・底板
      bR(L, TOP, Rw - L, F - TOP, BOX);
      for (let y = TOP + 6; y < F; y += 12) bR(L, y, Rw - L, 1, LINE);
      for (const x of [L - 5, Rw]) { bR(x, TOP - 4, 5, F - TOP + 8, '#754c60'); bR(x + 1, TOP - 3, 3, F - TOP + 6, '#c49a6c'); bR(x + 1, TOP - 3, 1, F - TOP + 6, '#dcb98a'); }
      bR(L - 5, F, Rw - L + 10, 8, '#754c60'); bR(L - 4, F + 1, Rw - L + 8, 6, '#aa7959'); bR(L - 4, F + 1, Rw - L + 8, 1, '#c49a6c');
      for (let x = L; x < Rw; x += 14) bR(x, F + 2, 1, 5, '#90625d');
      // 進化の順番：矢印（丸のまわりの台・影は描かない）
      for (const [x, y, dir] of arrows) {
        const ax = Math.round(x), ay = Math.round(y);
        for (let k = 0; k < 3; k++) {
          if (dir === 'right') bR(ax - 1 + k, ay - 2 + k, 1, 5 - k * 2, '#754c60');
          else if (dir === 'down') bR(ax - 2 + k, ay - 1 + k, 5 - k * 2, 1, '#754c60');
          else bR(ax - 2 + k, ay + 1 - k, 5 - k * 2, 1, '#754c60');
        }
      }
      return (bgCache = bg);
    }

    const pick = () => { const v = Math.random(); return v < 0.4 ? 0 : v < 0.72 ? 1 : v < 0.92 ? 2 : 3; };   // 小さい段ほど多め
    const GOLD_P = dopa ? 0.03 : 0, SLOT_EVERY = PF.slotEvery || 15;
    const DBL = 5, GOLD_X = 10, DBL_X = [5, 10, 15, 20, 25], NUG_PTS = 5000;   // DBL_X：점수 배율 ×1〜×5（第51回）。
    // 第51回：まとめて同じ結果 ×N の表（×1〜×5。×6〜は×5）。STONE_N：石ころの数（0 = 金の石を一列）、STONE_GOLD：金の石からの ×N、SLOT_ROUL：スペシャルのあとに足すルーレット、WIPE_F・BLOW_F：消えた・飛んだ生きものの点数の倍率
    const STONE_N = [2, 5, 5, 7, 0], STONE_GOLD = 3, SLOT_ROUL = [0, 0, 3, 3, 5], WIPE_F = [1, 1, 2, 5, 10], BLOW_F = [1, 2, 2, 5, 10], ABS_X5 = 5, ABS_GAP = 1.5, ABS_MOVE = 0.4, ABS_HOLD = 0.5;   // 변신 ×4〜：「？」のまま まん中へ吸いこまれて1つになる（ABS_GAP：吸いこみが始まる間の合計、ABS_MOVE：1つが まん中へ行く時間、ABS_HOLD：1つになってから正体が出るまで）
    // NUG_PTS：돌멩이 ×5 の金のかたまり1つの点数                     // 点数5倍タイムの倍率・金色の生きものが入った合体の倍率
    const FEVER_T = 15, FEVER_X = 5, FEVER_MID = 7, FEVER_BIG = 10, SET_T = 9, SET_BIG = 13, SET_SP = 15, DBL_N = 10, FEVER_GOLD = 0.25, MUL_CAP = 50;   // MUL_CAP：金色×5倍×フィーバーが重なったときの倍率の上限（運がよければ100万点をこえてもよい）   // 피버 타임（スロットの3つそろい・ラッシュのあと）：15秒、点数5倍（5倍タイムと重なるとかけ算で25倍）、金色が25%
    const COMBO_GAP = 1.0, comboX = n => n >= 20 ? 3 : n >= 10 ? 2 : n >= 5 ? 1.5 : 1;   // 콤보：1秒以内に続けて合体。5콤보から1.5倍・10から2倍・20から3倍
    // ルーレットの間隔：10万点までは7000点ごと、そこからは いまの点数の7%ごと（点数がふえるほど間があく。ごほうび → 点数 → ルーレット → ごほうび… がふくらみ続けないように）
    // 동물 크기 게이지（도파민）：合体1回ごとに、合体した生きものの段（ミツバチ1・クモ2 … ニワトリ7・ウシ8）がたまり、ROUL_GAUGE でルーレット1回。
    // 点数とは関係なし。消す・はじける・行進・復活で消えた子はたまらない（ルーレット→消す→ルーレットのくり返しにならない）。ラッシュ中の合体は0.5倍（ラッシュのあとにルーレットがまとめて回る）
    const ROUL_GAUGE = PF.roulGauge || 11, ROUL_GROW = PF.roulGrow || 0;   // ROUL_GROW：ルーレット1回ごとに目標がふえる量（0 ならずっと同じ）
    const ROUL_CAP = 31, STONE3_AT = 500000, STONE4_AT = 3000000;                                // 目標の上限（ふえ続けると、後半にルーレット・연속がほとんど来なくなる）
    // 後半の圧力（도파민）：はじめの1つを落としてから HARD_AT 秒たつと（st.pt。「다음」の箱の下に残り時間を出す）、落とすたびに数え（st.dn）、石ころが空から1つずつ降ってくる。はじめは HARD_GAP 回ごと、HARD_STEP 回落とすたびに間が1つずつ短く（HARD_MIN 回ごとまで）。
    // うまい人は箱を減らす ごほうび だけで いつまでも続いたので（40分以上）、かならず終わりが来るように。ラッシュ中の一列は数えない。
    // 落とした回数で始めると、フィーバーの運で 1.4〜15分 とばらばらだったので、時間で始める
    const HARD_AT = 300, HARD_GAP = 5, HARD_STEP = 6, HARD_MIN = 1;
    const hardGap = dn => Math.max(HARD_MIN, HARD_GAP - Math.floor(dn / HARD_STEP));
    const hardLeft = () => { let n = 1; while (st.hd + n < hardGap(st.dn + n)) n++; return n; };   // つぎの石ころまで、あと何回落とすか
    function hardDrop() {
      if (!dopa) return;
      if (!st.pt) st.pt = 0.001;                   // 時間は、はじめの1つを落としたときから
      if (st.pt < HARD_AT) return;
      st.dn = (st.dn || 0) + 1;
      if ((st.hd = (st.hd || 0) + 1) >= hardGap(st.dn)) { st.hd = 0; const r = RAD[3]; st.spq.push({ d: 0.35, x: rnd(L + r, Rw - r), y: TOP + r + 1, t: 3, rock: true, gold: false }); }
    }
    const rgGoal = () => Math.min(ROUL_CAP, ROUL_GAUGE + ROUL_GROW * (st.rolls || 0));
    // 後半のスロット：点数が上がるほど大きな生きもの（白ねこ・ニワトリ・ウシ）が出やすい。0点でもとの重み → REEL_UP_AT 点で BIG_UP 倍（その分はミツバチ・クモから減らす）
    const REEL_UP_AT = 1500000, BIG_UP = 3;
    function reelW() {
      const k = dopa ? clamp(st.score / REEL_UP_AT, 0, 1) : 0; if (!k) return REEL;
      const W = REEL.slice(); let add = 0;
      for (let i = GLOW; i < W.length; i++) { const d = W[i] * (BIG_UP - 1) * k; W[i] += d; add += d; }
      const low = W[0] + W[1]; W[0] -= add * W[0] / low; W[1] -= add * W[1] / low;
      return W;
    }
    const SLOT_MAX = 3;   // まだ回していないスロットがたまる上限（ルーレットは上限なし）
    const SLOT_GRACE = 6;                           // スロットで落ちてきた子は、6秒のあいだ点線・あふれを数えない（大きい子が落ちてきてすぐ終わらないように）
    const POP_GAP = 0.1, CHAIN_GAP = 5;   // 順に消える間隔／ルーレットが終わって5秒以内に次が回れば「연속」
    // 러시 타임（スロットの3つそろいのすぐあと、フィーバーの前）：8秒、小さな生きものが上からどんどん降り、ちがう種類でも触れたら大きいほうが小さいほうを吸いこむ（段は上がらない）。点線は見ない（終わって3秒も）。点数は0.2倍（ほかの倍率はかけない）
    const RUSH_T = 8, RUSH_EVERY = 0.12, RUSH_X = 0.35, RUSH_G = 0.5, RUSH_W = [45, 30, 17, 8], RUSH_CALM = 3, RUSH_ROW = 7;   // RUSH_ROW：ラッシュ中に落とすと、横一列に並んで落ちる数
    const rushPts = p => Math.max(1, Math.round(p * RUSH_X));
    const rushCut = f => f.rush && !(st.fever > 0);   // ラッシュだけのときの合体は点数を減らす。피버 세트（ラッシュ＋フィーバー）のときは減らさず、ふつうの倍率
    const CAT_EVERY = dopa ? 100000 : 1000, CAT_MAX = 49;   // 野原のねこが1匹ふえる点数（도파민 10万点・일반 1000点ごと（第49回：1万点から）。最大 +49 → ぜんぶで50匹）
    const CAT_SHOW = { wide: 50, tallx: 33, compact: 20, tall: 15 }[LK] || 33;   // 画面に出すねこの数の上限（小さな草むら・スマホの細い草地では少なめに）
    const DBL_T = 3;   // 点数5倍の残りが減るのは、カエル以上ができる合体だけ
    const useDbl = (t, rush) => { if (st.dbl > 0 && t >= DBL_T && !rush) st.dbl--; };   // 小さな合体は5倍をもらうだけで減らない。ラッシュだけのあいだも（5倍がかからないので）減らない。피버 세트 中は5倍がかかるので減る（減らさないと点数が2倍になった）（前は10回の半分以上が小さな合体で、2割はラッシュ中に何もなく消えていた）
    const mul = () => (st.dbl > 0 ? st.dblX || DBL : 1) * (st.fever > 0 ? st.feverX || FEVER_X : 1);   // フィーバーの倍率は出どころで ちがう（下の FEVER_*）
    let feverG = false;                             // ピーバー中（金色が出やすい）
    let stRef = null;   // goldRoll は st を作るときにも呼ばれるので、できてからの st を見る
    const goldRoll = () => !!opts.gold || (stRef && stRef.goldT > 0) || Math.random() < (feverG ? FEVER_GOLD : GOLD_P);   // 落とす生きものの3%が金色（確認用 ?gold=1 はいつも金色）
    // ルーレットの状態：spins＝まだ回していない回数、rg＝동물 크기 게이지、dbl＝点数5倍の残り回数（合体）
    // wh＝盤の動き（矢印は上で動かない。idle：盤がゆっくり回って待つ／spin：盤が回って矢印の下で止まる／slot：スロット／show：止まって結果を見せている）。rot＝盤の角度
    // slot＝スロットの3つのリール（{ reels, t, applied, res, meter }）／quake＝箱がゆれている残り秒／calm＝ゲームオーバーにしない残り秒（ゆれ・スロットのあと）
    // スロットゲージ：mc＝前のスロットからの合体の数（SLOT_EVERY でスロット1回）、slotQ＝まだ回していないゲージのスロット
    const fresh0 = () => ({ curG: goldRoll(), nextG: goldRoll(), spins: 0, rg: 0, rolls: 0, dm: 0, dm100: null, c5: 0, dbl: 0, fever: 0, rush: 0, rushAcc: 0, rushSnd: 0, rushFever: 0, feverX: 0, spq: [], fw: 0, combo: 0, comboT: 0, comboSum: 0, comboK: 0, refPend: false, catM: 0, pt: 0, hw: false, dn: 0, hd: 0, goldT: 0, abs: null, absPend: 0, dblX: 0, gq: 0, jq: 0, spForce: 0, pq: null, slotSp: 0, slot: null, slotLast: null, rev: null, revUsed: false, quake: 0, blowC: 0, calm: 0, mc: 0, slotQ: 0, slots: 0, wh: { phase: 'idle', rot: 0, t: 0, z: 0, rz: 0, show: 0, pick: -1, tick: 0, slice: -1, act: null }, slotPend: null });
    const st = stRef = { balls: [], fx: [], x: (L + Rw) / 2, curT: pick(), nextT: pick(), cool: 0, score: 0, over: false, overT: 0,
      parts: [], pops: [], maxTier: 0, flash: 0, shake: 0, acc: 0, freeze: -1, ...fresh0() };
    let id = 0;
    const H = 1 / 240;                              // 物理の刻み（固定）
    const G = 700 * K, REST = 0.06, MU = 0.3, SLOP = 0.25;   // 長さを K 倍にしたので、重さ・速さも K 倍（遊び心地は同じ）
    const SQ_W = 22, SQ_D = 6.5;
    const MERGE_GAP = 1.5;                          // 同じ種類が合体する、すき間の上限（ドット）                    // ぷるんと揺れる速さ・おさまる速さ

    function newBall(t, x, y, vx = 0, vy = 0, grow = 1) {
      const r = RAD[t];
      return { x, y, vx, vy, a: rnd(-0.3, 0.3), w: 0, r, t, m: r * r, age: 0, grow, gold: grow === 1 && st.goldT > 0, id: id++, sq0: 0, sqT: 9, sqA: 0, sq: 0 };
    }
    // ぶつかったときに、当たった向きに少しつぶれる（ゼリーのように戻る）
    function jiggle(b, amt, ang) { if (amt > b.sq0 * Math.exp(-b.sqT * SQ_D) + 0.02) { b.sq0 = Math.min(0.2, amt); b.sqT = 0; b.sqA = ang; } }
    const showing = () => st.wh.phase !== 'idle' || st.wh.z > 0 || st.wh.rz > 0 || !!st.rev;   // ルーレットが回っている・スロット・復活チャンスのあいだ（ゲームは止まる）
    // 흔들림を待たせる：まん中の盤・スロット・復活が出ているあいだと、続けて回る分（ルーレット・スロット）が残っているあいだ。全部終わってから ゆれる（ラッシュ中は待たない）
    const qHold = () => showing() || ((st.slotQ > 0 || st.spins > 0) && !(st.rush > 0));
    function drop() {
      if (st.over || st.cool > 0 || showing() || st.abs) return;   // st.abs：변신の吸いこみ中は落とせない（続けて落とすと吸いこみがのび続けて終わらなかった）
      if (st.rush > 0) {           // ラッシュ中：小さな生きものが横一列（RUSH_ROW 匹）でいっせいに落ちる
        for (let i = 0; i < RUSH_ROW; i++) { const t = rushPick(), r = RAD[t], nb = newBall(t, clamp(L + (Rw - L) * (i + 0.5) / RUSH_ROW, L + r, Rw - r), DROP_Y, 0, 30 * K); nb.rz = 1; st.balls.push(nb); }
        st.cool = 0.35; sfx('drop'); return;
      }
      const r = RAD[st.curT];
      const nb = newBall(st.curT, clamp(st.x, L + r, Rw - r), DROP_Y, 0, 30 * K); nb.gold = st.curG; st.balls.push(nb);
      st.curT = st.nextT; st.curG = st.nextG; st.nextT = pick(); st.nextG = goldRoll(); if (st.gq > 0) { st.gq--; st.nextG = true; }   // 랜덤 변신 ×4：つぎの3つは金色
      st.cool = 0.45; sfx('drop'); hardDrop();
      if (st.fever > 0) st.nextG = st.nextG || goldRoll();   // ピーバー中は、つぎも金色が出やすい
    }
    // 接触の解決（衝撃）。b が null なら壁・床（動かない）。n は a → b（または壁）の向き
    function contact(a, b, nx, ny) {
      const ia = 1 / a.m, ib = b ? 1 / b.m : 0, ra = a.r, rb = b ? b.r : 0, tx = -ny, ty = nx;
      const rvx = (b ? b.vx - b.w * rb * tx : 0) - (a.vx + a.w * ra * tx), rvy = (b ? b.vy - b.w * rb * ty : 0) - (a.vy + a.w * ra * ty);
      const vn = rvx * nx + rvy * ny;
      if (vn >= 0) return;
      if (vn < -45 * K) { const amt = -vn / (900 * K), ang = Math.atan2(ny, nx); jiggle(a, amt, ang); if (b) jiggle(b, amt, ang); }
      const e = vn < -90 * K ? REST : 0;
      const jn = -(1 + e) * vn / (ia + ib);
      a.vx -= jn * nx * ia; a.vy -= jn * ny * ia;
      if (b) { b.vx += jn * nx * ib; b.vy += jn * ny * ib; }
      // 摩擦：接点の横すべりを止める向きに。回転にも効くので、転がりながら止まる
      const vt = rvx * tx + rvy * ty;
      const jt = clamp(-vt / (3 * (ia + ib)), -MU * jn, MU * jn);
      a.vx -= jt * tx * ia; a.vy -= jt * ty * ia; a.w -= 2 * jt * ia / ra;
      if (b) { b.vx += jt * tx * ib; b.vy += jt * ty * ib; b.w -= 2 * jt * ib / rb; }
    }
    // 確認用（?demo=2）：人のようにねらう。24か所のそれぞれで、まっすぐ落としたときに最初に当たる相手と高さを見て、いちばん良い所を選ぶ
    function aimX() {
      const t = st.curT, r = RAD[t], B = live(); let best = -Infinity, bx = midX;
      for (let i = 0; i <= 24; i++) {
        const x = L + r + (Rw - L - 2 * r) * i / 24; let y = F - r, hit = null;
        for (const b of B) { const dx = Math.abs(b.x - x), s = r + b.r; if (dx < s) { const yy = b.y - Math.sqrt(s * s - dx * dx); if (yy < y) { y = yy; hit = b; } } }
        let v = (y - TOP) / (F - TOP) * 40 - (y - r < DANGER ? 200 : 0);
        if (hit && !hit.rock) v += hit.t === t ? 100 : hit.t === t + 1 ? 8 : hit.t < t ? -6 * (t - hit.t) : 0;
        if (B.some(b => b !== hit && !b.rock && b.t === t && Math.hypot(b.x - x, b.y - y) < r + b.r + 6)) v += 60;
        if (v > best) { best = v; bx = x; }
      }
      return bx;
    }
    const edge = b => b.x - b.r <= L + 0.05 || b.x + b.r >= Rw - 0.05 || b.y + b.r >= F - 0.05;
    function step() {
      const B = st.balls;
      for (const b of B) {
        b.vy += G * H; b.vx *= 1 - 0.6 * H; b.vy *= 1 - 0.25 * H; b.w *= 1 - 1.6 * H;   // やわらかく減速
        if (b.grow < 1) b.grow = Math.min(1, b.grow + H / 0.2);
        b.r = RAD[b.t] * (0.6 + 0.4 * b.grow);
      }
      const merges = [], rush = st.rush > 0, eat = [];
      for (let it = 0; it < 6; it++) {
        for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
          const a = B[i], b = B[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, ok = !a.rock && !b.rock && !a.mg && !b.mg && !a.doom && !b.doom && !a.q && !b.q && a.grow === 1 && b.grow === 1;
          // 同じ種類は、すき間が MERGE_GAP まで（見た目でくっついていれば）合体する。まわりにはさまれて 0.3〜1.3 ドット離れたまま止まり、合体しないことがあった
          if (ok && a.t === b.t && d2 < (a.r + b.r + MERGE_GAP) ** 2) { a.mg = b.mg = true; merges.push([a, b]); continue; }
          const m = a.r + b.r + 0.1;
          if (d2 >= m * m) continue;
          if (ok && rush && Math.min(a.t, b.t) < CAT_T) { const [big, sm] = a.t > b.t || (a.t === b.t && b.rz) ? [a, b] : [b, a]; if (sm.rz) { sm.mg = true; eat.push([big, sm]); continue; } }   // ラッシュ：大きいほうが小さいほうを吸いこむ（段は上がらない。白ねこ以上は吸いこまれない）。吸いこまれるのはラッシュで降ってきた子だけ（もとから箱にいる子は消えない。あふれそうな箱がラッシュで空になって、助かりすぎていた）
          const d = Math.hypot(dx, dy) || 0.01; contact(a, b, dx / d, dy / d);
        }
        for (const b of B) {
          if (b.x - b.r < L + 0.1) contact(b, null, -1, 0);         // 触れているだけでも（近づく速さを消す）
          if (b.x + b.r > Rw - 0.1) contact(b, null, 1, 0);
          if (b.y + b.r > F - 0.1) contact(b, null, 0, 1);
        }
      }
      for (const b of B) { b.x += b.vx * H; b.y += b.vy * H; b.a += b.w * H; }
      // めり込みを少しずつ戻す（位置の補正）
      for (let it = 0; it < 6; it++) {
        for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
          const a = B[i], b = B[j], dx = b.x - a.x, dy = b.y - a.y, m = a.r + b.r, d2 = dx * dx + dy * dy;
          if (d2 >= m * m || a.mg || b.mg) continue;
          // 壁・床に押しつけられている方は動きにくくする（隅の小さいものに大きいものがめり込まないように）
          const ia = edge(a) ? 0.05 : 1, ib = edge(b) ? 0.05 : 1;
          const d = Math.sqrt(d2) || 0.01, k = Math.max(0, m - d - SLOP) * 0.8 / (ia + ib);
          a.x -= dx / d * k * ia; a.y -= dy / d * k * ia; b.x += dx / d * k * ib; b.y += dy / d * k * ib;
        }
        for (const b of B) { b.x = clamp(b.x, L + b.r, Rw - b.r); if (b.y + b.r > F) b.y = F - b.r; }
      }
      if (eat.length) {
        for (const [big, sm] of eat) {
          puff(sm.x, sm.y, sm.t); sparkle(sm.x, sm.y, 3); crack(sm.x, sm.y, RAD[sm.t] * 2 + 3);
          big.sq0 = 0.16; big.sqT = 0; big.sqA = Math.atan2(sm.y - big.y, sm.x - big.x);
          st.score += st.fever > 0 ? Math.round(PTS[sm.t] * Math.min(MUL_CAP, mul())) : rushPts(PTS[sm.t]);
          if (st.t - st.rushSnd > 0.05) { st.rushSnd = st.t; sfx('merge', sm.t + 1); }
        }
        const gone = new Set(eat.map(e => e[1])); st.balls = st.balls.filter(b => !gone.has(b));
      }
      // 合体：2つが中間点へ寄っていく演出（st.fx）に移し、少しあとで1段上の小物がぷるんと現れる
      if (merges.length) {
        const gone = new Set();
        for (const [a, b] of merges) {
          gone.add(a); gone.add(b);
          const x = (a.x * a.m + b.x * b.m) / (a.m + b.m), y = (a.y * a.m + b.y * b.m) / (a.m + b.m);
          st.fx.push({ a, b, x, y, t: 0, rush, vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2, ang: Math.atan2(b.y - a.y, b.x - a.x) });
        }
        st.balls = st.balls.filter(b => !gone.has(b));   // B（吸いこむ前の並び）から作り直すと、吸いこまれた子が mg のまま残って重なっていた
      }
    }
    // 念のための見直し（0.25秒ごと）：mg のまま箱に残った子を戻し、深く重なった2つを離す
    function sanity() {
      const B = st.balls;
      for (const b of B) if (b.mg) b.mg = false;
      for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
        const a = B[i], b = B[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, ov = a.r + b.r - d;
        if (ov <= 1 || a.q || b.q) continue;
        const k = ov / 2 / d; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k;
      }
      for (const b of B) { b.x = clamp(b.x, L + b.r, Rw - b.r); if (b.y + b.r > F) b.y = F - b.r; }
    }
    const SUCK = 0.14;                              // 寄っていく時間
    const CAT_T = 5;                                // 白ねこの段
    const PET_IDLE = [0, 1, 0, 5], PET_K = 1;        // 野原のねこ：原本の大きさ（1倍）。待機は足まで見えるコマだけ（2〜4はしゃがんで足がかくれる）。走るときは町のねこと同じ走りのコマ
    function updateFx(dt) {
      for (const f of st.fx) {
        f.t += dt;
        if (f.t < (f.dur || SUCK) || f.done) continue;   // dur：スロットの2匹はゆっくり寄る
        f.done = true;
        if (dopa && !f.rush && ++st.mc >= SLOT_EVERY) { st.mc -= SLOT_EVERY; if (st.slotQ < SLOT_MAX) st.slotQ++; }
        if (dopa) { st.rg += (f.a.t + 1) * (f.rush ? RUSH_G : 1); while (st.rg >= rgGoal()) { st.rg -= rgGoal(); st.spins++; } if (demo) { st.dm = (st.dm || 0) + 1; if (!st.dm100 && st.score >= 100000) st.dm100 = st.dm + '/' + (st.rolls || 0); } }   // 동물 크기 게이지（たまる数に上限なし）   // スロットゲージ：合体 SLOT_EVERY 回でスロット1回（ラッシュ中の合体は数えない）
        const tier = f.a.t, x = f.x, y = f.y;
        puff(x, y, tier); sfx('merge', tier + 1);
        crack(x, y, RAD[tier] * 2 + 3);
        if (tier === RAD.length - 1) {              // いちばん上の段同士は消えて大ボーナス
          const p = Math.round((rushCut(f) ? rushPts(TOP_BONUS) : TOP_BONUS * Math.min(MUL_CAP, mul())) * (dopa && !f.rush ? comboHit() : 1)); st.comboSum += p; useDbl(NT, rushCut(f));
          st.score += p; st.flash = 0.5; bigPop(p);   // ほめ言葉の札は出さない（大きな「+N」だけ）
          continue;
        }
        const t = tier + 1, r = RAD[t];
        const nb = newBall(t, clamp(x, L + r, Rw - r), Math.min(y, F - r), f.vx * 0.4, Math.min(f.vy, 0) * 0.2 - 40 * K, 0);
        nb.a = (f.a.a + f.b.a) / 2;
        nb.sq0 = 0.2; nb.sqT = 0; nb.sqA = Math.PI / 2;            // 出てくるときに、ぷるんと縦にゆれる
        st.balls.push(nb);
        const cx = dopa && !f.rush ? comboHit() : 1;   // ラッシュの合体は 콤보 に数えない
        const gold = f.a.gold || f.b.gold, p = Math.round(rushCut(f) ? rushPts(PTS[t]) * cx : PTS[t] * Math.min(MUL_CAP, (gold ? GOLD_X : 1) * mul() * cx)); useDbl(t, rushCut(f));   // 金色が入れば10倍、5倍タイム中は5倍。콤보の倍率もかけて、ぜんぶで MUL_CAP まで
        st.comboSum += p;
        if (gold) { sparkle(x, y, 14 + tier * 2); sfx('gold'); }
        st.score += p;                              // ふつうの合体では点数のポップは出さない
        if (t > st.maxTier) st.maxTier = t;
        if (t === CAT_T) { surprise(); if (!dopa) st.catM = (st.catM || 0) + 1; }   // 白ねこができた：野原のねこがびっくりする。第49回：일반 では白ねこを作るたびに 野原のねこ +1（にわとり・牛では ふえない）
        if (opts.mfx && t >= 4 && st.freeze < 0) st.freeze = 0.08;   // 確認用：合体の瞬間で止める
      }
      st.fx = st.fx.filter(f => !f.done);
      if (st.balls.some(b => b.dead)) st.balls = st.balls.filter(b => !b.dead);
    }
    // 콤보：合体ごとに数を1つ上げ、音も少しずつ高く。1.2秒合体がなければ終わり（3콤보以上は合計を見せる）
    function comboHit() {
      if (st.comboT <= 0) { st.combo = 0; st.comboSum = 0; }
      st.combo++; st.comboT = COMBO_GAP; st.comboK = 1;
      if (st.combo >= 2) sfx('combo', st.combo);
      return comboX(st.combo);
    }
    function comboStep(dt) {
      if (st.comboT <= 0) return;
      st.comboT = Math.max(0, st.comboT - dt); st.comboK = Math.max(0, st.comboK - dt * 4);
      if (st.comboT === 0 && st.combo >= 3) textPop(`${st.combo} ${u().combo}! +${st.comboSum}`, 0.3);
    }
    // 合体したところのすぐとなりの石ころにひびを入れる（ROCK_HITS 回目で割れて消える）
    function crack(x, y, reach) {
      for (const k of st.balls) {
        if (!k.rock || k.dead || Math.hypot(k.x - x, k.y - y) > k.r + reach) continue;
        k.hits++; k.sq0 = 0.2; k.sqT = 0;
        if (k.hits >= ROCK_HITS) { k.dead = true; puff(k.x, k.y, 2); sparkle(k.x, k.y, 8); sfx('stone'); if (k.gold) { const p = NUG_PTS * Math.min(MUL_CAP, mul()); st.score += p; st.pops.push({ x: k.x, y: k.y - k.r, txt: '+' + fmt(p), l: 1.1, size: 12, gold: true }); sparkle(k.x, k.y, 24); sfx('gold'); } }   // 第51回：金の石は割れると 5000点 × 倍率
      }
    }
    // 合体のときの、ふわっとした小さな粒（控えめ）。大きい段だけ、ほんの少し画面がゆれる
    function puff(x, y, tier) {
      const n = 5 + tier, sp = 22 + tier * 4;
      const cols = ['#ffffff', PLATE[Math.min(tier + 1, NT - 1)][0], '#fff6cf'];
      for (let i = 0; i < n; i++) {
        const an = (i / n) * Math.PI * 2 + rnd(-0.3, 0.3), v = rnd(0.6, 1) * sp;
        st.parts.push({ x: x + Math.cos(an) * 3, y: y + Math.sin(an) * 3, vx: Math.cos(an) * v, vy: Math.sin(an) * v - 8, l: rnd(0.35, 0.55), c: cols[i % cols.length] });
      }
      if (tier >= 5) st.shake = 0.1;
    }
    // 金色の合体のきらきら（金と白の粒が大きく広がる）
    function sparkle(x, y, n) {
      for (let i = 0; i < n; i++) {
        const an = rnd(0, Math.PI * 2), v = rnd(25, 60);
        st.parts.push({ x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v - 10, l: rnd(0.5, 0.9), c: ['#ffe066', '#ffffff', '#f5b82e'][i % 3] });
      }
    }
    // ───── ルーレット：10000点ごとに自動で、いつもの場所（右・上の板）でそのまま盤が回り、止まったところの効果がかかる（回っているあいだゲームは止まる） ─────
    const live = () => st.balls.filter(b => !b.mg);
    const midX = (L + Rw) / 2;
    // 箱の中の、ある段の生きものをすべて消す（点数ももらえる）
    // 1匹ずつ順に ぽん と消える（POP_GAP 秒ごと。音はだんだん高く、点数が数え上がる）。bonus は先に足して、同じ「+N」で数え上げる
    const kindHit = tier => b => tier === -1 ? !!b.rock : !b.rock && b.t === tier;   // -1：石ころ
    function wipe(tier, bonus = 0, f = 1) { popQueue(live().filter(kindHit(tier)).sort((a, b) => a.y - b.y), bonus, f); }
    // 第52回 랜덤 변신 ×4〜：「？」になった子を箱から出して、まん中へ1つずつ吸いこむ（ぽん と点数）。まん中の「？」は吸いこむほど大きくなり、最後に正体が出て1匹だけ箱にもどる
    function startAbsorb() {   // 「？」にしたあとで合体してできた子・あとから来た子も、いっしょに吸いこむ（箱の中ぜんぶ）
      const list = live().filter(b => !b.doom), cx = midX, cy = TOP + (F - TOP) * 0.55;
      st.balls = st.balls.filter(b => !list.includes(b));
      list.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
      const gap = list.length > 1 ? Math.min(0.12, ABS_GAP / (list.length - 1)) : 0;
      st.abs = { list: list.map((b, i) => ({ b, x0: b.x, y0: b.y, d: i * gap, done: false })), t: 0, cx, cy, f: st.absPend, n: 0, sum: 0, end: (list.length - 1) * gap + ABS_MOVE, pop: null };
      st.absPend = 0; st.calm = Math.max(st.calm, st.abs.end + ABS_HOLD + 3); st.overT = 0; st.flash = Math.max(st.flash, 0.5); sfx('feverOn');
      if (!list.length) st.abs.end = 0;
    }
    function absorbStep(dt) {
      const A = st.abs; A.t += dt;
      const late = live().filter(b => !b.doom); if (late.length) { st.balls = st.balls.filter(b => !late.includes(b)); for (const b of late) A.list.push({ b, x0: b.x, y0: b.y, d: A.t, done: false }); A.end = Math.max(A.end, A.t + ABS_MOVE); }   // 吸いこみ中に合体してできた子・落とした子も
      for (const o of A.list) {
        if (o.done || A.t < o.d) continue;
        const p = Math.min(1, (A.t - o.d) / ABS_MOVE), e = p * p * (3 - 2 * p);
        o.b.x = o.x0 + (A.cx - o.x0) * e; o.b.y = o.y0 + (A.cy - o.y0) * e - Math.sin(p * Math.PI) * 14;   // ふわっと弧をえがいて まん中へ
        if (p >= 1) {
          o.done = true; A.n++;
          const pts = Math.round(PTS[o.b.t] * Math.min(MUL_CAP, mul() * A.f)); st.score += pts; A.sum += pts;
          sparkle(A.cx, A.cy, 6); sfx('pop', A.n); st.pops.push({ x: A.cx + rnd(-14, 14), y: A.cy - 18, txt: '+' + fmt(pts), l: 0.6, size: 9 });
          if (!A.pop) { A.pop = { x: midX, y: TOP + (F - TOP) * 0.3, txt: '', l: 2, size: 16, gold: true }; st.pops.push(A.pop); }
          A.pop.txt = '+' + fmt(A.sum); A.pop.size = Math.min(30, 16 + A.n * 0.6); A.pop.l = 2;
        }
      }
      if (A.t < A.end + ABS_HOLD) return;
      st.abs = null;   // 1つの「？」の正体が出る：ミツバチ〜カエル（箱がほとんど空になる）
      const t = Math.random() * 4 | 0, r = RAD[t], nb = newBall(t, clamp(A.cx, L + r, Rw - r), Math.min(A.cy, F - r), 0, 0, 0);
      nb.sq0 = 0.2; nb.sqT = 0; st.balls.push(nb); if (t > st.maxTier) st.maxTier = t;
      sparkle(A.cx, A.cy, 40); puff(A.cx, A.cy, 5); st.flash = Math.max(st.flash, 0.6); sfx('jackpot'); persist();
    }
    // 吸いこみの絵：まん中の「？」（吸いこんだ数で大きく）と、飛んでいく「？」
    function drawAbsorb(now) {
      const A = st.abs; if (!A) return;
      const R0 = RAD[0] + Math.min(RAD[6] - RAD[0], A.n * 1.1), pul = 1 + 0.06 * Math.sin(now / 70);
      if (A.n) { g.save(); g.translate(A.cx, A.cy); g.scale(pul, pul); qPlate(R0); g.restore(); }
      for (const o of A.list) if (!o.done) { const p = A.t < o.d ? 0 : Math.min(1, (A.t - o.d) / ABS_MOVE); g.save(); g.translate(o.b.x, o.b.y); const s = 1 - 0.55 * p; g.scale(s, s); qPlate(o.b.r); g.restore(); }
    }
    function popQueue(list, bonus = 0, f = 1) {
      list = list.filter(b => !b.doom); for (const b of list) { b.doom = true; b.popF = f; }   // f：消えた生きものの点数の倍率（キャラクター消し ×3〜）
      if (!list.length && !bonus) return;
      const q = st.pq || (st.pq = { list: [], t: 0, n: 0, sum: 0, pop: null });
      q.list.push(...list);
      if (bonus) { st.score += bonus; q.sum += bonus; }
      if (!q.pop) { q.pop = { x: midX, y: TOP + (F - TOP) * 0.42, txt: '', l: 1.7, size: 16, gold: true }; st.pops.push(q.pop); }
      q.pop.txt = '+' + fmt(q.sum);
      st.calm = Math.max(st.calm, q.list.length * POP_GAP + 2.5); st.overT = 0;
    }
    function popStep(dt) {
      const q = st.pq; q.t -= dt;
      while (q.t <= 0 && q.list.length) {
        q.t += POP_GAP; const b = q.list.shift();
        if (!st.balls.includes(b)) continue;
        const p = PTS[b.t] * Math.min(MUL_CAP, mul() * (b.popF || 1));
        puff(b.x, b.y, Math.max(2, b.t)); sparkle(b.x, b.y, 8); sfx('pop', q.n++);
        st.pops.push({ x: b.x, y: b.y, txt: '+' + fmt(p), l: 0.7, size: 9 });
        st.score += p; q.sum += p; st.balls = st.balls.filter(x => x !== b);
        q.pop.txt = '+' + fmt(q.sum); q.pop.size = Math.min(30, 16 + q.n); q.pop.l = 1.7; q.pop.y = TOP + (F - TOP) * 0.42;
      }
      if (!q.list.length && q.t <= 0) { st.pq = null; persist(); }
    }
    // 大きな「+N」（スロットの3つそろい・ウシ2頭など。ほめ言葉は出さない）
    function bigPop(pts) { st.pops.push({ x: midX, y: TOP + (F - TOP) * 0.42, txt: '+' + fmt(pts), l: 1.7, size: 30, gold: true }); }
    // 空から生きものを落とす（箱の幅に等しい間をあけて）。はじめからふつうの大きさのまま（大きくなったり小さくなったりしない）
    function rain(tiers, slots = tiers.length) {
      tiers.forEach((tr, i) => {
        const r = RAD[tr], x = clamp(L + (Rw - L) * (i + 1) / (slots + 1) + rnd(-4, 4), L + r, Rw - r);
        const nb = newBall(tr, x, TOP + r + 1, rnd(-10, 10), 30 * K, 1); nb.sg = SLOT_GRACE; st.balls.push(nb);   // sg：点線を見ない残り秒
        if (tr > st.maxTier) st.maxTier = tr;
      });
    }
    const SH_W = REEL.slice(0, NT - 1), SH_SUM = SH_W.reduce((a, w) => a + w, 0);
    function shufflePick() { let v = Math.random() * SH_SUM; for (let i = 0; i < SH_W.length; i++) { v -= SH_W[i]; if (v < 0) return i; } return 0; }
    // c：まとめて回したときの、同じ結果の数 N（점수 5배 → 10×N 回、돌멩이 → N倍、스페셜 슬롯 → N回、캐릭터 지우기 → N種類、흔들림 ×2 → 半分ふっとぶ・×3〜 → ぜんぶ、랜덤 변신 ×2 → 金色にも・×3〜 → 石ころも）
    function roulApply(id, c = 1) {
      const c5 = Math.min(5, c);   // 第47回：同じ結果 ×N の表（×6〜は×5と同じ）
      if (id === 'double') { st.dblX = Math.max(st.dbl > 0 ? st.dblX || DBL : 0, DBL_X[c5 - 1]); st.dbl = DBL_N; }   // 点数の倍率：×5・×10・×15・×20・×25 で 10回。当たり中なら大きいほうの倍率で 10回にもどす
      else if (id === 'stone') {                           // くっつかない石ころを2つ（50万点から3つ・300万点から4つ）落とす（大きさはカエルと同じ。横にちらばる。たくさんのときは列ごとに少し遅れて）
        const r = RAD[3], gd = c5 >= STONE_GOLD;   // ×3〜：金の石（割れると大きな点数）
        if (c5 >= 5) {   // ×5：箱の石ころがぜんぶ金のかたまりになって はじけ、大きな点数。そのうえ 金の石を一列 落とす
          const R = live().filter(b => b.rock && !b.doom); R.forEach(b => { b.gold = true; sparkle(b.x, b.y, 10); });
          if (R.length) popQueue(R.sort((a, b) => a.y - b.y), NUG_PTS * R.length * Math.min(MUL_CAP, mul()));
          const m = Math.floor((Rw - L) / (r * 2 + 1)); for (let i = 0; i < m; i++) st.spq.push({ d: 0.6 + i * 0.05, x: L + (Rw - L) * (i + 0.5) / m, y: TOP + r + 1, t: 3, rock: true, gold: true });
          persist(); return;
        }
        const n = STONE_N[c5 - 1] + (st.score >= STONE4_AT ? 2 : st.score >= STONE3_AT ? 1 : 0), m = Math.min(n, 5);   // 2・5・5（金）・7（金）個。50万点から+1・300万点から+2
        for (let i = 0; i < n; i++) st.spq.push({ d: (i / m | 0) * 0.5, x: L + (Rw - L) * (i % m + 0.5) / m + rnd(-12, 12), y: TOP + r + 1 + (i % m) * 2, t: 3, rock: true, gold: gd });
      } else if (id === 'slot') { st.slotQ += c5; st.slotSp += c5; if (c5 >= 5) st.spForce = 5; st.spins += SLOT_ROUL[c5 - 1] || 0; }   // スペシャルスロット N回（×3・×4 → ルーレット +3、×5 → +5）。×5：5回目は かならず ☀️☀️☀️（피버 세트 ×10）
      else if (id === 'refill') { if (opts.peek) window.__refDone = (window.__refDone || 0) + 1; const pts = 2000 * c; beeShower(Math.min(30, 10 * c)); st.score += pts; bigPop(pts); st.calm = Math.max(st.calm, 2); }   // おかわり：箱がほとんど空のとき
      else if (id === 'quake') {                           // 箱が大きくゆれる。ゆれているあいだと、その2.5秒あとまではゲームオーバーにしない。×2：生きものの半分、×3〜：石ころもぜんぶ、箱の外へふっとぶ
        st.quake = c >= 3 ? QUAKE_T * 0.6 : QUAKE_T; st.calm = st.quake + 2.5; st.overT = 0;
        st.blowC = c5 >= 2 ? c5 : 0;   // ふっとばすのは、ゆれが始まるとき（盤・スロットが終わってから）。飛んだ生きものの点数 ×2・×2・×5・×10（BLOW_F）
      }
      else if (id === 'wipe') { st.wh.pcq = c5 - 1; st.wh.pcK = []; st.wh.pcF = WIPE_F[c5 - 1]; st.wh.pcI = 0; st.wh.pcN = c5; startPickc(); }   // ×3〜：消えた生きものの点数 ×2・×5・×10   // キャラクター消し ×N：キャラクタールーレットを N 回つづけて回し、N 種類を選んでから まとめて消す
      else if (id === 'shuffle') {                         // 箱の中の生きものを（石ころ以外）すべて、ミツバチ〜ニワトリのどれかに変える（スロットと同じ重み。小さいほど多く、ウシにはならない）。2つ → 3種類だけ、3つ以上 → 2種類だけに（くっつきやすい）
        const list = live().filter(b => (c5 >= 3 || !b.rock) && !b.doom).sort((a, b) => a.x - b.x || b.y - a.y), step = list.length ? Math.min(0.09, 0.9 / list.length) : 0;   // ×3〜：石ころも変身
        if (c5 >= 4) {   // 第52回 ×4〜：箱の中ぜんぶ（石ころも）が「？」になり、盤が閉じたら まん中へ吸いこまれて1つの「？」になる（吸いこまれた子の点数。×5 は ×5）→ 正体が出て1匹だけ残る
          list.forEach(b => { b.q = { to: -1, d: Infinity }; b.sq0 = 0.15; b.sqT = 0; puff(b.x, b.y, 0); });
          st.absPend = c5 >= 5 ? ABS_X5 : 1; st.calm = Math.max(st.calm, 6); st.overT = 0; persist(); return;
        }
        list.forEach((b, i) => { b.q = { to: shufflePick(), d: SHUF_Q + i * step, gold: c5 >= 2 }; b.sq0 = 0.15; b.sqT = 0; puff(b.x, b.y, 0); });   // ×2〜：変身したら金色
        st.wh.phase = 'shuf'; st.wh.show = SHUF_Q + list.length * step + 0.25;   // 「？」を見せてから順に正体が出る（そのあいだゲームは止まる）
        st.calm = Math.max(st.calm, 3); st.overT = 0;      // 変身のあと3秒はゲームオーバーにしない
      }
      persist();
    }
    // 盤の回し方（どの盤も同じ）：n 個の同じ大きさの扇形。rot だけ回っているとき、上の矢印の下にある扇形は sliceAt(rot, n)
    // A：扇形の境めの角度（ない盤は n 等分）
    const sliceAt = (rot, n, A) => { const a = (((-rot) % TAU) + TAU) % TAU; if (!A) return Math.floor(a / (TAU / n)) % n; let i = 0; while (i < n - 1 && a >= A[i + 1]) i++; return i; };
    function spinTo(o, n, pick, turns, A) {                // 当たりを先に決め、そこが矢印の下で止まるように turns 周以上まわす
      let to = A ? -(A[pick] + rnd(0.25, 0.75) * (A[pick + 1] - A[pick])) : -(pick + rnd(0.25, 0.75)) * TAU / n;
      while (to < o.rot + TAU * turns) to += TAU;
      Object.assign(o, { from: o.rot, to, t: 0, slice: sliceAt(o.rot, n, A), tick: 0, A });
    }
    function spinStep(o, dt, dur, n) {                     // だんだんゆっくり止まる。扇形が矢印の下を通るたびに矢印がはねる。止まったら true
      o.t += dt; o.tick = Math.max(0, (o.tick || 0) - dt);
      const p = Math.min(1, o.t / dur), e = 1 - Math.pow(1 - p, 3);
      o.rot = o.from + (o.to - o.from) * e;
      const s = sliceAt(o.rot, n, o.A); if (s !== o.slice) { o.slice = s; o.tick = 0.07; sfx('tick', st.wh.chainI || 1); }   // 連続のときは少しずつ高く   // カチッ（止まるにつれて間があく）
      if (p >= 1) { o.rot = o.to % TAU; return true; }
      return false;
    }
    // スロット：8種類の生きもの（PF.reel の重み。小さいほど多く、ウシはとてもまれ）が3つ。
    // 3つともちがう → その3匹が落ちてくる／2つ同じ → 合体したあとの結果をそのまま落とす（pairCascade。ウシ2頭は消えて +5000）／3つ同じ → ボーナス「+N」＋箱の中のその生きものをすべて消す
    const SHUF_Q = 0.45;                                 // ランダム変身：ぜんぶ「？」になっている時間
    function revealStep(dt, all) {
      for (const b of st.balls) {
        if (!b.q || b.q.to === -1 || ((b.q.d -= dt) > 0 && !all)) continue;   // to -1：변신 ×4〜 の吸いこみ待ち（ここでは正体を出さない）
        const t = b.q.to; if (b.q.gold) b.gold = true; if (b.rock) { b.rock = false; b.hits = 0; } b.q = null; b.t = t; b.r = RAD[t]; b.m = RAD[t] * RAD[t]; b.grow = 1; b.age = 0; b.sq0 = 0.2; b.sqT = 0; sparkle(b.x, b.y, 4);
        b.x = clamp(b.x, L + b.r, Rw - b.r); if (b.y + b.r > F) b.y = F - b.r;   // 第50回：大きくなった子が壁・底からはみ出さないように（変身のあいだは動きが止まっているので、そのまま外に出ていた）
        if (t > st.maxTier) st.maxTier = t;
      }
    }
    function slotResult(r) {
      const [a, b, c] = r;
      if (a === b && b === c) return { kind: 'same', tier: a };
      if (a === b || a === c || b === c) { const p = a === b || a === c ? a : b, odd = a === b ? c : a === c ? b : a; return { kind: 'pair', pair: p, odd }; }
      return { kind: 'diff', drops: [a, b, c] };
    }
    const RESPIN_T = 1.5;                                 // 리스핀：3つ目がもう一度回って止まるまで
    const SLOT_STOP = [0.75, 1.1, 1.45], SLOT_END = 0.8, HIGH = GLOW, NEAR_STOP = 2.2;   // SLOT_END：3つ目が止まってから戻るまで。NEAR_STOP：ニアミスのときの3つ目   // リールが1つずつ止まる（レバーを引いてから）。コウモリ（段4）以上はリールが光る
    const SAME_END = 1.25, AGAIN_WAIT = 0.45;   // AGAIN_WAIT：スペシャルの「ぜんぶちがう」を見せてから回り直すまで                                // 3つそろい：3つ目が止まってから「+N」を見せる時間
    const sameBonus = tier => (PTS[tier] * 10 + 1000) * mul();
    // リールの位置（コマ数）を進める。ふつうは一定の速さ（回り始めだけ少しずつ速く）
    function reelSpeed(s) { const t = s.t; return (t < 0.3 ? t / 0.3 : 1) * (s.spd || 1); }   // 한 번 더 のたびに少し速く
    // 止まり方（どのリールも、ふつう・スペシャルも同じ）：止まる前の LAND_T 秒（ニアミスの3つ目は2つ目が止まってから・리스핀は回り直してから）、
    // 今の速さのまま、結果の絵が窓のまん中に来る位置（P）へなめらかにゆっくりして、最後に少しだけ行きすぎて戻る（エルミート曲線。止まった瞬間に絵が飛ばない・入れかわらない）
    const LAND_T = 0.45, OVER_V = 3 * Math.PI / 0.18 / 22;   // OVER_V：止まった後の「少し下へすべって戻る」（3px・0.18秒、1コマ 22px）につながる最後の速さ（コマ/秒）
    function landEase(s, i) {
      const p1 = s.pos[i], T = Math.max(0.05, s.stops[i] - s.t), v = Math.max(0.2, s.vel[i] || 1) * 16;
      let P = Math.ceil(p1 + v * T / 3); while (P % s.n !== s.reels[i]) P++;   // v*T/3 以上進めば、逆もどりしない
      return { p1, P, t1: s.t, T, m: v * T, m1: OVER_V * T };
    }
    const landing = (s, i) => i === 2 && s.near ? s.t > s.stops[1] : s.t >= s.stops[i] - Math.min(LAND_T, s.stops[i] * 0.6);
    function slotStep(dt) {
      const s = st.slot; s.t += dt;
      if (!s.vel) { s.vel = [0, 0, 0]; s.land = []; }
      for (let i = 0; i < 3; i++) if (s.t < s.stops[i]) {
        const before = Math.floor(s.pos[i]), p0 = s.pos[i];
        if (landing(s, i)) {
          const e = s.land[i] || (s.land[i] = landEase(s, i)), q = clamp((s.t - e.t1) / e.T, 0, 1), q2 = q * q, q3 = q2 * q;
          s.pos[i] = (2 * q3 - 3 * q2 + 1) * e.p1 + (q3 - 2 * q2 + q) * e.m + (3 * q2 - 2 * q3) * e.P + (q3 - q2) * e.m1;
        }
        else s.pos[i] += dt * 16 * reelSpeed(s);
        s.vel[i] = (s.pos[i] - p0) / dt / 16;
        if (i === 2 && Math.floor(s.pos[i]) !== before && Math.floor(s.pos[i]) % 2 === 0) sfx('reel');   // リールの回る音（3つ目の動きに合わせる。ゆっくりになると間があく）
      }
      s.kick = Math.max(0, (s.kick || 0) - dt);
      for (let i = 0; i < 3; i++) if (!s.heard[i] && s.t >= s.stops[i]) { s.heard[i] = true; const e = s.land[i]; if (e) s.pos[i] = e.P; s.vel[i] = 0; sfx('stop', i); s.kick = 0.14; if (!s.special && s.reels[i] >= HIGH) sfx('glow'); if (i === 1 && s.near) sfx('pair'); }   // 止まるたびに機械が少しゆれる
      // 리스핀：1つ目と2つ目が同じで3つ目がちがうとき、3つ目だけもう1回まわる（1回だけ）
      if (s.t >= s.stops[2] && !s.applied && !s.respun && s.reels[0] === s.reels[1] && s.reels[2] !== s.reels[0]) {
        s.respun = true; s.rsT = s.t; s.reels[2] = s.special ? Math.random() * s.n | 0 : respinPick(s.reels[0], reelW());
        s.stops[2] = s.t + RESPIN_T; s.heard[2] = false; s.land[2] = null; s.vel[2] = 1;   // 回り直しは ふつうの速さから sfx('respin', s.again || 0); return;
      }
      if (s.t >= s.stops[2] && !s.applied) {
        if (s.special && slotResult(s.reels).kind === 'diff') {   // スペシャル：3つともちがう → そろうまで何回でも、3つとも回り直す（少し見せてから）
          if (s.t < s.stops[2] + AGAIN_WAIT) return;
          const a = (s.again || 0) + 1, f = Math.max(0.55, 1 - 0.12 * a), r = [0, 1, 2].map(() => Math.random() * s.n | 0), nr = r[0] === r[1];
          Object.assign(s, { again: a, spd: 1 + 0.25 * Math.min(4, a), reels: r, t: 0, near: nr, respun: false, land: [], vel: [0, 0, 0], heard: [false, false, false], stops: [SLOT_STOP[0] * f, SLOT_STOP[1] * f, nr ? SLOT_STOP[1] * f + (NEAR_STOP - SLOT_STOP[1]) * f : SLOT_STOP[2] * f] });
          sfx('respin', a); return;   // 「한 번 더! ×N」は機械の上に出す（drawMachine）
        }
        s.applied = true; s.res = slotResult(s.reels); st.slotQ--; st.slots++;
        const res = s.res;
        if (s.special) spResult(s, res);
        else if (res.kind === 'same') { s.bonus = sameBonus(res.tier); s.end = s.stops[2] + SAME_END; sfx('jackpot'); st.slotPend = { kind: 'same', tier: res.tier, bonus: s.bonus }; }   // 消すのは機械が戻ってから（ぽんと消えるのが見えるように）
        else if (res.kind === 'diff') rain(res.drops);
        else {                                             // 2つ同じ：合体の演出はせず、合体したあとの結果をそのまま落とす（例：クモ・クモ・ネズミ → ネズミ＋ネズミ → カエル1匹）
          const c = pairCascade(res.pair, res.odd), m = mul();
          s.mg = mergePlan(s.reels, res.pair, res.odd); s.end = s.stops[2] + SLOT_END + MG_GAP + MG_T * s.mg.length;   // 機械の中で合体して見せてから戻る（1段 0.35秒）
          st.score += c.pts * m;
          if (c.drops.length) rain(c.drops);
          if (c.bonus) st.slotPend = { kind: 'bonus', bonus: c.bonus * m };   // ウシ2頭：消えて大きな「+N」（機械が戻ってから）
          const top = Math.max(-1, ...c.drops); if (top === CAT_T) surprise();
        }
        st.calm = Math.max(st.calm, 2);                    // 落ちてきた直後にゲームオーバーにならないように
        persist();
      }
      if (s.t >= (s.end || s.stops[2] + SLOT_END)) { if (opts.peek) (window.__slotLog || (window.__slotLog = [])).push({ sp: s.special, reels: s.reels.slice(), res: s.res, shown: s.lg ? s.lg.stop.slice() : null, pre: s.lg ? s.lg.pre.slice() : null, bad: s.lg ? s.lg.bad : null, again: s.again || 0, respun: !!s.respun }); st.slotLast = s; st.slot = null; st.wh.phase = 'idle'; }   // 戻っていくあいだも絵を見せる
    }
    // 機械の中の合体（見せるだけ。点数・落とすものは pairCascade）：そろった2つが寄って ぽん と次の段に。残りの1つと同じなら、もう1回
    const MG_T = 0.35, MG_GAP = 0.12;
    function mergePlan(r, p, odd) {   // 合体する所はいつも窓のまん中（仕切りの上にしない）：となり同士はまん中の窓、はしとはしは左の窓、続けての合体はまん中の窓
      const ix = [0, 1, 2].filter(i => r[i] === p), o = [0, 1, 2].find(i => !ix.includes(i)), cx = i => CX0 + i * (CW + 3) + CW / 2;
      const m1 = ix[1] - ix[0] === 1 ? cx(1) : cx(ix[0]), up = p + 1, L = [{ a: cx(ix[0]), b: cx(ix[1]), ta: p, tb: p, to: p === NT - 1 ? -1 : up, x: m1, odd: o }];
      if (p !== NT - 1 && up === odd) L.push({ a: m1, b: cx(o), ta: up, tb: odd, to: up === NT - 1 ? -1 : up + 1, x: cx(1), odd: -1 });   // ウシ2頭（-1）は消える
      return L;
    }
    function drawMerge(now, s) {
      const L = s.mg, t0 = s.stops[2] + MG_GAP, t = s.t - t0; if (t < 0) return;
      const k = Math.min(L.length - 1, Math.floor(t / MG_T)), q = Math.min(1, t / MG_T - k), done = t >= MG_T * L.length, cy = CY0 + CH / 2;
      for (let i = 0; i < 3; i++) R(CX0 + i * (CW + 3), CY0, CW, CH, '#fff8e6');   // 窓をいったん空に（その上に動く絵をかく）
      const art = (tier, x, sc) => { if (tier < 0) return; g.save(); g.translate(Math.round(x), cy); g.scale(sc, sc); reelArt(s, tier, 15, now, 0); g.restore(); };
      const st0 = L[done ? L.length - 1 : k];
      if (!done && k === 0 && st0.odd >= 0) art(s.reels[st0.odd], CX0 + st0.odd * (CW + 3) + CW / 2, 1);   // まだ使っていない残りの1つ（2段目では寄っていく側）
      if (done) { art(st0.to, st0.x, 1); if (L[0].odd >= 0 && L.length === 1) art(s.reels[L[0].odd], CX0 + L[0].odd * (CW + 3) + CW / 2, 1); return; }
      if (q < 0.6) { const e = q / 0.6, ee = e * e; art(st0.ta, st0.a + (st0.x - st0.a) * ee, 1 - 0.15 * ee); art(st0.tb, st0.b + (st0.x - st0.b) * ee, 1 - 0.15 * ee); }   // 寄っていく
      else {
        const e = (q - 0.6) / 0.4; art(st0.to, st0.x, 0.6 + 0.4 * easeBack(e));   // ぽん と次の段
        g.fillStyle = '#ffffff'; g.globalAlpha = 1 - e;
        for (let j = 0; j < 6; j++) { const an = j * TAU / 6 + 0.3, d = 5 + e * 12; g.fillRect(Math.round(st0.x + Math.cos(an) * d), Math.round(cy + Math.sin(an) * d * 0.8), 2, 2); }
        g.globalAlpha = 1;
      }
      const key = k * 2 + (q >= 0.6 ? 1 : 0); if (s.mgK !== key) { s.mgK = key; if (q >= 0.6) sfx('merge', st0.to < 0 ? NT - 1 : st0.to); }
    }
    // 2つそろいの計算：p＋p → 1段上。それが残りの1匹と同じなら、さらに合体。ウシ2頭は消えてボーナス。{ drops：落とす段, pts：合体の点, bonus }
    function pairCascade(p, odd) {
      if (p === NT - 1) return { drops: [odd], pts: 0, bonus: TOP_BONUS };
      const up = p + 1;
      if (up !== odd) return { drops: [up, odd], pts: PTS[up], bonus: 0 };
      if (up === NT - 1) return { drops: [], pts: PTS[up], bonus: TOP_BONUS };
      return { drops: [up + 1], pts: PTS[up] + PTS[up + 1], bonus: 0 };
    }
    // スロットの結果を箱に入れる（機械がもとの所へ戻りきってから）
    function slotLand(p) {
      if (p.kind === 'sp') { p.list.forEach(([k, size], i) => SP[k] && spReward(SP[k].id, size, i, p.b || 0)); st.flash = p.list.length > 1 ? 0.8 : 0.4; if (p.b) { st.spins += p.b + 1; if (opts.peek) window.__agSpins = p.b + 1; } }   // 第50回：한 번 더! ×N でそろったら ルーレット N回（まとめて回る）。点数のおまけ（AGAIN_PTS）はなくした   // スペシャルスロット
      else if (p.kind === 'same') {
        wipe(p.tier, p.bonus); st.flash = 0.8;   // ボーナスを足してから、その生きものが順に ぽん と消える
        startSet(SET_BIG, FEVER_BIG);   // 피버 세트 ×10（ラッシュとフィーバーが同時）
      }
      else { st.score += p.bonus; bigPop(p.bonus); st.flash = 0.5; }   // ウシ2頭：合体して消える
      st.calm = Math.max(st.calm, 2); persist();
    }
    // スペシャルスロットの結果：3つ同じ → その ごほうびを大きく／2つ同じ → その ごほうび（ぜんぶちがうは そろうまで回り直すので ここには来ない）。動物は落ちてこない
    // b：한 번 더 の回数。そろったら ルーレットが ×N（b + 1）回ふえる（第50回）
    function spResult(s, res) {
      const nm = k => lang === 'ja' ? SP[k].ja : SP[k].ko, b = s.again || 0, up = b ? ` ×${b + 1}` : '';
      let list;
      if (res.kind === 'same') { list = [[res.tier, 2]]; s.sptxt = `${u().jackpot}! ${nm(res.tier)}${up}`; sfx('jackpot'); }
      else { list = [[res.pair, 1]]; s.sptxt = nm(res.pair) + '!' + up; sfx('win'); }
      s.end = s.stops[2] + SAME_END; st.slotPend = { kind: 'sp', list, b };
    }
    // ごほうび1つ（size：1 ふつう・2 大。b：한 번 더 の回数）
    function spReward(id, size, i, b = 0) {
      const fy = 0.22 + i * 0.16, big = size === 2, x = 1;   // 한 번 더 で長くはしない（ルーレットの回数だけ。助かりすぎていた）
      if (id === 'rush') { startRush((big ? 10 : 6) * x); textPop(u().rush, fy); }   // ラッシュだけ（大は長く）
      else if (id === 'fever') { startSet((big ? SET_SP : SET_T) * x, big ? FEVER_BIG : FEVER_MID); textPop(`${u().fever} ✨×${st.feverX}`, fy); }
      else { goldify(big ? Infinity : 0.5); textPop(u().goldUp, fy); if (big) goldBig(); }   // 황금 변신：大 → 箱の中ぜんぶ（石ころも金の石に＋황금 타임）、ふつう → 大きい順に半分
      persist();
    }
    // 황금 변신：箱の中の生きものが金色になる（左から順に、きらっと光って）。金色が入った合体は点数 GOLD_X 倍。n：数（0〜1 は割合、Infinity はぜんぶ）。大きい順に選ぶ
    // スペシャル 🪙🪙🪙：箱の石ころがぜんぶ金の石に（1つごとに きらっと＋点数）。そのあと GOLD_TIME 秒、落とす・降ってくる生きものがぜんぶ金色（황금 타임）
    const GOLD_TIME = 10;
    function goldBig() {
      const R = live().filter(b => b.rock && !b.gold && !b.doom);
      for (const b of R) { b.gold = true; const p = NUG_PTS * Math.min(MUL_CAP, mul()); st.score += p; sparkle(b.x, b.y, 16); st.pops.push({ x: b.x, y: b.y - b.r, txt: '+' + fmt(p), l: 1.1, size: 12, gold: true }); }
      if (R.length) sfx('gold');
      st.goldT = GOLD_TIME; st.curG = st.nextG = true;
    }
    function goldify(n) {
      const B = live().filter(b => !b.rock && !b.gold && !b.doom && b.gq == null).sort((a, b) => b.t - a.t);
      const k = n === Infinity ? B.length : n < 1 ? Math.ceil(B.length * n) : Math.min(B.length, n);
      B.slice(0, k).sort((a, b) => a.x - b.x).forEach((b, i) => { b.gq = 0.15 + i * 0.06; });
      st.flash = Math.max(st.flash, 0.35); sfx('goldUp');
    }
    function goldStep(dt) {
      for (const b of st.balls) {
        if (b.gq == null || (b.gq -= dt) > 0) continue;
        b.gq = null; b.gold = true; b.sq0 = 0.2; b.sqT = 0; sparkle(b.x, b.y, 12);
        if (st.t - (st.gsT || 0) > 0.07) { st.gsT = st.t; sfx('gold'); }
      }
    }
    // 채우기：ミツバチだけが、左から右へ波のように少しずつずれて降ってくる（高さもばらばら）
    function beeShower(n) { for (let i = 0; i < n; i++) st.spq.push({ d: i * 0.07 + rnd(0, 0.06), x: L + (Rw - L) * (i + 0.5) / n + rnd(-5, 5), y: TOP + RAD[0] + 1 + rnd(0, 26) }); }
    function spawnStep(dt) {
      for (const q of st.spq) if ((q.d -= dt) <= 0) { const t = q.t || 0, r = RAD[t], b = newBall(t, clamp(q.x, L + r, Rw - r), q.y, q.rock ? 0 : rnd(-10, 10), q.rock ? 30 * K : rnd(20, 60) * K, q.rock ? 0.4 : 1); if (q.rock) { b.rock = true; b.hits = 0; b.gold = !!q.gold; } st.balls.push(b); sparkle(q.x, q.y, 3); }   // t・rock：石ころ（ルーレットの「돌멩이」）
      st.spq = st.spq.filter(q => q.d > 0);
    }
    function textPop(txt, fy) { st.pops.push({ x: midX, y: TOP + (F - TOP) * fy, txt, l: 2, size: 14, gold: true }); }
    // 피버 세트：ラッシュ（小さな生きものの雨）とフィーバーが同時に始まり、同時に終わる。いちばん良い ごほうび
    function startSet(sec, x) { startFever(sec, x); startRush(sec); }
    function startFever(sec = FEVER_T, x = FEVER_X) { st.feverX = st.fever > 0 ? Math.max(st.feverX || FEVER_X, x) : x; st.fever = Math.max(st.fever, sec); st.feverT = st.fever;   // x：倍率（重なったら大きいほう）
      feverG = true; st.nextG = st.nextG || goldRoll(); sfx('feverOn'); }
    // 러시 타임：上から小さな生きものがどんどん降る（箱の上の端から。点線は見ない）
    const rushPick = () => { let v = Math.random() * 100, t = 0; while (t < RUSH_W.length - 1 && (v -= RUSH_W[t]) >= 0) t++; return t; };
    function startRush(sec, fever = 0) { st.rush = Math.max(st.rush, sec); st.rushAcc = 0; st.rushFever = Math.max(+st.rushFever || 0, fever);   // fever：ラッシュが終わったあとのフィーバーの倍率（0 はなし）
      st.calm = Math.max(st.calm, RUSH_CALM); sfx('rush'); }
    // 러시 타임：上から小さな生きものが2〜3匹ずつどんどん降る（箱の上の端から。点線は見ない）。3つそろいのラッシュは、終わるとフィーバー
    function rushStep(dt) {
      st.rush = Math.max(0, st.rush - dt); st.calm = Math.max(st.calm, RUSH_CALM); st.overT = 0;
      st.rushAcc += dt;
      while (st.rush > 0 && st.rushAcc >= RUSH_EVERY) {
        st.rushAcc -= RUSH_EVERY;
        const n = 2 + (Math.random() < 0.5 ? 1 : 0);
        for (let i = 0; i < n; i++) { const t = rushPick(), r = RAD[t], x0 = L + (Rw - L) * i / n, x1 = L + (Rw - L) * (i + 1) / n, nb = newBall(t, clamp(rnd(x0, x1), L + r, Rw - r), TOP + r + 1, rnd(-20, 20), rnd(90, 150) * K, 1); nb.rz = 1; st.balls.push(nb); }
      }
      if (st.rush === 0) { if (st.rushFever) startFever(FEVER_T, st.rushFever); st.rushFever = 0; }
    }
    const RC = LY.roul, SPIN_T = 1.5, SHOW_T = 0.6, ZOOM_T = 0.25, QUAKE_T = 2.2, PICKC_T = 2.3, PICKC_FAST = 0.55, PICKC_MIN = 0.6;   // ルーレット：まん中へ0.25＋回る1.5＋結果0.6＋戻る0.25（ゲームは止まる）。キャラクタールーレットは少しゆっくり。スロット：出てくる0.25＋約2.25〜3.0＋戻る0.25
    // ゆれ：ゆれているあいだ、箱の中の生きものを横・上にはね上げてまぜる（はね上がる高さは丸2〜3個ぶんまで）
    function quakeStep(dt) {
      if (st.blowC) { const c = st.blowC, B = live().filter(b => !b.doom && (c >= 3 || !b.rock)).sort(() => Math.random() - 0.5); st.blowC = 0; const F2 = c >= 3 ? B : B.slice(0, Math.ceil(B.length / 2)); blowOut(F2);
        { const pts = F2.reduce((a, b) => a + (b.rock ? 0 : PTS[b.t]), 0) * Math.min(MUL_CAP, mul() * BLOW_F[Math.min(5, c) - 1]); if (pts) { st.score += pts; bigPop(pts); } } }   // 第51回：飛んだ生きものの点数 ×2（×2・×3）・×5・×10
      st.quake = Math.max(0, st.quake - dt);
      for (const b of st.balls) if (Math.random() < dt * 10) { b.vx = clamp(b.vx + rnd(-1, 1) * 230 * K, -250 * K, 250 * K); b.vy = Math.min(b.vy, -rnd(170, 300) * K); b.w += rnd(-5, 5); b.sq0 = 0.15; b.sqT = 0; }   // はげしく（はね上がるのは丸3〜4個ぶんまで）
      if ((st.qsT = (st.qsT || 0) + dt) > 0.28) { st.qsT = 0; sfx('stone'); }   // ゴゴゴ   // 速さは足さずに上限をつける（箱の外へ飛ばない）
    }
    // 箱の外へふっとぶ（흔들림 ×2〜）：上へ大きく飛びながら回って、うすくなって消える（点数・ゲージはなし）
    function blowOut(list) {
      if (!list.length) return;
      const fl = st.fly || (st.fly = []), cx = (L + Rw) / 2;
      for (const b of list) {
        st.balls = st.balls.filter(x => x !== b);
        fl.push({ x: b.x, y: b.y, t: b.t, r: b.r, gold: b.gold, rock: b.rock, hits: b.hits, id: b.id, a: b.a, vx: (b.x < cx ? -1 : 1) * rnd(90, 260) * K + rnd(-40, 40), vy: -rnd(300, 470) * K, w: rnd(-11, 11), rot: 0, l: rnd(1.3, 1.8), d: rnd(0, 0.25) });
        puff(b.x, b.y, Math.max(2, b.t)); sparkle(b.x, b.y, 6);
      }
      st.flash = Math.max(st.flash, list.length > 12 ? 0.7 : 0.4); sfx('whoosh'); sfx('stone');
    }
    function flyStep(dt) {
      for (const f of st.fly) { if ((f.d -= dt) > 0) continue; f.vy += 900 * K * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.w * dt; f.l -= dt; }
      st.fly = st.fly.filter(f => f.l > 0 && f.y < BH + 60);
    }
    function startSlot() {
      st.wh.phase = 'slot';
      const special = st.slotSp > 0; if (special) st.slotSp--;
      const force = special && st.spForce > 0 && --st.spForce === 0;   // 스페셜 슬롯 ×5 の5回目：☀️☀️☀️
      const n = special ? SP.length : NT, reels = opts.reels ? opts.reels.map(v => Math.min(v, n - 1)) : force ? [0, 1, 2].map(() => SP.findIndex(q => q.id === 'fever')) : special ? [0, 1, 2].map(() => Math.random() * n | 0) : spinReels(reelW()), near = reels[0] === reels[1];   // スペシャルは ごほうびの絵（どれも1/5）
      st.slot = { reels, special, n, t: 0, applied: false, res: null, near, stops: [SLOT_STOP[0], SLOT_STOP[1], near ? NEAR_STOP : SLOT_STOP[2]], pos: [0, 2.7, 5.4], heard: [false, false, false] };   // 確認用 ?reels=0,0,1
    }
    // キャラクタールーレット（「캐릭터 지우기」）：盤がそのまま、箱の中にいる生きものの種類の盤に変わって回り、当たった生きものを消す
    const boxKinds = () => { const k = [...new Set(live().filter(b => !b.rock && !b.doom).map(b => b.t))].sort((a, b) => a - b); if (live().some(b => b.rock && !b.doom)) k.push(-1); return k; };   // 箱の中の種類（石ころは -1）
    // 箱が「少ない」か（第47回）：箱の横を10列に分け、それぞれの列でいちばん上の生きもの・石ころの上のはしを見る。10列のうち7列以上が 箱のまん中の高さ（見えない線）より下なら少ない。第48回：まん中は 見た目の箱のまん中（上のふち〜底）に（前は 点線〜底 のまん中で、底にいる大きな子だけで「少なくない」になっていた）
    // （片がわだけ高く積もっていても少ない とみなす）。落ちている途中・はねている子は数えない（落とした直後の1つが まだ上にいて「少なくない」になっていた）
    const LOW_COLS = 10, LOW_NEED = 7;
    // 少ないとき（지우기・흔들림・변신）は、その結果のあとに 채우기 も（st.refPend）
    const fewBox = () => {
      const mid = (TOP + F) / 2, w = (Rw - L) / LOW_COLS, top = Array(LOW_COLS).fill(F);
      const B = live().filter(b => !b.doom && b.age >= 1 && Math.abs(b.vy) < 60 * K);   // 第48回：生まれて1秒たっていない子（落としたばかり・合体したばかり・降ってきた子）と、はねて動いている子は数えない
      for (const b of B) for (let k = Math.max(0, Math.floor((b.x - b.r - L) / w)); k <= Math.min(LOW_COLS - 1, Math.floor((b.x + b.r - L) / w)); k++) top[k] = Math.min(top[k], b.y - b.r);
      const low = top.filter(t => t > mid).length, r = low >= LOW_NEED;
      if (opts.peek) window.__few = { low, mid, top: Math.round(Math.min(...top)), n: B.length, all: st.balls.length, r, hi: live().filter(b => b.y - b.r < mid).map(b => [b.t, Math.round(b.y), +b.age.toFixed(2), Math.round(b.vy / K), b.rock ? 1 : 0, b.doom ? 1 : 0]) };
      return r;
    };
    function startPickc() {
      const wh = st.wh, kinds = boxKinds().filter(k => !(wh.pcK || []).includes(k));   // ×N のときは、もう選んだ種類を除く
      if (!kinds.length) { wh.phase = 'show'; wh.show = SHOW_T; wh.act = (wh.pcK && wh.pcK.length) || wh.afterShuf ? { wipes: wh.pcK || [], f: wh.pcF || 1 } : null; wh.pcK = null; wh.pcq = 0; wh.pcI = 0; wh.pcN = 0; return; }   // 箱がからっぽ：何もしない
      const i = wh.pcI || 0, k = Math.pow(PICKC_FAST, i); wh.pcI = i + 1;   // ×N：2つ目からの盤は 0.55倍ずつ速く（5回でも 7秒くらい）
      const c = { kinds, rot: wh.rot, pick: Math.random() * kinds.length | 0, done: false, show: 0, dur: Math.max(PICKC_MIN, PICKC_T * k * ((wh.pcN || 1) > 1 ? 0.78 : 1)), showT: Math.max(0.25, (SHOW_T + 0.2) * k) };
      spinTo(c, kinds.length, c.pick, 2);
      wh.cw = c; wh.phase = 'pickc';
    }
    // 連続のルーレット（点数が一気にふえて何回も回るとき）：回るたびに速く（chainI 回目）
    const csp = () => 1 + 0.4 * Math.min(4, (st.wh.chainI || 1) - 1);
    // 연속のごほうび：3回目 → つぎが金色、5回目 → ラッシュ 4秒（そのルーレットが戻ってから。1つの 연속 で1回ずつ。くり返すと点数がふくらみ続けて終わらなかった）
    // 3 → つぎが金色／5 → ラッシュ 3秒／10 → 황금 변신（箱の中ぜんぶ）／15 → フィーバー／20 → 메가 피버（ラッシュ＋フィーバー＋花火）／25 → スペシャルスロット／30 からまた 5 と同じ順（どれも1つの 연속 で1回ずつ）
    function chainMile(n) {   // ごほうびがあったら true
      if (n === 5) st.c5 = (st.c5 || 0) + 1;   // 確認用（自動プレイの数え）
      if (n === 3) { st.curG = st.nextG = true; }   // 説明の文は出さない（第46回：金色の生きもので分かる）
      else if (n % 5 === 0) {
        const m = (n / 5 - 1) % 5;
        if (m === 0) { startRush(3); banner(u().rush, '#ffc8a0'); }
        else if (m === 1) { goldify(Infinity); banner(u().goldUp, '#ffe066'); }
        else if (m === 2) { startSet(SET_T, FEVER_MID); banner(`${u().fever} ✨×${FEVER_MID}`, '#ffa8e8'); }
        else if (m === 3) { startSet(SET_BIG, FEVER_BIG); st.fw = 3.5; banner(`${u().mega} ✨×${FEVER_BIG}`, '#a8f0ff'); }
        else { st.slotQ++; st.slotSp++; banner(u().slotSp, '#ffd84a'); }
      } else return false;
      st.flash = n >= 10 ? 0.7 : 0.4; sparkle(midX, TOP + (F - TOP) * 0.3, n >= 10 ? 40 : 20); sfx(n >= 10 ? 'jackpot' : 'win');
      return true;
    }
    // 大きな帯の文字。同時にいくつも出るときは、下へずらして重ねない
    function banner(txt, col) { const k = Math.min(4, st.pops.filter(p => p.bn && p.l > 0.9).length); st.pops.push({ x: midX, y: TOP + (F - TOP) * (0.18 + 0.11 * k), txt, l: 2.6, size: 20, col, bn: 1 }); }
    // ───── まとめて回す（2回以上たまっているとき）：まん中へ出るのは1回だけ。続けて（だんだん速く）回し、出た結果を盤の下に並べて、戻ってからまとめてかける ─────
    // 同じ結果が2つ → 2倍の強さ、3つ以上 → さらにおまけ（roulApply の c）
    const BURST_GAP = 0.22, BURST_SHOW = 1.1, RLID = Object.fromEntries(RL.map(q => [q.id, q]));
    function rollOne() {
      const wh = st.wh;
      const rp = opts.rpick ? opts.rpick.split(',')[(st.rolls || 0) % opts.rpick.split(',').length] : null;   // 確認用 ?rpick=quake,slot は順番に
      wh.pick = rp && RL.some(q => q.id === rp) ? RL.findIndex(q => q.id === rp) : rlPick();   // 確認用 ?rpick=wipe など。確率は扇形の大きさ（PF.roulette の w）
      spinTo(wh, RL.length, wh.pick, wh.bq ? 2 : 3, RL_A); wh.phase = 'spin'; st.rolls = (st.rolls || 0) + 1; wh.chainI = (wh.chainI || 0) + 1; wh.chainT = 0;
      sparkle(RC.cx, RC.cy, 10 * csp());
    }
    function applyBurst(list) {
      const cnt = {}; for (const id of list) cnt[id] = (cnt[id] || 0) + 1;
      for (const id of ['double', 'slot', 'refill', 'stone', 'quake', 'shuffle', 'wipe']) {   // キャラクター消しは最後（盤がまた出るので）。変身はその前
        const c = cnt[id]; if (!c) continue;
        if (id === 'shuffle' && cnt.wipe) { st.wh.afterShuf = c; continue; }   // キャラクター消しのあと（消える子を選んでから）に変身
        roulApply(id, c);
      }
      if (Object.values(cnt).some(c => c >= 3)) {   // 第51回：×3〜 が잭팟級
        st.flash = Math.max(st.flash, 0.9); st.jq = 1.2; st.fw = Math.max(st.fw || 0, 2.5); sparkle(midX, TOP + (F - TOP) * 0.4, 60); sfx('jackpot'); sfx('feverOn'); }   // ×5：잭팟級（光・花火・ファンファーレ。画面ゆれは盤が閉じてから）。文は出さない
      else if (Object.values(cnt).some(c => c >= 2)) { st.flash = Math.max(st.flash, 0.35); sfx('win'); }
    }

    // 花火（20연속）：箱の上のあちこちで、色とりどりの粒がぱっと広がる
    function fireworks(dt) {
      st.fw = Math.max(0, st.fw - dt); st.fwT = (st.fwT || 0) + dt;
      if (st.fwT < 0.16) return; st.fwT = 0;
      const x = rnd(L + 10, Rw - 10), y = rnd(TOP + 10, TOP + (F - TOP) * 0.55), cs = [['#ff8a8a', '#ffd0d0'], ['#8ad8ff', '#e0f6ff'], ['#ffe066', '#fff8c0'], ['#b8f08a', '#eaffd8'], ['#d6a8ff', '#f2e4ff']][Math.random() * 5 | 0];
      for (let i = 0; i < 22; i++) { const an = i / 22 * TAU, v = rnd(50, 80); st.parts.push({ x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, l: rnd(0.5, 0.8), c: cs[i % 2] }); }
      sfx('pop', 10 + (Math.random() * 8 | 0));
    }
    function wheelStep(dt) {
      const wh = st.wh, cs = csp();
      wh.tick = Math.max(0, wh.tick - dt);
      wh.z = wh.phase === 'slot' ? Math.min(1, wh.z + dt / ZOOM_T) : Math.max(0, wh.z - dt / ZOOM_T);   // スロット：まん中へ出る（1）・もとの場所（0）
      const big = wh.phase === 'spin' || wh.phase === 'show' || wh.phase === 'pickc' || wh.phase === 'bnext';
      wh.bp = Math.max(0, (wh.bp || 0) - dt * 3);
      wh.rz = big ? Math.min(1, wh.rz + dt * cs / ZOOM_T) : Math.max(0, wh.rz - dt * cs / ZOOM_T);    // ルーレットも同じように、まん中へ大きく出る
      if (wh.phase === 'slot' && wh.z < 1) return;                // まん中に出てから回す
      if (big && wh.rz < 1) return;
      if (wh.phase === 'back') {                                   // ルーレットが戻りきったら、効果をかける（箱の中の変化が見えるように）
        if (wh.rz > 0) return;
        const act = wh.act; wh.act = null; wh.cw = null; wh.phase = 'idle';
        if (act && act.wipe != null) { wipe(act.wipe); persist(); }
        else if (act && act.wipes) { act.wipes.forEach(k => wipe(k, 0, act.f || 1)); if (wh.afterShuf) { roulApply('shuffle', wh.afterShuf); wh.afterShuf = 0; } persist(); }
        else if (act && act.burst) { applyBurst(act.burst); persist(); }
        else if (act) roulApply(act.id);
        return;
      }
      if (wh.phase === 'shuf') { wh.show -= dt; revealStep(dt, wh.show <= 0); if (wh.show <= 0) { wh.phase = 'idle';  persist(); } return; }
      if (wh.phase === 'idle') {
        if (wh.z > 0 || wh.rz > 0) return;                        // スロット・ルーレットが戻りきるまで待つ
        if (st.slotPend) { const p = st.slotPend; st.slotPend = null; slotLand(p); return; }
        if (wh.wa) { const a = wh.wa; wh.wa = null; if (a.burst) { applyBurst(a.burst); persist(); } else if (a.wipes) { a.wipes.forEach(k => wipe(k, 0, a.f || 1)); persist(); } else if (a.id === 'wipe') startPickc(); else if (a.wipe != null) { wipe(a.wipe); persist(); } else roulApply(a.id); return; }   // 出たまま閉じたルーレットの結果を、続きでかける
        if (st.refPend && !st.abs && !st.absPend) { st.refPend = false; roulApply('refill'); return; }   // 지우기・흔들림・변신 が終わってから 채우기
        if (wh.chainI >= 3 && (wh.chainPaid || 0) < wh.chainI && !st.abs && !st.absPend) {   // 변신 ×4〜 の吸いこみが終わってから（ラッシュの雨と重ならないように）
          for (let k = Math.max(3, (wh.chainPaid || 0) + 1); k <= wh.chainI; k++) chainMile(k); wh.chainPaid = wh.chainI; }   // まとめて回して飛びこえた数のごほうびも、ぜんぶ
        if (wh.chainI && st.spins === 0 && (wh.chainT = (wh.chainT || 0) + dt) > CHAIN_GAP) { wh.chainI = 0; wh.chainPaid = 0; }   // 終わって5秒たてば 연속 はおしまい
        wh.rot += dt * 0.25;                                       // 待っているあいだは、盤がゆっくり回る（矢印は動かない）
        if (st.rush > 0 || st.abs || st.absPend) return;           // 러시 타임・변신の吸いこみ のあいだは、ルーレット・スロットを待たせる（吸いこみが盤にかくれないように）
        if (st.spins > 0) { if (st.spins >= 2) wh.bq = { n: st.spins, res: [] }; rollOne(); }   // 2回以上：まとめて回す
        else if (st.slotQ > 0) startSlot();                      // スロットゲージがたまった
      } else if (wh.phase === 'spin') {
        const bq = wh.bq, dur = bq ? Math.max(bq.n > 10 ? 0.2 : 0.35, SPIN_T / cs / (1 + 0.3 * bq.res.length)) : SPIN_T / cs;   // まとめて回すときは、1回ごとに速く（11回以上は、長くならないようにもっと速く）
        if (spinStep(wh, dt, dur, RL.length)) {
          sparkle(RC.cx, RC.cy, 26 * cs); st.rflash = 0.5; wh.bp = 1; if (wh.chainI >= 2) sfx('chain', wh.chainI);   // bp：盤がどんと大きくなる
          const id = RL[wh.pick].id, few = fewBox();
          if (bq) {                                                 // まとめて：結果をためて、すぐ次へ
            bq.res.push(id); if (few && (id === 'wipe' || id === 'quake' || id === 'shuffle')) st.refPend = true; if (opts.peek) (window.__refLog || (window.__refLog = [])).push(Object.assign({ id, b: 1, ph: st.wh.phase }, window.__few));
            st.flash = Math.max(st.flash, 0.1 + 0.015 * Math.min(10, wh.chainI));
            if (bq.res.length < bq.n) { wh.phase = 'bnext'; wh.show = BURST_GAP / (1 + 0.15 * bq.res.length); }
            else { st.spins = Math.max(0, st.spins - bq.n); wh.phase = 'show'; wh.show = BURST_SHOW; wh.act = { burst: bq.res }; wh.bq = null; }
            return;
          }
          st.spins--;
          if (opts.peek) (window.__refLog || (window.__refLog = [])).push(Object.assign({ id, b: 0 }, window.__few)); if (few && (id === 'wipe' || id === 'quake' || id === 'shuffle')) st.refPend = true;   // 少ないとき：結果はそのまま、終わってから 채우기（ミツバチ10匹＋2000点）も
          if (id === 'wipe') startPickc();
          else { wh.phase = 'show'; wh.show = SHOW_T / cs; wh.act = { id }; }
        }
      } else if (wh.phase === 'pickc') {
        const c = wh.cw;
        if (!c.done) { if (spinStep(c, dt, (c.dur || PICKC_T) / cs, c.kinds.length)) { c.done = true; c.show = c.showT || SHOW_T + 0.2; sparkle(RC.cx, RC.cy, 20); st.rflash = 0.4; } }
        else if ((c.show -= dt) <= 0) {
          const k = c.kinds[c.pick];
          if (wh.pcq > 0) { wh.pcK.push(k); wh.pcq--; startPickc(); }   // ×N：つぎの種類を選ぶ（盤は出たまま）
          else { wh.act = { wipes: (wh.pcK || []).concat(k), f: wh.pcF || 1 }; wh.pcK = null; wh.pcF = 1; wh.pcI = 0; wh.pcN = 0; wh.phase = 'back'; }
        }
      } else if (wh.phase === 'bnext') { if ((wh.show -= dt) <= 0) rollOne(); }
      else if (wh.phase === 'slot') { if (st.slot) slotStep(dt); else wh.phase = 'idle'; }
      else if (wh.phase === 'show') { wh.show -= dt; if (wh.show <= 0) wh.phase = wh.act ? 'back' : 'idle'; }
    }
    const FNT = '"Segoe UI", "Yu Gothic UI", "Malgun Gothic", sans-serif';
    function icon(key, x, y, s, h = s) { const c = window.Icons.canvas(key); g.imageSmoothingEnabled = s * Z < c.width; g.drawImage(c, Math.round(x), Math.round(y), s, h); g.imageSmoothingEnabled = false; }
    function resultText() { return ''; }   // 第46回：結果の名前の札は出さない（盤の絵・結果の絵・音で分かる。도파민 では文はほとんど読まれない）
    // ───── 盤の部品（ルーレット・キャラクタールーレット・復活ルーレットで共通） ─────
    // ふちと電球。mode：'spin'（矢印の近くだけ光る）・'flash'（交互に点滅）・'idle'（光がゆっくり回る）
    function discRim(cx, cy, r, now, mode) {
      g.fillStyle = '#754c60'; g.beginPath(); g.arc(cx, cy, r + 5, 0, TAU); g.fill();
      g.fillStyle = '#c49a6c'; g.beginPath(); g.arc(cx, cy, r + 3.5, 0, TAU); g.fill();
      g.fillStyle = '#dcb98a'; g.beginPath(); g.arc(cx, cy, r + 3.5, Math.PI * 1.05, Math.PI * 1.7); g.arc(cx, cy, r + 2, Math.PI * 1.7, Math.PI * 1.05, true); g.fill();   // ふちの上側のつや
      const NB = 16;
      for (let i = 0; i < NB; i++) {
        const a = TOPA + i / NB * TAU, near = Math.abs(((a - TOPA) % TAU + TAU + Math.PI) % TAU - Math.PI) < 0.45;
        const on = mode === 'spin' ? near || (now / 90 | 0) % NB === i : mode === 'flash' ? (now / 120 | 0) % 2 === (i % 2) : ((now / 400 | 0) % NB) === i || ((now / 400 | 0) + NB / 2) % NB === i;
        const bx = cx + Math.cos(a) * (r + 3.5), by = cy + Math.sin(a) * (r + 3.5);
        if (on) { g.fillStyle = 'rgba(255,246,168,0.45)'; g.beginPath(); g.arc(bx, by, 2.2, 0, TAU); g.fill(); }
        g.fillStyle = on ? '#fff6a8' : '#90625d'; g.beginPath(); g.arc(bx, by, 1.1, 0, TAU); g.fill();
      }
    }
    // 扇形と、その中の絵（盤といっしょに回る）。slices：[{ c, draw(s) }]。draw は絵の中心を (0, 0) にした座標で、大きさ s の絵を描く
    function discSlices(cx, cy, r, rot, slices, hit, now, A) {
      const n = slices.length, base = TOPA + rot, step = TAU / n, flash = (now / 120 | 0) % 2, a0 = i => A ? A[i] : i * step;   // A：扇形の境め（ない盤は n 等分）
      slices.forEach((q, i) => {
        g.fillStyle = i === hit && flash ? '#fffbe0' : q.c;
        g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, base + a0(i), base + a0(i + 1)); g.closePath(); g.fill();
        if (n > 1) { g.strokeStyle = '#fff8e6'; g.lineWidth = 1; g.stroke(); }
      });
      slices.forEach((q, i) => {
        if (!q.draw) return;
        const sp = a0(i + 1) - a0(i), thin = n > 1 && sp < 0.7, am = base + a0(i) + sp / 2, rr = n > 1 ? r * (thin ? 0.76 : 0.62) : 0, s = thin ? Math.max(4, Math.min(r * 0.46, 1.25 * rr * Math.sin(sp / 2), (r - 3 - rr) * 1.4)) : Math.max(5, Math.min(r * 0.46, r * sp * 0.62));   // 細い扇形（스페셜 슬롯）：絵をふちの近くへ寄せ、扇形の幅に入る大きさに（線からはみ出さない）   // 絵は扇形といっしょに動く（同じ角度から位置を出す）。向きは立てたまま（ドットがくずれない）
        g.save(); g.translate(cx + Math.cos(am) * rr, cy + Math.sin(am) * rr); q.draw(s, r); g.restore();
      });
      if (hit >= 0) { g.strokeStyle = '#ffd84a'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r - 1, base + a0(hit), base + a0(hit + 1)); g.closePath(); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(cx, cy, r, Math.PI * 1.1, Math.PI * 1.6); g.lineTo(cx, cy); g.fill();   // 盤のつや（回らない）
    }
    // まん中の四つ葉と、上で動かない矢印（下向きの三角。扇形が下を通るたびに少し上へはねる）
    function discHub(cx, cy, r) {
      g.fillStyle = '#f3e5c2'; g.beginPath(); g.arc(cx, cy, r * 0.25, 0, TAU); g.fill(); g.strokeStyle = '#754c60'; g.lineWidth = 1.5; g.stroke();
      const s = Math.round(r * 0.36); icon('cloverC', cx - s / 2, cy - s / 2, s);
    }
    function discPointer(cx, cy, r, tick) {
      const lift = tick > 0 ? 2 : 0, ty = cy - r - 7 - lift;
      g.fillStyle = '#a3341a'; g.beginPath();
      g.moveTo(cx, cy - r + 5 - lift); g.lineTo(cx - 5, ty); g.lineTo(cx + 5, ty); g.closePath(); g.fill();
      g.strokeStyle = '#fff8e6'; g.lineWidth = 1; g.stroke();
      g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(cx, ty + 1, 1.6, 0, TAU); g.fill();
    }
    const iconDraw = key => s => { const c = window.Icons.canvas(key); g.imageSmoothingEnabled = s * Z < c.width; g.drawImage(c, -s / 2, -s / 2, s, s); g.imageSmoothingEnabled = false; };
    const RL_SLICES = RL.map(q => ({ c: q.c, draw: iconDraw(q.icon) }));
    // いつもの場所の盤：ルーレット（結果の絵は扇形の中）。キャラクタールーレットのときは、箱の中の生きものの盤に変わる
    const KIND_S = 0.3;   // キャラクタールーレット・復活の盤の絵の大きさ（盤の半径に対して。8種類でとなりと重ならない大きさ）
    const kindSlices = (kinds, now) => kinds.map(t => t === -1 ? { c: ROCK[0], draw: iconDraw('rock') } : { c: PLATE[t][0], draw: (s, r) => spriteFit(t, Math.min(s, r * KIND_S) * 1.15, now) });   // 第50回：種類が少なくても大きくしない
    function drawDisc(cx, cy, r, now) {
      const wh = st.wh, ph = wh.phase;
      if (wh.cw) {
        const c = wh.cw, sl = kindSlices(c.kinds, now);
        discRim(cx, cy, r, now, c.done ? 'flash' : 'spin');
        discSlices(cx, cy, r, c.rot, sl, c.done ? c.pick : -1, now);
        discHub(cx, cy, r); discPointer(cx, cy, r, c.tick);
        return;
      }
      const shown = ph === 'show' || (ph === 'back' && wh.act);
      discRim(cx, cy, r, now, ph === 'spin' ? 'spin' : shown ? 'flash' : 'idle');
      discSlices(cx, cy, r, wh.rot, RL_SLICES, shown ? wh.pick : -1, now, RL_A);
      discHub(cx, cy, r); discPointer(cx, cy, r, ph === 'spin' ? wh.tick : 0);
    }
    // ルーレットの板（いつもの場所）：盤・まだ回していない回数・結果の行・次までのゲージ・小さな表（色の点＋絵＋名前）・スロットゲージ
    function drawWheel(now) {
      const C = RC, wh = st.wh, { cx, cy, r } = C, ph = wh.phase, slotOn = ph === 'slot' && st.slot, RW = C.resW || C.w;   // RW：結果・ゲージの欄の幅（スマホは表の左だけ）
      R(C.x - 1, C.y - 1, C.w + 2, C.h + 2, '#754c60'); R(C.x, C.y, C.w, C.h, '#f3e5c2'); R(C.x, C.y, C.w, 1, '#fff8e6');
      for (const [px, py] of [[C.x + 2, C.y + 2], [C.x + C.w - 4, C.y + 2], [C.x + 2, C.y + C.h - 4], [C.x + C.w - 4, C.y + C.h - 4]]) R(px, py, 2, 2, '#aa7959');   // 板の角の釘
      if (wh.rz > 0) { g.fillStyle = '#e8d6b0'; g.beginPath(); g.arc(cx, cy, r + 5, 0, TAU); g.fill(); g.strokeStyle = '#d4bf94'; g.lineWidth = 1; g.stroke(); }   // まん中へ出ているあいだは、盤の台だけ
      else drawDisc(cx, cy, r, now);
      const busy = ph === 'spin';
      const pend = st.spins - (wh.bq ? wh.bq.res.length : 0);   // まとめて回しているときは、まだ回っていない数
      if (pend > (busy ? 1 : 0)) {
        const n = pend - (busy ? 1 : 0), bx = cx + r + 1, by = cy - r + 1;
        g.fillStyle = '#a3341a'; g.beginPath(); g.arc(bx, by, n >= 10 ? 7.5 : 5.5, 0, TAU); g.fill();
        g.font = `900 7px ${FNT}`; g.fillStyle = '#fff8e6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('×' + n, bx, by + 0.5);
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const txt = resultText(), hitI = wh.cw ? RL.findIndex(q => q.id === 'wipe') : ph === 'show' || (ph === 'back' && wh.act) ? wh.pick : -1;
      if (txt) {
        g.font = `900 8px ${FNT}`; const tw = Math.min(RW - 4, Math.ceil(g.measureText(txt).width) + 8);
        R(Math.round(C.resX - tw / 2) - 1, C.resY - 6, tw + 2, 12, '#754c60'); R(Math.round(C.resX - tw / 2), C.resY - 5, tw, 10, hitI >= 0 && RL[hitI].spicy ? '#c9c3b8' : '#ffe066');
        g.fillStyle = '#4a2f3c'; g.fillText(txt, C.resX, C.resY + 0.5, RW - 8);
      } else {
        g.font = `800 7px ${FNT}`; g.fillStyle = '#754c60'; g.fillText(u().roulNext, C.resX, C.resY + 0.5, RW - 6);
      }
      const prog = clamp(st.rg / rgGoal(), 0, 1);   // 동물 크기 게이지
      R(C.barX - 1, C.barY - 1, C.barW + 2, 5, '#754c60'); R(C.barX, C.barY, C.barW, 3, '#e8d6b0'); R(C.barX, C.barY, Math.round(C.barW * prog), 3, '#f0b51e');
      // 小さな表：盤と同じ色の点・絵・名前（当たったものは黄色く）。確率はどれも同じなので書かない
      if (C.cols) RL.forEach((q, i) => {
        const col = i % C.cols, row = i / C.cols | 0, cws = [].concat(C.colW), cw = cws[col % cws.length], x = C.tx + cws.slice(0, col).reduce((a, b) => a + b, 0) + (cws.length === 1 ? col * cw : 0), y = C.ty + row * C.rowH, my = y + (C.ic - 1) / 2;
        if (i === hitI) R(x - 2, y - 1 - (C.rowH > 12 ? 2 : 0), cw - 2, Math.min(C.rowH - 1, C.ic + 3), '#ffe8a0');
        g.fillStyle = '#754c60'; g.beginPath(); g.arc(x + 2.5, my, 3, 0, TAU); g.fill();
        g.fillStyle = q.c; g.beginPath(); g.arc(x + 2.5, my, 2.2, 0, TAU); g.fill();
        icon(q.icon, x + 7, y, C.ic - 1);
        g.font = `800 ${C.fs || 7}px ${FNT}`; g.textBaseline = 'middle'; g.fillStyle = q.spicy ? '#8a7a74' : '#4a2f3c'; g.textAlign = 'left';
        g.fillText(lang === 'ja' ? q.sja : q.sko, x + C.ic + 8, my + 0.5, C.fs ? cw - C.ic - 9 : cw - C.ic - 12);
      });
      { const left = SLOT_EVERY - st.mc, q = st.slotQ - (slotOn ? 1 : 0);
        g.font = `800 7px ${FNT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2f6b3c';
        const txt = `${u().slotLeft} ${left}${q > 0 ? ' · ×' + q : ''}`, tw = Math.min(RW - 18, g.measureText(txt).width);
        icon('chest', Math.round(C.resX - (tw + 9) / 2), C.sY - 4, 8);                 // 宝箱の絵（スロット）
        g.textAlign = 'left'; g.fillText(txt, Math.round(C.resX - (tw + 9) / 2) + 10, C.sY + 0.5, RW - 18);
        R(C.barX - 1, C.sY + 4, C.barW + 2, 5, '#754c60'); R(C.barX, C.sY + 5, C.barW, 3, '#e8d6b0'); R(C.barX, C.sY + 5, Math.round(C.barW * st.mc / SLOT_EVERY), 3, '#5fbf72'); }
      if (st.rflash > 0) { g.globalAlpha = st.rflash; R(C.x, C.y, C.w, C.h, '#fffbe0'); g.globalAlpha = 1; }
    }
    // ───── スロットの機械（UI Pack の色の木の機械。まん中に大きく出す）。ローカルの座標で、機械の中心が (0, 0) ─────
    const MW = 76, MH = 64, CW = 18, CH = 22, CX0 = -30, CY0 = -8;
    // リールの絵：ふつうは生きもの、スペシャルは ごほうび（대행진＝ウシ・응원단＝白ねこ・러시＝いなずま・피버＝太陽・황금 비＝コイン）
    function reelArt(s, k, sz, now, seed = 0) {
      if (!s.special) return spriteFit(k, sz, now, seed);
      const id = SP[k].id;
      if (id === 'rush') { const u1 = sz / 14; g.fillStyle = '#ff9a5c'; g.strokeStyle = '#754c60'; g.lineWidth = 1; g.beginPath(); [[2, -7], [-4, 1], [0, 1], [-2, 7], [4, -1], [0, -1]].forEach(([px, py], i) => i ? g.lineTo(px * u1, py * u1) : g.moveTo(px * u1, py * u1)); g.closePath(); g.fill(); g.stroke(); return; }
      icon(id === 'fever' ? 'sun' : 'coin', -sz / 2, -sz / 2, sz);
    }
    // ドット絵の箱：角を1ドット欠いて、ふち out・中 fill・上の明るい線 hl・下の影 sh（Sprout Lands の木の札と同じ作り。丸い角・グラデーションは使わない）
    function pxBox(x, y, w, h, out, fill, hl, sh) {
      R(x + 1, y, w - 2, h, out); R(x, y + 1, w, h - 2, out); R(x + 1, y + 1, w - 2, h - 2, fill);
      if (hl) R(x + 2, y + 1, w - 4, 1, hl); if (sh) R(x + 2, y + h - 2, w - 4, 1, sh);
    }
    const blob = (cx, y0, ws, c) => ws.forEach((w, i) => R(cx - w / 2, y0 + i, w, 1, c));   // ドットの丸（行ごとの幅）
    function frame(x, y, w, h, c) { R(x, y, w, 2, c); R(x, y + h - 2, w, 2, c); R(x, y, 2, h, c); R(x + w - 2, y, 2, h, c); }   // 2ドットのふち
    // 木の色：[ふち, 濃い, 中, 明るい, つや]。スペシャルは はちみつ色の木
    const WOOD = ['#4a2f3c', '#7a4a32', '#b5754a', '#d49a62', '#ecc48a'], HONEY = ['#4a2f3c', '#9a6a1c', '#d9a52c', '#f2cf5a', '#fbe8a0'];
    function drawMachine(now, s) {
      const t = s.t, res = s.res, W = s.special ? HONEY : WOOD;
      const allSame = res && res.kind === 'same', pulse = 0.5 + 0.5 * Math.sin(now / 90);
      // 3つそろったとき：機械ぜんたいのまわりが光る（ドットの四角）
      if (allSame) { g.globalAlpha = 0.3 + 0.4 * pulse; pxBox(-MW / 2 - 4, -MH / 2 - 4, MW + 8, MH + 8, '#fff3a0', '#fff3a0'); g.globalAlpha = 1; }
      // からだ：横の板を重ねた木の箱（板の継ぎめ・明るい線・板の切れめ・両はしの釘）
      pxBox(-MW / 2, -MH / 2, MW, MH, W[0], W[2]);
      for (let y = -MH / 2 + 1, k = 0; y < MH / 2 - 1; y += 8, k++) {
        R(-MW / 2 + 1, y, MW - 2, 1, W[3]); R(-MW / 2 + 1, Math.min(MH / 2 - 2, y + 7), MW - 2, 1, W[1]);
        R(k % 2 ? 14 : -10, y + 1, 1, Math.min(6, MH / 2 - 3 - y), W[1]);
        R(-MW / 2 + 2, y + 3, 1, 1, W[0]); R(MW / 2 - 3, y + 3, 1, 1, W[0]);
      }
      // 上の電球（四角いドット。回っているあいだは速く流れる）
      for (let i = 0; i < 12; i++) {
        const bx = -MW / 2 + 5 + i * 6, on = allSame ? (now / 100 | 0) % 2 === i % 2 : ((now / (t < s.stops[2] ? 45 : 110) | 0) % 4) === i % 4;
        if (on) { g.globalAlpha = 0.35; R(bx - 1, -MH / 2, 4, 4, '#fff6a8'); g.globalAlpha = 1; }
        R(bx, -MH / 2 + 1, 2, 2, on ? '#fff6a8' : W[1]);
      }
      // 看板：クリーム色の札に宝箱と「슬롯」
      pxBox(-MW / 2 + 6, -MH / 2 + 4, MW - 12, 15, W[0], '#f3e5c2', '#fff8e6', '#e0cfa6');
      icon('chest', -15, -MH / 2 + 6, 10);
      g.font = `900 8px ${FNT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#a3341a';
      g.fillText(s.special ? u().slotSp : lang === 'ja' ? 'スロット' : '슬롯', -3, -MH / 2 + 11.5, 34);
      // リールの窓（濃いふち。リールのあいだも同じ色）
      pxBox(CX0 - 4, CY0 - 4, CW * 3 + 14, CH + 8, W[0], '#3a2430'); R(CX0 - 3, CY0 - 3, CW * 3 + 12, 1, '#5a3a48');
      for (let i = 0; i < 3; i++) {
        const x = CX0 + i * (CW + 3), y = CY0, stopT = s.stops[i], stopped = t >= stopT, tier = s.reels[i];
        if (opts.peek) { const lg = s.lg || (s.lg = { stop: [], bad: [], spin: [], pre: [] }); if (stopped) { if (lg.stop[i] == null) { lg.stop[i] = tier; lg.pre[i] = lg.spin[i]; } else if (lg.stop[i] !== tier) lg.bad.push([i, lg.stop[i], tier]); } else { lg.stop[i] = null; const p = s.pos[i], k = Math.floor(p); lg.spin[i] = ((p - k < 0.5 ? k : k + 1) + 80 * s.n) % s.n; } }   // 確認用：止まって見せた絵が、あとで変わっていないか
        const glow = stopped && !s.special && tier >= HIGH, pairOn = stopped && res && res.kind === 'pair' && tier === res.pair;
        R(x, y, CW, CH, glow ? (pulse > 0.5 ? '#fff1b8' : '#ffe48a') : '#fff8e6');
        g.save(); g.beginPath(); g.rect(x, y, CW, CH); g.clip(); g.translate(x + CW / 2, y + CH / 2);
        if (!stopped) {                                            // 回っている：上から下へ流れる（少しぶれて見える）
          const sp = s.vel ? Math.abs(s.vel[i]) : 1, pos = s.pos[i], k = Math.floor(pos), f = pos - k, bl = clamp((sp - 0.2) / 0.5, 0, 1);   // bl：ぶれの強さ（速さでなめらかに変わる。止まる直前は0＝止まった絵とまったく同じ見た目）
          for (let j = -1; j <= 1; j++) {
            const tr = (k - j + 80 * s.n) % s.n, oy = (j + f) * CH;
            g.globalAlpha = 1 - 0.5 * bl; g.save(); g.translate(0, oy); reelArt(s, tr, 15, now, i * 2); g.restore();
            if (bl > 0) for (const [d, a] of [[-4, 0.25], [-8, 0.12]]) { g.globalAlpha = a * bl; g.save(); g.translate(0, oy + d); reelArt(s, tr, 15, now, i * 2); g.restore(); }   // ぶれ（2重）
          }
          g.globalAlpha = 1;
        } else {                                                   // 止まった：少し下にすべって戻る
          const e = Math.min(1, (t - stopT) / 0.18), oy = Math.round(Math.sin(e * Math.PI) * 3);
          g.translate(0, oy); reelArt(s, tier, 15, now, i * 2);
        }
        g.restore();
        if (stopped && t - stopT < 0.4) {                          // 止まった瞬間：当たりの線のまわりにきらっ
          const q = (t - stopT) / 0.4; g.fillStyle = '#ffffff'; g.globalAlpha = 1 - q;
          for (let k = 0; k < 4; k++) { const an = k * Math.PI / 2 + 0.6, d = 6 + q * 9, sx = Math.round(x + CW / 2 + Math.cos(an) * d * 1.2), sy = Math.round(y + CH / 2 + Math.sin(an) * d), z = q < 0.5 ? 2 : 1; g.fillRect(sx, sy - z, 1, z * 2 + 1); g.fillRect(sx - z, sy, z * 2 + 1, 1); }
          g.globalAlpha = 1;
        }
        if (i === 2 && s.respun && !stopped) frame(x - 1, y - 1, CW + 2, CH + 2, (now / 80 | 0) % 2 ? '#ffd84a' : '#fff3a0');   // 리스핀中の3つ目
        // リールの上下の影（丸いドラムに見えるように）
        g.fillStyle = 'rgba(74,47,60,0.22)'; g.fillRect(x, y, CW, 3); g.fillRect(x, y + CH - 3, CW, 3);
        g.fillStyle = 'rgba(74,47,60,0.12)'; g.fillRect(x, y + 3, CW, 2); g.fillRect(x, y + CH - 5, CW, 2);
        if (glow) {                                                // コウモリ以上：きらきら
          g.fillStyle = '#ffffff';
          for (let k = 0; k < 2; k++) { const ph = (now / 500 + k * 0.5 + i * 0.3) % 1; if (ph < 0.5) { const sx = x + (k ? CW - 4 : 3), sy = y + (k ? CH - 5 : 4), z = ph < 0.25 ? 1 : 2; g.fillRect(sx, sy - z, 1, z * 2 + 1); g.fillRect(sx - z, sy, z * 2 + 1, 1); } }
        }
        if (pairOn || (allSame && stopped)) frame(x - 1, y - 1, CW + 2, CH + 2, pulse > 0.5 ? '#ffd84a' : '#fff3a0');   // 2つ・3つそろった：そのリールのまわりが光る（2ドットのふち）
      }
      if (s.mg) drawMerge(now, s);                                 // 2つそろい：機械の中で合体して見せる
      if ((s.respun || s.again) && t < s.stops[2]) {               // 「리스핀!」／スペシャルの「한 번 더! ×N」（回り直すたびに少し大きく）
        const ag = s.again && !s.respun, p = Math.min(1, (t - (ag ? 0 : s.rsT)) / 0.25), sz = Math.round(8 + (ag ? Math.min(4, s.again) : 0) + 5 * easeBack(p)), rt = ag ? `${u().spAgain} ×${s.again + 1}` : u().respin;
        g.font = `900 ${sz}px ${FNT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        g.lineWidth = 3; g.strokeStyle = '#754c60'; g.strokeText(rt, 0, -MH / 2 - 10); g.fillStyle = (now / 90 | 0) % 2 ? '#ffe066' : '#fff8e6'; g.fillText(rt, 0, -MH / 2 - 10);
      }
      // 3つそろい：機械の上に大きな「+N」（ほめ言葉は出さない）
      if (s.sptxt && t >= s.stops[2] + 0.1) {   // スペシャルスロットの2つそろい：「金色の雨」
        const p = Math.min(1, (t - s.stops[2] - 0.1) / 0.3), sz = Math.round(8 + 6 * easeBack(p));
        g.font = `900 ${sz}px ${FNT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        g.lineWidth = 3; g.strokeStyle = '#754c60'; g.strokeText(s.sptxt, 0, -MH / 2 - 12 - p * 4); g.fillStyle = '#ffe066'; g.fillText(s.sptxt, 0, -MH / 2 - 12 - p * 4);
      }
      if (allSame && t >= s.stops[2] + 0.1 && s.bonus) {
        const p = Math.min(1, (t - s.stops[2] - 0.1) / 0.3), sz = Math.round(10 + 10 * easeBack(p));
        g.font = `900 ${sz}px ${FNT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        g.lineWidth = 3; g.strokeStyle = '#754c60'; g.strokeText('+' + fmt(s.bonus), 0, -MH / 2 - 12 - p * 4); g.fillStyle = '#ffe066'; g.fillText('+' + fmt(s.bonus), 0, -MH / 2 - 12 - p * 4);
      }
      // 当たりの線（左右のドットの三角）
      for (const sd of [-1, 1]) { const ex = sd < 0 ? CX0 - 7 : CX0 + CW * 3 + 6, cy = CY0 + CH / 2; for (let k = 0; k < 3; k++) R(sd < 0 ? ex + k : ex + 2 - k, cy - 2 + k, 1, 5 - 2 * k, '#a3341a'); }
      // 受け皿（濃い口）
      pxBox(-MW / 2 + 8, MH / 2 - 14, MW - 16, 9, W[0], '#5a3a48', '#7a5a68'); R(-MW / 2 + 12, MH / 2 - 11, MW - 24, 3, '#2a1e28');
      // レバー（右）：灰色の金具に、ドットの棒と赤い玉。最初に引かれて下がり、戻る
      const pull = t < 0.45 ? Math.sin(Math.min(1, t / 0.45) * Math.PI) : 0, ky = Math.round(-30 + pull * 26), kx = MW / 2 + 5;
      R(kx - 2, ky, 4, -3 - ky, W[0]); R(kx - 1, ky, 2, -4 - ky, '#d8dade'); R(kx, ky, 1, -4 - ky, '#a7a9ad');   // 棒
      pxBox(MW / 2 - 1, -9, 7, 13, W[0], '#a7a9ad', '#d8dade', '#7d8087');   // 金具
      blob(kx, ky - 4, [4, 6, 8, 8, 8, 8, 6, 4], W[0]); blob(kx, ky - 3, [2, 4, 6, 6, 4, 2], '#e05a48');   // 玉
      R(kx - 2, ky - 2, 2, 1, '#ffb0a0'); R(kx - 1, ky - 3, 1, 1, '#ffd0c4'); R(kx + 1, ky + 1, 2, 1, '#a3341a');
    }
    // 盤がまん中へ出ているあいだ、いつもの場所に残る空の丸の中を ねこが走る（大きい丸は2匹）。ときどき ぴょん
    function holeCats(e, now) {
      const wh = st.wh, dt = Math.min(0.05, Math.max(0, (now - (wh.ct || now)) / 1000)), ch = Math.min(20, wh.chainI || 0); wh.ct = now;
      wh.ca = ((wh.ca || 0) + (1.4 + (wh.phase === 'spin' || wh.phase === 'pickc' ? 1.8 : 0) + 0.1 * ch) * dt) % TAU;   // 盤が回っているあいだと 연속 が多いほど速く
      const R0 = RC.r * 0.52, n = RC.r >= 28 ? 2 : 1, k = PET_K; if (R0 < 8) return;
      g.imageSmoothingEnabled = false; g.globalAlpha = e;
      for (let i = 0; i < n; i++) {
        const a = -(wh.ca || 0) * 1.3 + i * Math.PI, left = Math.sin(a) < 0, hop = Math.max(0, Math.sin(now / 260 + i * 2)) ** 6 * 4;   // ねこの丸は反時計回り：上半分は左向き
        const img = Cat.frame('run', now / 70 + i * 3 | 0, left), fx = left ? Cat.W - 1 - Cat.FOOT.x : Cat.FOOT.x;
        const px = Math.round(RC.cx + Math.cos(a) * R0), py = Math.round(RC.cy + Math.sin(a) * R0 * 0.8 + Cat.H * k / 3 - hop);
        g.drawImage(img, px - fx * k, py - (Cat.FOOT.y + 1) * k, Cat.W * k, Cat.H * k);
      }
      g.globalAlpha = 1;
    }
    // まん中の大きなルーレット：いつもの場所の盤が大きくなって出てきて回り、止まって結果を見せたら戻る
    function drawRoulBig(now) {
      const wh = st.wh; if (wh.rz <= 0) return;
      const e = wh.rz * wh.rz * (3 - 2 * wh.rz), R1 = Math.min(BW, BH) * 0.27, cx1 = midX, cy1 = Math.min(BH / 2, TOP + (F - TOP) / 2) + 6;
      g.globalAlpha = 0.5 * e; R(-8, -8, BW + 16, BH + 16, '#2a1e28'); g.globalAlpha = 1;
      const bp = wh.bp || 0, cx = RC.cx + (cx1 - RC.cx) * e, cy = RC.cy + (cy1 - RC.cy) * e, r = (RC.r + (R1 - RC.r) * e) * (1 + 0.06 * bp * e);   // bp：止まるたびに、どんと少し大きく
      if (bp > 0) { g.globalAlpha = 0.16 * bp * e; R(-8, -8, BW + 16, BH + 16, '#fff6d0'); g.globalAlpha = 1; }   // 画面がぱっと明るく
      holeCats(e, now);
      if ((wh.chainI || 0) >= 2) {   // 連続：数がふえるほど、光の輪が太く・明るく、光のすじが回り、「×N 연속!」の色が変わる
        const n = wh.chainI, m = Math.min(12, n), pl = 0.5 + 0.5 * Math.sin(now / (70 - m * 3)), col = n >= 20 ? `hsl(${now / 4 % 360},95%,72%)` : n >= 10 ? '#ff9ad8' : n >= 5 ? '#ffb35c' : '#ffe066';
        if (n >= 4) {   // 光のすじ（盤のうしろで回る）
          const nr = 12, rot = now / (900 - m * 40);
          g.globalAlpha = e * (0.08 + 0.015 * m) * (0.7 + 0.3 * pl); g.fillStyle = n >= 10 ? '#ffd8f2' : '#fff3a0';
          for (let i = 0; i < nr; i++) { const a = rot + i / nr * TAU; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r * (1.9 + 0.1 * m / 12), a, a + TAU / nr / 2.4); g.closePath(); g.fill(); }
          g.globalAlpha = 1;
        }
        g.globalAlpha = e * Math.min(1, 0.3 + 0.07 * m) * (0.6 + 0.4 * pl); g.strokeStyle = n >= 10 ? '#ffc0ea' : '#fff3a0'; g.lineWidth = 3 + m * 0.6; g.beginPath(); g.arc(cx, cy, r + 9, 0, TAU); g.stroke();
        if (n >= 8) { g.globalAlpha *= 0.6; g.lineWidth = 2; g.strokeStyle = '#fffbe0'; g.beginPath(); g.arc(cx, cy, r + 15 + 3 * pl, 0, TAU); g.stroke(); }
        g.globalAlpha = 1;
        const ct = `×${n} ${u().chain}!`, fs = Math.round((12 + m * 1.3) * (1 + 0.35 * bp)); g.font = `900 ${fs}px ${FNT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#754c60';
        const ty = cy - r - 20 - 3 * bp; g.globalAlpha = e; g.strokeText(ct, cx, ty); g.fillStyle = col; g.fillText(ct, cx, ty); g.globalAlpha = 1;
      }
      drawDisc(cx, cy, r, now);
      const bl = wh.bq ? wh.bq.res : wh.act && wh.act.burst; if (bl && bl.length && e > 0.5) drawBurstRow(cx, Math.round(cy + r + 17), bl, now, (e - 0.5) * 2);
      const txt = resultText(); bnBelow(cx, Math.round(cy + r + 16 + (bl && bl.length ? 18 : 0) + (txt ? 14 : 0)), e); if (!txt || e < 0.6) return;
      g.globalAlpha = (e - 0.6) / 0.4;
      g.font = `900 12px ${FNT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const tw = Math.ceil(g.measureText(txt).width) + 16, ty = Math.round(cy + r + 16), hit = !wh.cw && wh.pick >= 0 && RL[wh.pick].spicy;
      R(Math.round(cx - tw / 2) - 1, ty - 9, tw + 2, 18, '#754c60'); R(Math.round(cx - tw / 2), ty - 8, tw, 16, hit ? '#c9c3b8' : '#ffe066');
      g.fillStyle = '#4a2f3c'; g.fillText(txt, cx, ty + 0.5, BW - 12); g.globalAlpha = 1;
    }
    // まん中のルーレット中の帯（まとめて回した結果など）：盤と結果の絵の下に重ねずに並べる。「×N 연속!」は盤の上のまま
    function bnBelow(cx, y0, e) {
      const L2 = st.pops.filter(p => p.bn && p.l > 0); if (!L2.length) return;
      const sz = Math.max(11, Math.min(18, Math.floor((BH - 6 - y0) / L2.length) - 2)), gap = sz + 3, y1 = Math.min(y0 + sz / 2, BH - 4 - sz / 2 - gap * (L2.length - 1));
      g.font = `900 ${sz}px ${FNT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 2.5; g.strokeStyle = '#754c60'; g.lineJoin = 'round';
      L2.forEach((p, i) => { const y = Math.round(y1 + gap * i); g.globalAlpha = Math.min(1, p.l / 0.3) * e; g.strokeText(p.txt, cx, y, BW - 8); g.fillStyle = p.col || '#fff8e6'; g.fillText(p.txt, cx, y, BW - 8); });
      g.globalAlpha = 1;
    }
    // まとめて回したときの結果：盤の下に絵を1列に（同じものは1つにまとめて「×2」。2つ以上は金色のふち、3つ以上は点滅）。いちばん新しいものは、ぽんと出る
    function drawBurstRow(cx, cy, list, now, al) {
      const gr = []; for (const id of list) { const q = gr.find(x => x.id === id); if (q) q.c++; else gr.push({ id, c: 1 }); }
      const last = list[list.length - 1], IC = 14, ws = gr.map(q => IC + 6 + (q.c >= 10 ? 20 : q.c >= 2 ? 15 : 0)), GAPX = 3, tw = ws.reduce((a, w) => a + w, 0) + GAPX * (gr.length - 1);
      let x = Math.round(cx - tw / 2), fl = (now / 110 | 0) % 2;
      g.globalAlpha = al; g.font = `900 9px ${FNT}`; g.textBaseline = 'middle'; g.textAlign = 'left';
      gr.forEach((q, i) => {
        const w = ws[i], pop = q.id === last ? 1 + 0.25 * (st.wh.bp || 0) : 1, h = IC + 6, y = Math.round(cy - h / 2);
        g.save(); g.translate(x + w / 2, cy); g.scale(pop, pop); g.translate(-(x + w / 2), -cy);
        R(x - 1, y - 1, w + 2, h + 2, q.c >= 3 && fl ? '#ffd84a' : q.c >= 2 ? '#e0a020' : '#754c60'); R(x, y, w, h, q.c >= 3 ? '#fff3b0' : '#f3e5c2');
        if (q.id === 'refill') { g.save(); g.translate(x + 3 + IC / 2, cy); spriteFit(0, IC, now); g.restore(); }   // おかわり：ミツバチ
        else icon(RLID[q.id].icon, x + 3, y + 3, IC);
        if (q.c >= 2) { g.fillStyle = '#a3341a'; g.fillText('×' + q.c, x + IC + 5, cy + 0.5); }
        g.restore(); x += w + GAPX;
      });
      g.globalAlpha = 1;
    }
    // まん中の見せ場（スロット）：スロットゲージの所から機械が大きくなって出てきて、うしろを暗くする。止まって少し見せたら、もとの所へ戻る（そのあいだゲームは止まる）
    function drawShow(now) {
      const wh = st.wh;
      const s = st.slot || st.slotLast;
      if (wh.z <= 0 || !s) return;
      const e = wh.z * wh.z * (3 - 2 * wh.z), S = Math.min(BW * 0.8 / (MW + 20), BH * 0.6 / (MH + 14));
      const x0 = RC.resX, y0 = RC.sY, x = x0 + (BW / 2 - x0) * e, y = y0 + (BH / 2 - 4 - y0) * e, sc = 0.15 + (S - 0.15) * e;
      g.globalAlpha = 0.5 * e; R(-8, -8, BW + 16, BH + 16, '#2a1e28'); g.globalAlpha = 1;
      const kx = s.kick > 0 ? Math.round(Math.sin(now / 12) * s.kick * 14) : 0;   // 止まるたびに少しゆれる
      g.save(); g.translate(Math.round(x + kx), Math.round(y)); g.scale(sc, sc); drawMachine(now, s); g.restore();
    }
    // ───── 復活チャンス（ルーレット）：1ゲームに1回、点線を越えてゲームオーバーになるとき（まん中に大きく。そのあいだゲームは止まる） ─────
    // 盤は REV_CELLS 個の同じ大きさのマス：はずれ（✕）は等間隔に置き、あいだを箱の中の生きものの種類で埋める（小さい種類ほどマスが多い＝当たりやすい）。
    // 当たった種類と、それより小さい種類をぜんぶ（石ころも）＋点線にかかった生きものを、順に ぽん と消す。復活の確率は PF.revive（8/10）
    const REV_W = PF.revive, REV_T = 2.4, REV_SHOW = 1.2, REV_CELLS = 40;   // 第47回：✕ なし（かならず復活）。マスの数を重みで分ける（扇形の大きさ＝確率）
    function reviveCells() {
      let kinds = [...new Set(live().filter(b => !b.rock).map(b => b.t))].sort((a, b) => a - b); if (!kinds.length) kinds = [0];
      const nW = REV_CELLS, w = kinds.map(k => REV_W[k] || 1), ws = w.reduce((a, b) => a + b, 0);
      const raw = w.map(x => x / ws * nW), cnt = raw.map(x => Math.max(1, Math.floor(x)));
      while (cnt.reduce((a, b) => a + b, 0) < nW) { let bi = 0, bv = -1; raw.forEach((x, i) => { const v = x - cnt[i]; if (v > bv) { bv = v; bi = i; } }); cnt[bi]++; }
      while (cnt.reduce((a, b) => a + b, 0) > nW) { const i = cnt.indexOf(Math.max(...cnt)); cnt[i]--; }
      const seq = []; kinds.forEach((k, i) => { for (let j = 0; j < cnt[i]; j++) seq.push(k); });
      return seq;
    }
    function startRevive() {
      st.revUsed = true; st.revAt = st.t; st.overT = 0;
      const cells = reviveCells(), o = { cells, rot: 0, pick: Math.random() * REV_CELLS | 0, done: false, show: 0 };
      o.win = cells[o.pick] !== 'x';
      spinTo(o, REV_CELLS, o.pick, 3); st.rev = o;
    }
    function reviveStep(dt) {
      const o = st.rev;
      if (!o.done) { if (spinStep(o, dt, REV_T, REV_CELLS)) { o.done = true; o.show = REV_SHOW; sparkle(midX, BH / 2, 24); sfx(o.win ? 'revive' : 'lose'); } return; }
      if ((o.show -= dt) > 0) return;
      st.rev = null;
      if (!o.win) return gameOver();
      reviveClear(o.cells[o.pick]);
    }
    function reviveClear(kind) {
      const list = live().filter(b => b.rock || b.t <= kind).sort((a, b) => a.t - b.t || a.y - b.y);   // 小さい種類から順に
      const line = live().filter(b => !list.includes(b) && b.y - b.r < DANGER + 2);
      popQueue(list.concat(line));
      st.overT = 0; st.calm = Math.max(st.calm, (list.length + line.length) * POP_GAP + 3); st.flash = 0.4;
      persist();
    }
    // マスの盤：となり合う同じ種類のマスは1つの扇形にまとめ、絵は1つ（✕ はやわらかい灰色に小さな ✕）
    function discCells(cx, cy, r, rot, cells, hit, now) {
      const n = cells.length, base = TOPA + rot, step = TAU / n, flash = (now / 120 | 0) % 2, runs = [];
      cells.forEach((k, i) => { const q = runs[runs.length - 1]; if (q && q.k === k) q.n++; else runs.push({ k, i0: i, n: 1 }); });
      for (const q of runs) {
        const on = hit >= q.i0 && hit < q.i0 + q.n;
        g.fillStyle = on && flash ? '#fffbe0' : q.k === 'x' ? '#d9d2c6' : PLATE[q.k][0];
        g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, base + q.i0 * step, base + (q.i0 + q.n) * step); g.closePath(); g.fill();
        g.strokeStyle = '#fff8e6'; g.lineWidth = 1; g.stroke();
      }
      for (const q of runs) {
        const am = base + (q.i0 + q.n / 2) * step, sz = Math.max(4, Math.min(r * KIND_S * 1.05, r * step * q.n * 0.55));   // 第50回：どの扇形も同じ大きさ（細い扇形は幅まで）
        g.save(); g.translate(cx + Math.cos(am) * r * 0.64, cy + Math.sin(am) * r * 0.64);
        if (q.k === 'x') { const h = sz * 0.22; g.strokeStyle = '#a0938a'; g.lineWidth = Math.max(1.5, sz * 0.12); g.lineCap = 'round'; g.beginPath(); g.moveTo(-h, -h); g.lineTo(h, h); g.moveTo(h, -h); g.lineTo(-h, h); g.stroke(); g.lineCap = 'butt'; }
        else spriteFit(q.k, sz * 1.1, now);
        g.restore();
      }
      if (hit >= 0) { const q = runs.find(q => hit >= q.i0 && hit < q.i0 + q.n); g.strokeStyle = '#ffd84a'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r - 1, base + q.i0 * step, base + (q.i0 + q.n) * step); g.closePath(); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(cx, cy, r, Math.PI * 1.1, Math.PI * 1.6); g.lineTo(cx, cy); g.fill();
    }
    function drawRevive(now) {
      const o = st.rev; if (!o) return;
      const r = Math.min(BW, BH) * 0.27, cx = midX, cy = Math.min(BH / 2, TOP + (F - TOP) / 2) + 6, ja = lang === 'ja';
      g.globalAlpha = 0.55; R(-8, -8, BW + 16, BH + 16, '#2a1e28'); g.globalAlpha = 1;
      discRim(cx, cy, r, now, o.done ? 'flash' : 'spin'); discCells(cx, cy, r, o.rot, o.cells, o.done ? o.pick : -1, now); discHub(cx, cy, r); discPointer(cx, cy, r, o.tick);
      const txt = o.done ? (o.win ? u().reviveYes : u().reviveNo) : u().reviveTitle;
      g.font = `900 12px ${FNT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const tw = Math.ceil(g.measureText(txt).width) + 16, ty = Math.round(cy + r + 16);
      R(Math.round(cx - tw / 2) - 1, ty - 9, tw + 2, 18, '#754c60'); R(Math.round(cx - tw / 2), ty - 8, tw, 16, o.done && !o.win ? '#c9c3b8' : o.done ? '#8fd9a8' : '#ffe066');
      g.fillStyle = '#4a2f3c'; g.fillText(txt, cx, ty + 0.5, BW - 12);
      if (!o.done) { g.font = `800 8px ${FNT}`; g.fillStyle = '#fff8e6'; g.fillText(u().reviveSub, cx, ty + 15, BW - 12); }
    }

    function gameOver() {
      st.over = true; clearSave(); sfx('over'); st.fever = 0; st.rush = 0; feverG = false;
      if (demo) console.log('DEMO_OVER ' + Math.round(st.t) + 's score ' + st.score + ' slots ' + st.slots + ' rolls ' + (st.rolls || 0) + ' merges ' + (st.dm || 0) + ' at100k ' + (st.dm100 || '-') + ' c5 ' + (st.c5 || 0) + ' drops ' + (st.dn || 0) + ' rev ' + (st.revAt | 0));   // 確認用：自動プレイの1ゲームの長さとスロットの回数
      if (demo && opts.ff) { restart(); return; }       // 確認用（?merge=1&demo=1&ff=秒）：早送りのあいだは続けて何回も遊び、長さを測る
      const b = Math.max(cur.best, st.score); save('pf5-merge-best' + SFX, b);   // cur.best：「もう一度」で続けたときも、前の判までの最高とくらべる
      cur.best = b; cur.maxScore = Math.max(cur.maxScore || 0, st.score);
      const sc = st.score;
      showResult(() => ({ title: u().mergeOver, lines: [`${u().score} <b>${fmt(sc)}</b> · ${u().best} ${fmt(b)}`],
        buttons: [[u().again, () => { hideResult(); restart(); }, true], [u().details, () => close({ details: true, maxScore: cur.maxScore })], [u().close, () => close({ maxScore: cur.maxScore })]] }));
      records(st.score);
    }
    // 記録：Top 10 に入ればニックネームを入れて保存。入らなければ表だけ見せる
    async function records(score) {
      const box = document.createElement('div'), LB = window.Leaderboard;
      box.className = 'lbx'; resultEl.insertBefore(box, resultEl.querySelector('.btns'));
      const showBoard = (hi, msg) => window.UI.renderBoard(box, BOARD, hi, msg);
      // 確認用のオプション（?gold ?reels ?roul など）を使った回は、順位表に載せない（docs に書いてあるので、だれでも使えるため）
      if (TESTED || st.tst) return showBoard(-1, u().lbTest);   // st.tst：確認用のオプションで進めた判を、あとでオプションなしで続けたとき
      if (!(await LB.qualifies(BOARD, score))) return showBoard(-1);
      box.innerHTML = `<span class="lbform"><input maxlength="${LB.NAME_MAX}" placeholder="${esc(u().lbName)}" aria-label="${esc(u().lbName)}"><button class="main">${esc(u().lbSave)}</button></span><small class="lbnote">${esc(u().lbNote)}</small>`;
      const inp = box.querySelector('input'), btn = box.querySelector('button');
      let done = false;
      const submit = async () => {
        if (done) return; done = true;
        const r = await LB.save(BOARD, inp.value, score);
        await showBoard(r.rank, u().lbSaved);
        celebrate(box, r.rank);
      };
      btn.addEventListener('click', submit);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
      setTimeout(() => inp.focus(), 40);
      if (demo) inp.value = '<b>데모냥</b>이에요1234';   // 確認用（入力欄の表示だけ。共有の順位表には送らない）
    }
    // 左の野原のねこ：ゆっくり歩いては止まってひと休み（絵はそのまま。左向きは左右反転だけ）。10万点ごとに1匹ふえて、それぞれ勝手に走りまわる
    const P0 = LY.pet && [LY.pet[0][0] + LY.pet[0][2] / 2, LY.pet[0][1] + LY.pet[0][3] / 2];
    const pets = LY.pet ? [{ x: P0[0], y: P0[1], tx: P0[0], ty: P0[1], rest: 1, left: false, way: [], surp: 0, born: 0 }] : [];
    // ねこの絵の形をした金色の板（光るふち用。コマごとに一度だけ作る）
    const silC = new Map();
    function tintSil(img, col) { let m = silC.get(img); if (!m) silC.set(img, m = new Map()); let c = m.get(col); if (!c) { c = mk(img.width, img.height); const q = c.getContext('2d'); q.drawImage(img, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, c.width, c.height); m.set(col, c); } return c; }
    // 「〜タイム」の野原：火の粉（피버）・星と風（러시）
    const petFx = [];
    const PARTY = ['#ff7ad9', '#ff4fb8', '#b07aff', '#ffd84a', '#ffffff'];   // 피버 타임の色（ピンク・マゼンタ・むらさき・金）
    const HEART = [[1, 0], [3, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3]];
    function petFxStep(dt) {
      const fv = st.fever > 0, ru = st.rush > 0 && !fv;   // 피버 세트はパーティーの色
      const fxK = Math.min(1, 12 / pets.length);   // ねこが多いときは、1匹あたりの粒を減らす（全体で12匹ぶんまで。51匹だと粒が1600こ近くになって重かった）
      for (const p of pets) {
        if (fv && Math.random() < dt * 14 * fxK) petFx.push({ k: 'party', s: Math.random() < 0.5 ? 0 : 1, c: PARTY[Math.random() * PARTY.length | 0], x: p.x + rnd(-8, 8), y: p.y - rnd(4, 10), vx: rnd(-8, 8), vy: -rnd(16, 30), l: 0, L: rnd(0.6, 1) });   // 피버：ねこのまわりにハートときらきら
        if (ru && Math.random() < dt * 26 * fxK) petFx.push({ k: 'star', x: p.x + (p.left ? 9 : -9), y: p.y - 9 + rnd(-4, 4), vx: p.left ? 26 : -26, vy: rnd(-8, 8), l: 0, L: rnd(0.45, 0.75) });
      }
      if (ru && PB && Math.random() < dt * 16) petFx.push({ k: 'wind', x: PB[2] + 20, y: rnd(PB[1] - 24, PB[3]), vx: -rnd(240, 340), vy: 0, l: 0, L: 1.3, w: rnd(10, 26) });
      if (fv && PB && Math.random() < dt * 18) petFx.push({ k: 'party', s: 2, c: PARTY[Math.random() * PARTY.length | 0], x: rnd(PB[0], PB[2]), y: PB[1] - 30, vx: rnd(-10, 10), vy: rnd(28, 46), l: 0, L: rnd(1.2, 1.8), w: Math.random() * 6 });   // 上から紙ふぶき
      for (const q of petFx) { q.x += q.vx * dt; q.y += q.vy * dt; q.l += dt; }
      for (let i = petFx.length - 1; i >= 0; i--) if (petFx[i].l >= petFx[i].L) petFx.splice(i, 1);
      if (petFx.length > 400) petFx.splice(0, petFx.length - 400);
    }
    // 野原の色（背景のすぐ上。箱・板はこの上に描くので、色がつくのは野原だけ）：피버は夕焼けのオレンジ、러시は空色と金色。画面のふちほど濃い
    function drawFieldTint(now) {
      const fv = st.fever > 0, ru = st.rush > 0 && !fv; if (!ru && !fv) return;
      const pl = 0.5 + 0.5 * Math.sin(now / 260), gr = g.createRadialGradient(BW / 2, BH / 2, Math.min(BW, BH) * 0.25, BW / 2, BH / 2, Math.max(BW, BH) * 0.62);
      if (fv) { gr.addColorStop(0, `rgba(255,170,230,${0.08 + 0.04 * pl})`); gr.addColorStop(1, `rgba(165,90,235,${0.28 + 0.07 * pl})`); }   // 피버：パーティーのピンク〜むらさき（火の色にしない）
      else { gr.addColorStop(0, `rgba(255,226,120,${0.1 + 0.05 * pl})`); gr.addColorStop(1, `rgba(100,180,255,${0.34 + 0.06 * pl})`); }
      g.fillStyle = gr; g.fillRect(0, 0, BW, BH);
    }
    function drawPetTime(now) {
      for (const q of petFx) {
        const a = 1 - q.l / q.L;
        if (q.k === 'party') {                              // 피버：ハート（0）・きらきら（1）・紙ふぶき（2、ひらひら回る）
          g.globalAlpha = Math.min(1, a * 1.6); const x = Math.round(q.x + (q.s === 2 ? Math.sin(q.l * 5 + q.w) * 3 : 0)), y = Math.round(q.y);
          if (q.s === 0) for (const [hx, hy] of HEART) R(x - 2 + hx, y - 2 + hy, 1, 1, q.c);
          else if (q.s === 1) { R(x - 1, y, 3, 1, q.c); R(x, y - 1, 1, 3, q.c); }
          else R(x, y, Math.sin(q.l * 9 + q.w) > 0 ? 2 : 1, 2, q.c);
        }
        else if (q.k === 'star') { g.globalAlpha = a; const x = Math.round(q.x), y = Math.round(q.y), c = (q.L * 10 | 0) % 2 ? '#fff8c0' : '#ffd84a'; R(x - 1, y, 3, 1, c); R(x, y - 1, 1, 3, c); }
        else { g.globalAlpha = 0.5 * Math.min(1, a * 2); R(Math.round(q.x), Math.round(q.y), Math.round(q.w), 1, '#ffffff'); }
      }
      g.globalAlpha = 1;
    }
    function surprise() { for (const p of pets) { p.surp = 1.1; p.rest = Math.max(p.rest, 1.2); } }
    // 点数に合わせてねこの数をそろえる（fx：葉っぱがぱっと舞って、ぽんと出てくる）
    function syncPets(fx) {
      if (!LY.pet) return;
      const want = Math.min(CAT_SHOW, 1 + Math.min(CAT_MAX, Math.floor(st.score / CAT_EVERY) + (dopa ? 0 : st.catM || 0)));   // 일반：点数ぶん＋作った白ねこの数
      if (pets.length > want) pets.length = want;
      while (pets.length < want) {
        const z = LY.pet[Math.random() * LY.pet.length | 0], [x, y] = ptIn(z);
        pets.push({ x, y, tx: x, ty: y, rest: rnd(0.8, 1.6), left: Math.random() < 0.5, way: [], surp: 0, born: fx ? 0.5 : 0 });
        if (!fx) continue;
        for (let i = 0; i < 14; i++) { const an = rnd(-Math.PI, 0), v = rnd(20, 50); st.parts.push({ x: x + rnd(-4, 4), y: y - 6, vx: Math.cos(an) * v, vy: Math.sin(an) * v, l: rnd(0.5, 0.9), c: ['#8fd36a', '#5fa64a', '#c8e88a', '#fff6a8'][i % 4] }); }
        sfx('pair');
      }
    }
    const inZ = (z, x, y) => x >= z[0] && x <= z[0] + z[2] && y >= z[1] && y <= z[1] + z[3];
    const ptIn = z => [rnd(z[0], z[0] + z[2]), rnd(z[1], z[1] + z[3])];
    const sect = (a, b) => { const x0 = Math.max(a[0], b[0]), y0 = Math.max(a[1], b[1]); return ptIn([x0, y0, Math.min(a[0] + a[2], b[0] + b[2]) - x0, Math.min(a[1] + a[3], b[1] + b[3]) - y0]); };
    // 行き先：野原の広さに比べて選ぶ（広い所ほど行きやすい）。いまいる所とはなるべくちがう所へ、遠くまで。ときどき もう1か所 寄り道する
    // 行けるのは、いまの所から重なりをたどって着ける範囲だけ（compact の上の帯など、つながっていない所へは行かない）
    const zReach = a => { const seen = new Set([a]), q = [a]; while (q.length) { const c = q.shift(); for (const n of LY.pet) if (!seen.has(n) && meet(c, n)) { seen.add(n); q.push(n); } } return seen; };
    const zPick = here => { const R0 = zReach(here), Zs = LY.pet.filter(q => R0.has(q)), wt = q => q[2] * q[3] * (q[4] || 1); let z = null; for (let i = 0; i < 3 && (!z || z === here); i++) { let r = Math.random() * Zs.reduce((a, q) => a + wt(q), 0); z = Zs.find(q => (r -= wt(q)) <= 0) || Zs[0]; } return z; };
    // 範囲どうしの道：重なっている範囲をたどって行く（幅優先）。重なった所を1点ずつ通るので、池・柵・箱をよける
    const meet = (a, b) => Math.min(a[0] + a[2], b[0] + b[2]) > Math.max(a[0], b[0]) && Math.min(a[1] + a[3], b[1] + b[3]) > Math.max(a[1], b[1]);
    function zPath(Zs, a, b) {
      const prev = new Map([[a, null]]), q = [a];
      while (q.length) { const c = q.shift(); if (c === b) break; for (const n of Zs) if (!prev.has(n) && meet(c, n)) { prev.set(n, c); q.push(n); } }
      if (!prev.has(b)) return [a, b];
      const p = []; for (let c = b; c; c = prev.get(c)) p.unshift(c); return p;
    }
    const zNear = (Zs, x, y) => Zs.find(q => inZ(q, x, y)) || Zs.reduce((m, q) => { const d = Math.hypot(x - clamp(x, q[0], q[0] + q[2]), y - clamp(y, q[1], q[1] + q[3])); return d < m[1] ? [q, d] : m; }, [Zs[0], 1e9])[0];
    function route(way, here, z) { const p = zPath(LY.pet, here, z); for (let i = 1; i < p.length; i++) way.push(sect(p[i - 1], p[i])); way.push(ptIn(z)); return z; }
    function petPlan(pet) {
      const here = zNear(LY.pet, pet.x, pet.y), way = [];
      const z = route(way, here, zPick(here));
      if (Math.random() < 0.4) route(way, z, zPick(z));
      pet.way = way; [pet.tx, pet.ty] = pet.way.shift();
      pet.sp = rnd(0.7, 1.4); pet.dash = Math.random() < (hype() ? 0.35 : 0.12);   // ねこごとに速さがちがう。ときどき 全力で走る
    }
    // 러시 타임：ねこが金色に光って、野原の上を宙がえりしながら飛びまわる（町の突進のコマ 15〜25）。피버 타임は速く走る
    const PB = LY.pet && LY.pet.reduce((a, z) => [Math.min(a[0], z[0]), Math.min(a[1], z[1]), Math.max(a[2], z[0] + z[2]), Math.max(a[3], z[1] + z[3])], [1e9, 1e9, -1e9, -1e9]);
    const FZ = LY.fly || (PB && [[PB[0], PB[1], PB[2] - PB[0], PB[3] - PB[1]]]);   // 飛ぶ範囲（fly がなければ、ねこの範囲ぜんぶを囲む四角1つ）
    // ラッシュ中：ねこが野原の上を飛ぶ。ねこごとに「輪の大きさ・速さ・高さ・横の位置・形（だ円か8の字）」がちがい、4〜7秒ごとに次の値へゆっくり変わる。
    // ときどき（6〜11秒に1回）野原の反対側へ さっと横切る（スウープ）。全部が同じ8の字をなぞらないように、でも ばらばらすぎないように
    const flyKey = () => ({ w: rnd(0.8, 2.2), ax: rnd(0.55, 1.0), ay: rnd(0.4, 1.0), ox: rnd(-0.3, 0.3), oy: rnd(-0.4, 0.35), k: Math.random() < 0.4 ? 2 : 1, ps: rnd(0, TAU) });   // 第43回：輪を大きく・ばらばらに
    function petFly(pet, dt) {
      pet.flying = true; pet.rest = 0; pet.way = [];
      if (!pet.fp) { pet.fp = flyKey(); pet.fq = flyKey(); pet.fT = rnd(4, 7); pet.fl = rnd(0, TAU); pet.swT = rnd(2, 7); pet.fv = rnd(110, 200); }
      const p = pet.fp, q = pet.fq, a = Math.min(1, dt * 0.6);
      for (const key of ['w', 'ax', 'ay', 'ox', 'oy']) p[key] += (q[key] - p[key]) * a;   // 次の値へ ゆっくり近づく
      if ((pet.fT -= dt) <= 0) { pet.fq = flyKey(); pet.fT = rnd(4, 7); if (Math.random() < 0.3) p.k = pet.fq.k; }
      pet.fl += dt * p.w;
      const Z = pet.fz || (pet.fz = FZ.find(q => inZ(q, pet.x, pet.y)) || LY.pet.find(q => inZ(q, pet.x, pet.y)) || zNear(FZ, pet.x, pet.y)), B = [Z[0], Z[1], Z[0] + Z[2], Z[1] + Z[3]];   // いま飛んでいる範囲（飛ぶ範囲の外にいたら、いま歩いている範囲から。箱の上を横切らない）
      const W = (B[2] - B[0]) / 2, Hh = Math.max(14, (B[3] - B[1]) / 2 + 10), cx = (B[0] + B[2]) / 2 + W * p.ox, cy = (B[1] + B[3]) / 2 - 10 + Hh * p.oy;
      const top = LY.fly ? B[1] : B[1] > F ? B[1] - 2 : B[1] - (B[3] - B[1] > 40 ? 28 : 2);   // fly のある横長：範囲の上までだけ（箱・つぎの箱にかからない）   // 箱の下の草地（スマホ）なら箱にかからない   // 細い草地（縦長の画面）では、箱にかからないように
      let tx = cx + W * p.ax * Math.sin(pet.fl), ty = cy - Hh * p.ay * Math.sin(pet.fl * p.k + p.ps) - 6 * Math.abs(Math.sin(pet.fl * 3)), v = pet.fv;
      if (pet.sw) {                                       // スウープ：反対側の端へ速く横切る
        pet.sw.t -= dt; tx = pet.sw.x; ty = pet.sw.y; v = 280;
        const got = Math.hypot(tx - pet.x, ty - pet.y) < 4;
        if (got && pet.sw.nz) pet.fz = pet.sw.nz;   // 重なった所に着いたら、となりの範囲へ移る（着く前に時間切れなら移らない。箱の上を横切らない）
        if (pet.sw.t <= 0 || got) pet.sw = null;
      } else if ((pet.swT -= dt) <= 0) {
        pet.swT = rnd(4, 8); const toR = pet.x < (B[0] + B[2]) / 2, nb = FZ.filter(n => n !== Z && meet(Z, n));   // 4〜8秒ごと。半分は となりの範囲へ、ほかは野原のどこか・反対側の端へ
        if (nb.length && Math.random() < 0.5) { const nz = nb[Math.random() * nb.length | 0], [x, y] = sect(Z, nz); pet.sw = { x, y, t: 1.8, nz }; }
        else pet.sw = Math.random() < 0.4 ? { x: rnd(B[0], B[2]), y: rnd(top, B[3]), t: 1.2 } : { x: toR ? B[2] - rnd(0, 12) : B[0] + rnd(0, 12), y: rnd(top, B[3]), t: 1.2 };
      }
      ty = clamp(ty, top, B[3]); tx = clamp(tx, B[0], B[2]);
      const dx = tx - pet.x, dy = ty - pet.y, d = Math.hypot(dx, dy); v *= dt;
      if (Math.abs(dx) > 0.3) pet.left = dx < 0;
      if (d > v) { pet.x += dx / d * v; pet.y += dy / d * v; } else { pet.x = tx; pet.y = ty; }
    }
    const hype = () => st.rush > 0 || st.fever > 0;   // ラッシュ・フィーバー中：ねこが金色に光って速く走る
    function petStep(pet, dt) {
      if (pet.born > 0) pet.born = Math.max(0, pet.born - dt);
      if (st.rush > 0 && PB) return petFly(pet, dt);
      if (pet.flying) { pet.fp = null; pet.sw = null; pet.fz = null; pet.flying = false; petPlan(pet); }   // 次に飛ぶときは新しい輪。おりたら、いまの所から道を引き直す（飛ぶ前の行き先へまっすぐ行くと箱を横切る）
      if (pet.surp > 0) { pet.surp -= dt; return; }   // びっくりしているあいだは止まる
      if (pet.rest > 0 && hype()) pet.rest = Math.min(pet.rest, 0.3);   // 피버中は ほとんど休まない
      if (pet.rest > 0) { pet.rest -= dt; if (pet.rest <= 0) petPlan(pet); return; }
      const dx = pet.tx - pet.x, dy = pet.ty - pet.y, d = Math.hypot(dx, dy), v = (hype() ? 48 : 16) * (pet.sp || 1) * (pet.dash ? 2.4 : 1) * dt;
      if (Math.abs(dx) > 0.5) pet.left = dx < 0;
      if (d > v) { pet.x += dx / d * v; pet.y += dy / d * v; return; }
      pet.x = pet.tx; pet.y = pet.ty;
      if (pet.way.length) [pet.tx, pet.ty] = pet.way.shift(); else pet.rest = hype() ? rnd(0.05, 0.3) : rnd(0.8, 3.5);
    }

    function restart() { clearSave(); feverG = false; pets.length = Math.min(pets.length, 1); Object.assign(st, { tst: false, t: 0, balls: [], fx: [], curT: pick(), nextT: pick(), cool: 0.3, score: 0, over: false, overT: 0, parts: [], pops: [], maxTier: 0, acc: 0, ...fresh0() }); }

    // 確認用（?merge=1&mfx=1）：箱に小物を並べ、同じものを2つ落として合体の瞬間を見せる
    if (opts.mfx) {
      const W2 = (L + Rw) / 2;
      [[0, L + 9], [1, L + 28], [2, L + 50], [3, Rw - 52], [2, Rw - 23], [1, W2 + 9]].forEach(([t, x]) => st.balls.push(newBall(t, x, F - RAD[t] - 1)));
      st.balls.push(newBall(5, W2 - 21, F - 52, 52, 0), newBall(5, W2 + 23, F - 52, -52, 0));
    }

    // 確認用（?merge=1&mnear=1）：箱を危険ラインの近くまで埋めて「ゲームオーバー直前」を見せる（&mover=1 は止めずに、そのままゲームオーバーへ）
    if (opts.near) { st.overT = 1; st.freeze = 0; }   // 止めた絵（危険ラインの点滅は続く）
    if (opts.overSoon) for (let k = 0; k < 5; k++) [0.2, 0.5, 0.8].forEach((p, j) => st.balls.push(newBall((k + j) % 2 ? 6 : 7, L + (Rw - L) * p, F - 30 - k * 55)));   // 大きい段を交互に積む（くっつかない）
    if (opts.near) for (let y = F - 15, row = 0; y > DANGER - 2; y -= 26, row++) for (let x = L + 16, k = 0; x < Rw - 14; x += 29, k++) { const t = [0, 2, 1, 3][(k + row * 2) % 4]; st.balls.push(newBall(t, x + (row % 2) * 6, y, 0, 0)); }   // となり・上下が別の段になるように並べる

    function easeBack(p) { const c = 1.3; return p >= 1 ? 1 : 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); }

    // 途中の判の保存（閉じる・Esc・ページを離れるとき）。配置（横長・縦長）が変わっていたら、箱の中の位置を比で移す
    const TESTED = !!(opts.gold || opts.reels || opts.roul || opts.slot || opts.revive || opts.rpick || opts.overSoon || opts.near || opts.ff || opts.demo || opts.peek || opts.mfx);
    const SAVE = 'pf5-merge-save' + SFX, keepSave = opts.keepSave || !(opts.mfx || opts.demo || opts.ff || opts.near || opts.overSoon || opts.roul || opts.gold || opts.slot || opts.revive);
    function clearSave() { try { localStorage.removeItem(SAVE); } catch (e) { /* 無視 */ } }
    function persist() {
      if (!keepSave) return;
      if (st.over) return clearSave();
      const balls = st.balls.concat(st.fx.flatMap(f => f.done ? [] : [f.a, f.b]), st.abs ? st.abs.list.filter(o => !o.done).map(o => o.b) : []).map(b => [Math.round((b.x - L) * 10) / 10, Math.round((F - b.y) * 10) / 10, b.t, Math.round(b.a * 100) / 100, b.gold || b.gq != null ? 1 : 0, b.rock ? 1 + b.hits : 0, st.pq && st.pq.list.includes(b) ? 1 : 0]);
      save(SAVE, { v: 12, tst: TESTED || st.tst ? 1 : 0, rv: st.revUsed && !st.rev ? 1 : 0, w: Rw - L, balls, score: st.score, curT: st.curT, nextT: st.nextT, maxTier: st.maxTier,
        curG: st.curG, nextG: st.nextG, spins: st.spins, rg: Math.round(st.rg * 10) / 10, rl: st.rolls || 0, tm: Math.round(st.pt * 10) / 10, hn: st.dn || 0, hd: st.hd || 0, dbl: st.dbl | 0, dx: st.dblX || 0, gq: st.gq || 0, spf: st.spForce || 0, cm: st.catM || 0, mc: st.mc, slotQ: st.slotQ, slotSp: st.slotSp,
        fever: Math.round(st.fever * 10) / 10, gt: Math.round((st.goldT || 0) * 10) / 10, rush: Math.round(st.rush * 10) / 10, rf: +st.rushFever || 0, fx: st.feverX || 0, sp: st.slotPend,
        cb: st.combo >= 2 && st.comboT > 0 ? [st.combo, Math.round(st.comboT * 100) / 100, st.comboSum] : null, ch: st.wh.chainI ? [st.wh.chainI - (st.wh.phase === 'spin' ? 1 : 0), Math.round((st.wh.chainT || 0) * 10) / 10, st.wh.chainPaid || 0] : null,
        qk: Math.round(st.quake * 10) / 10, bc: st.blowC || 0, wa: st.wh.phase === 'pickc' ? { id: 'wipe' } : (st.wh.phase === 'show' || st.wh.phase === 'back') && st.wh.act ? st.wh.act : null });   // 콤보・연속・ゆれ・出たのにまだかかっていないルーレットの結果も（? やEscで出ても切れない）   // 回っている途中・スロットの途中の1回も spins・slotQ に入っている（効果がかかるときに減らす）
    }
    if (keepSave) {
      const sv = load(SAVE, null);
      if (sv && ![4, 5, 6, 7, 8, 9, 10, 11, 12].includes(sv.v)) clearSave();  // 以前の形の判（大きさ・箱の高さが違う）は使わず、新しい判から（第4版からは箱が同じなので読む。hide など今はない項目は無視）
      else if (sv && Array.isArray(sv.balls)) {
        const kx = (Rw - L) / (sv.w || (Rw - L));
        const popL = [];
        for (const [x, y, t, a, gd, rk, dm] of sv.balls) if (RAD[t]) { const r = RAD[t], b = newBall(t, clamp(L + x * kx, L + r, Rw - r), Math.max(TOP + r, F - y * kx), 0, 0); b.a = a || 0; b.age = 2; b.gold = !!gd; if (rk) { b.rock = true; b.hits = rk - 1; } st.balls.push(b); if (dm === 1) popL.push(b); }
        const sx = sv.v < 12 ? 10 : 1;   // 第11版までは点数が1/10（そろえる）
        Object.assign(st, { score: (sv.score | 0) * sx, curT: sv.curT | 0, nextT: sv.nextT | 0, maxTier: sv.maxTier | 0, cool: 0.3,
          curG: !!sv.curG, nextG: !!sv.nextG, spins: sv.spins | 0, rolls: sv.rl | 0, pt: +sv.tm || 0, hw: sv.tm >= HARD_AT, dn: sv.hn | 0, hd: sv.tm ? sv.hd | 0 : 0, rg: Math.max(0, +sv.rg || 0), dbl: +sv.dbl || 0, dblX: +sv.dx || 0, gq: sv.gq | 0, spForce: sv.spf | 0, catM: sv.cm | 0,
          mc: clamp(sv.mc | 0, 0, SLOT_EVERY - 1), slotQ: sv.slotQ | 0, slotSp: Math.min(sv.slotSp | 0, sv.slotQ | 0), revUsed: !!sv.rv, tst: !!sv.tst,
          rush: +sv.rush || 0, rushFever: sv.rf ? (sv.rf > 1 ? +sv.rf : FEVER_BIG) : 0, feverX: +sv.fx || FEVER_X, slotPend: sv.sp || null });
        if (sv.gt > 0) st.goldT = +sv.gt;
        if (sv.fever > 0) { st.fever = +sv.fever; st.feverT = st.fever; feverG = true; }
        if (Array.isArray(sv.cb)) { st.combo = sv.cb[0] | 0; st.comboT = +sv.cb[1] || 0; st.comboSum = sv.cb[2] | 0; }
        if (Array.isArray(sv.ch)) { st.wh.chainI = sv.ch[0] | 0; st.wh.chainT = +sv.ch[1] || 0; st.wh.chainPaid = sv.ch[2] | 0; }
        if (sv.qk > 0) { st.quake = +sv.qk; st.blowC = sv.bc | 0; st.calm = Math.max(st.calm, st.quake + 2.5); }
        if (sv.wa) st.wh.wa = sv.wa;
        if (popL.length) popQueue(popL);   // 順に消える途中だった子は、続きから
        if (st.rush > 0 || st.fever > 0 || popL.length) st.calm = Math.max(st.calm, 2);   // 第10版までの6段目（スライム）は、そのまま6段目（白ねこ）として読む
      }
    }
    syncPets(false);   // つづきから：点数ぶんのねこ（出てくる演出はなし）
    if (opts.peek) window.__mg = { st, pets, applyBurst, fewBox, geo: () => ({ L, Rw, F, TOP, DANGER, RAD }), tick(n, dt = 1 / 60) { for (let i = 0; i < n; i++) { cur.update(dt, performance.now()); g.setTransform(Z, 0, 0, Z, 0, 0); cur.draw(performance.now()); } } };   // tick：早回し（確認用）   // 確認用（?peek）：中の状態を外から見る
    // 確認用（?merge=1&roul=1）：ルーレットをすぐ開く ／（?merge=1&gold=1）：金色の生きものを並べる
    if (opts.roul && dopa) st.spins = Math.max(st.spins, +opts.roul > 1 ? +opts.roul : 2);   // ?roul=5 なら5回続けて   // すぐに自動で回る
    if (opts.slot && dopa) st.slotQ = Math.max(st.slotQ, 1);   // 確認用（?merge=1&slot=1）：スロットをすぐ回す
    if (opts.revive) { for (let k = 0; k < 4; k++) st.balls.push(newBall(4 + (k % 2), L + 30 + k * 40, DANGER - 4, 0, 0)); startRevive(); if (opts.revive === 'win' || opts.revive === 'lose') { const w = opts.revive === 'win', c = st.rev.cells.map((k, i) => i).filter(i => (st.rev.cells[i] !== 'x') === w); if (c.length) { st.rev.win = w; st.rev.pick = c[c.length - 1]; spinTo(st.rev, REV_CELLS, st.rev.pick, 3); } } }   // 確認用（?merge=1&revive=win|lose）：すぐ復活ルーレット
    if (opts.gold) { const W2 = (L + Rw) / 2; [[2, W2 - 30], [3, W2 + 20], [1, L + 14]].forEach(([t, x]) => { const b = newBall(t, x, F - RAD[t] - 1); b.gold = true; st.balls.push(b); }); }

    const cur = {
      persist, mode: dopa ? 'dopa' : 'calm', layout: LK, grow: growOf(LK, aw, ah), helpKey: dopa ? 'mergeHelp' : 'mergeHelpCalm',
      playing: () => st.score > 0 && !st.over,
      BW, BH, get title() { return `🐾 ${u().mergeName}`; }, get help() { return u()[cur.helpKey]; }, best, get score() { return st.score; },
      onKey(k) { if (k === ' ' || k === 'enter') drop(); },
      onPtr(type) { if (type === 'up') drop(); },
      // 「새로 하기／最初から」：点数があって途中なら確かめてから、新しい判に（最高点・順位表はそのまま）
      fresh() {
        const go = () => { hideResult(); restart(); st.freeze = -1; };
        if (st.score > 0 && !st.over) ask('mergeNewAsk', 'mergeNewSub', go); else go();
      },
      update(dt) {
        st.t = (st.t || 0) + dt;
        if (st.pt > 0 && !st.over) { st.pt += dt; if (st.pt >= HARD_AT && !st.hw && !showing()) { st.hw = true; banner(u().hardNow, '#d9d2c6'); sfx('stone'); } }   // 石ころが降りはじめる知らせ（盤・スロットが閉じてから1回だけ）
        for (const p of pets) petStep(p, dt);
        petFxStep(dt);
        if (st.freeze > 0) { st.freeze -= dt; if (st.freeze <= 0) st.freeze = 0; }
        if (st.freeze === 0) return;                // 確認用に止めた
        if (!st.over && st.rev) reviveStep(dt);     // 復活ルーレットのあいだは、それだけ動かす
        else if (!st.over && showing()) wheelStep(dt);   // 見せ場のあいだは、盤（スロット）だけ動かす。物理・時間・ゲームオーバーの数えは止める
        else if (!st.over) {
          const mx = axis(['arrowleft', 'a'], ['arrowright', 'd']);
          st.x += mx * 165 * dt;
          if (ptr.on || ptr.hover) st.x = ptr.x;
          const r = RAD[st.curT]; st.x = clamp(st.x, L + r, Rw - r);
          st.cool = Math.max(0, st.cool - dt);
          if (demo === 3) { if ((st.dmx = (st.dmx || 0) - dt) <= 0) { st.dmx = rnd(0.5, 3); st.x = aimX(); } drop(); }   // demo=3：スペースの連打（毎フレーム押す。横はときどき動かす）
          else if (demo && st.cool <= 0) { st.x = demo === 2 ? aimX() + rnd(-3, 3) : rnd(L + 10, Rw - 10); drop(); st.cool = demo === 2 ? rnd(0.8, 1.2) : 0.75; }   // demo=1：でたらめ、demo=2：人のように同じ種類をねらう
          // 固定の刻みで物理を進める（フレームの長さに左右されず、なめらか）
          st.acc = Math.min(st.acc + dt, 0.05);
          while (st.acc >= H) { step(); st.acc -= H; }
          updateFx(dt);
          wheelStep(dt);
          if (st.absPend && !st.abs && !st.wh.cw && st.wh.phase === 'idle' && !qHold()) startAbsorb();   // 第52回：변신 ×4〜 の吸いこみは、盤・スロットがぜんぶ閉じてから（見えるように）
          if (st.abs) absorbStep(dt);
          if (st.jq > 0 && !qHold()) st.jq = Math.max(0, st.jq - dt);   // ×5 の画面ゆれ（盤・スロットが閉じてから）
          if (st.quake > 0) { if (qHold()) st.calm = Math.max(st.calm, st.quake + 2.5); else quakeStep(dt); }   // 盤・スロットが終わるまで待つ
          if (st.fly && st.fly.length) flyStep(dt);
          if (st.rush > 0) rushStep(dt);
          goldStep(dt);
          if (st.spq.length && !st.abs) spawnStep(dt);   // 변신 ×4〜 の吸いこみのあいだは、降ってくる子を待たせる
          if (st.pq) popStep(dt);
          comboStep(dt);
          syncPets(true);
          if (st.goldT > 0) { st.goldT = Math.max(0, st.goldT - dt); if (st.goldT > 0) st.curG = st.nextG = true; }   // 황금 타임
          if (st.fever > 0) { st.fever = Math.max(0, st.fever - dt); if (st.fever === 0) { feverG = false; sfx('feverOff'); } }
          for (const b of st.balls) { b.age += dt; if (b.sg > 0) b.sg -= dt; }
          if ((st.sanT = (st.sanT || 0) + dt) > 0.25) { st.sanT = 0; sanity(); }
          const high = st.balls.some(b => b.age > 1.2 && !(b.sg > 0) && b.y - b.r < DANGER && Math.abs(b.vy) < 60 * K);
          st.overT = high ? st.overT + dt : Math.max(0, st.overT - dt * 2);
          const spill = st.balls.some(b => b.age > 1.5 && !b.doom && !(b.sg > 0) && b.y - b.r < TOP - 4 && Math.abs(b.vy) < 60 * K);   // 箱の上の端からあふれている
          st.spillT = spill ? (st.spillT || 0) + dt : 0;
          if (st.calm > 0 && st.spillT < 2.5) { st.calm = Math.max(0, st.calm - dt); st.overT = 0; }   // ゆれ・スロットのすぐあとは数えない（箱からあふれたままなら数える）
          else if (st.calm > 0) { st.calm = 0; st.overT = Math.max(st.overT, 2.3); }
          if (st.overT > 2.2) { if (dopa && !st.revUsed) startRevive(); else gameOver(); }   // 1ゲームに1回だけ、まず復活ルーレット
          cur.maxScore = Math.max(cur.maxScore || 0, st.score);
        }
        for (const b of st.balls) { b.sqT += dt; b.sq = b.sq0 * Math.cos(b.sqT * SQ_W) * Math.exp(-b.sqT * SQ_D); }
        st.flash = Math.max(0, st.flash - dt); st.shake = Math.max(0, st.shake - dt); st.rflash = Math.max(0, (st.rflash || 0) - dt);
        for (const p of st.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 3 * dt; p.vy *= 1 - 3 * dt; p.vy -= 6 * dt; p.l -= dt; }
        if (st.fw > 0) fireworks(dt);
        st.parts = st.parts.filter(p => p.l > 0);
        for (const p of st.pops) { p.y -= 16 * dt; p.l -= dt; }
        st.pops = st.pops.filter(p => p.l > 0);
        if (Sfx.tempo && !ffing) Sfx.tempo(st.rush > 0 ? 1.15 + 0.35 * (1 - st.rush / RUSH_T) : st.fever > 0 ? 1.15 : 1);   // ラッシュのあいだ BGM がだんだん速く
        setScore(st.score, cur.best);   // 最高は、この判を始める前の記録のまま（ゲームオーバーで更新）
      },
      draw(now) {
        const hold = qHold(), oy = st.shake > 0 && !hold ? (Math.round(now / 40) % 2 ? 1 : 0) : 0;   // ごく小さな縦ゆれ（盤・スロットが出ているあいだは ゆらさない）
        const qk = (st.quake > 0 || st.jq > 0) && !hold ? Math.min(1, Math.max(st.quake, st.jq) / 0.3) : 0, ox = Math.round(Math.sin(now / 22) * 7 * qk), oq = Math.round(Math.cos(now / 17) * 3 * qk);   // 흔들림：画面ごと大きく（横7・縦3ドット）
        g.translate(ox, oy + oq);
        g.drawImage(background(), 0, 0);
        if (dopa) drawFieldTint(now);
        // ねこは箱・板・進化の順番より先に描く（上・下の帯では、箱のふちや進化の順番の丸のうしろを通る）
        drawPetTime(now);
        // 左の野原のねこ（原本の大きさ。歩くときは町のねこと同じ走りのコマ 0〜5 をくり返す）
        const TRN = pets.length > 30 ? 3 : pets.length > 16 ? 4 : 5;   // 残像の数（ねこが多いときは少なく。51匹 × 5枚だと大きい画面で重かった）
        for (const pet of pets.slice().sort((a, b) => a.y - b.y)) {   // 奥（上）のねこから描く
          const sp = pet.surp > 0 ? pet.surp : 0, jump = sp > 0.6 ? Math.round(Math.sin((1.1 - sp) / 0.5 * Math.PI) * 6) : 0;   // びっくり：ぴょんと跳ねて「！」／応援団：ぴょんぴょん
          const hy = hype(), img = pet.flying ? Cat.frame('rush', 15 + ((now / 80 | 0) + pets.indexOf(pet)) % 11, pet.left) : sp > 0 || pet.rest > 0 ? Cat.frame('idle', sp > 0 ? 0 : PET_IDLE[((now / 260 | 0) + pets.indexOf(pet)) % PET_IDLE.length], pet.left) : Cat.frame('run', now / (hy ? 70 : 130) | 0, pet.left);
          const fx = pet.left ? Cat.W - 1 - Cat.FOOT.x : Cat.FOOT.x, px = Math.round(pet.x), py = Math.round(pet.y) - jump;
          const k = PET_K * (pet.born > 0 ? easeBack(1 - pet.born / 0.5) : 1);   // 出てきたところ：ぽんとふくらむ
          g.imageSmoothingEnabled = false;
          if (hy) {   // 残像：피버は炎の色、러시は空色と金色（後ろに、だんだんうすく）
            const tr = pet.tr || (pet.tr = []), ru = st.rush > 0 && !(st.fever > 0);
            if (!tr.length || now - tr[0][4] > 45 * 5 / TRN) { tr.unshift([px, py, img, fx, now]); while (tr.length > TRN) tr.pop(); }
            tr.forEach(([tx, ty, ti, tfx], i) => { if (!i) return; g.globalAlpha = 0.42 * (1 - i / TRN); g.drawImage(tintSil(ti, ru ? (i % 2 ? '#9fe0ff' : '#ffe27a') : (i % 2 ? '#ff7ad9' : '#b07aff')), tx - tfx * k, ty - (Cat.FOOT.y + 1) * k, Cat.W * k, Cat.H * k); });
            g.globalAlpha = 1;
          } else if (pet.tr) pet.tr.length = 0;
          g.drawImage(img, px - fx * k, py - (Cat.FOOT.y + 1) * k, Cat.W * k, Cat.H * k);
          if (sp > 0) { const bx = px + (pet.left ? -6 : 6), by = py - 22; R(bx - 4, by - 6, 9, 11, '#754c60'); R(bx - 3, by - 5, 7, 9, '#fff8e6'); R(bx, by - 4, 1, 4, '#a3341a'); R(bx, by + 1, 1, 1, '#a3341a'); R(bx - 1, by + 5, 2, 1, '#754c60'); }
        }
        // 進化の順番：たどりついた段はくっきり、まだの段は少し薄く
        chainPos.forEach((p, i) => {
          const a = i <= Math.max(3, st.maxTier) ? 1 : 0.5;
          drawFood({ x: p.x, y: p.y, t: i, r: RAD[i], a: 0 }, now, a, p.s);
          if (i === st.maxTier && i > 3) { g.strokeStyle = '#f7ebaa'; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x, p.y, p.r + 1.5, 0, Math.PI * 2); g.stroke(); }
        });
        // 러시 타임：箱のふちがオレンジに光り、上に残り時間のバー
        if (st.rush > 0 && !(st.fever > 0)) {   // 피버 세트のときはフィーバーの見た目だけ
          const pl = 0.55 + 0.45 * Math.sin(now / 70), bw = Rw - L, fr = st.rush / RUSH_T;
          g.globalAlpha = 0.4 * pl; g.strokeStyle = '#ff9a5c'; g.lineWidth = 6; g.strokeRect(L - 3, TOP - 3, bw + 6, F - TOP + 6);
          g.globalAlpha = 0.9; g.lineWidth = 2; g.strokeStyle = pl > 0.6 ? '#ffd0a8' : '#f07a3a'; g.strokeRect(L - 1, TOP - 1, bw + 2, F - TOP + 2); g.globalAlpha = 1;
          R(L - 1, TOP - 8, bw + 2, 5, '#754c60'); R(L, TOP - 7, bw, 3, '#e8d6b0'); R(L, TOP - 7, Math.round(bw * fr), 3, '#ff9a5c');
          g.font = `900 8px ${FNT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 2.5; g.strokeStyle = '#754c60';
          const rt = `${u().rush} · ${Math.ceil(st.rush)}${lang === 'ja' ? '秒' : '초'}`;
          g.strokeText(rt, L + 4, TOP + 7); g.fillStyle = '#ffd0a8'; g.fillText(rt, L + 4, TOP + 7);
        }
        if (st.goldT > 0) { g.globalAlpha = 0.07 + 0.03 * Math.sin(now / 160); g.fillStyle = '#ffd84a'; g.fillRect(L, TOP, Rw - L, F - TOP); g.globalAlpha = 1; }   // 황금 타임：箱がうっすら金色
        // 피버 타임：箱のふちが金色に光り、上に残り時間のバー
        if (st.fever > 0) {
          const pl = 0.55 + 0.45 * Math.sin(now / 110), bw = Rw - L, fr = Math.min(1, st.fever / (st.feverT || FEVER_T));
          g.globalAlpha = 0.35 * pl; g.strokeStyle = (now / 400 | 0) % 2 ? '#ff7ad9' : '#b07aff'; g.lineWidth = 6; g.strokeRect(L - 3, TOP - 3, bw + 6, F - TOP + 6);   // 피버：ピンク・むらさきのネオンのふち
          g.globalAlpha = 0.9; g.lineWidth = 2; g.strokeStyle = pl > 0.6 ? '#ffd0f4' : '#ff4fb8'; g.strokeRect(L - 1, TOP - 1, bw + 2, F - TOP + 2); g.globalAlpha = 1;
          R(L - 1, TOP - 8, bw + 2, 5, '#754c60'); R(L, TOP - 7, bw, 3, '#e8d6b0'); R(L, TOP - 7, Math.round(bw * fr), 3, '#ff7ad9');
          g.font = `900 8px ${FNT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 2.5; g.strokeStyle = '#754c60';
          const ft = `${u().fever} ✨×${st.feverX || FEVER_X} · ${Math.ceil(st.fever)}${lang === 'ja' ? '秒' : '초'}`;
          const ftx = L + 4;
          g.strokeText(ft, ftx, TOP + 7); g.fillStyle = '#ffc2ee'; g.fillText(ft, ftx, TOP + 7);   // 箱の中の左上（上は画面の外にはみ出すことがある）
        }
        // 危険ライン
        const warn = st.overT > 0;
        for (let x = L; x < Rw; x += 6) R(x, DANGER, 3, 1, warn && (now / 150 | 0) % 2 ? '#a35b70' : '#d99a9a');
        // 落とす位置のガイドと、いま持っているもの（ねこの手）
        if (!st.over && st.rush > 0 && dopa) {   // ラッシュ中：落とすと一列（RUSH_ROW 匹）。手の中の1匹は出さず、一列の見本を薄く
          for (let i = 0; i < RUSH_ROW; i++) drawFood({ x: L + (Rw - L) * (i + 0.5) / RUSH_ROW, y: DROP_Y, t: 0, r: RAD[0], a: 0, id: 20 + i }, now, st.cool > 0 ? 0.25 : 0.55);
        } else if (!st.over) {
          const r = RAD[st.curT], x = Math.round(st.x);
          for (let y = DROP_Y + r + 2; y < F; y += 5) R(x, y, 1, 2, 'rgba(117,76,96,0.25)');
          drawFood({ x, y: DROP_Y, t: st.curT, r, a: 0, gold: st.curG, id: 7 }, now, st.cool > 0 ? 0.5 : 1);
          R(x - 4, DROP_Y - r - 9, 8, 7, '#5c4e92'); R(x - 3, DROP_Y - r - 9, 6, 6, '#f3f4e7'); R(x - 2, DROP_Y - r - 5, 1, 1, '#e8b5ac'); R(x + 1, DROP_Y - r - 5, 1, 1, '#e8b5ac');
        }
        g.save(); g.beginPath(); g.rect(L, TOP, Rw - L, F - TOP); g.clip();   // 第50回：箱の中だけに描く（ラッシュで押し上げられた子が箱の上へはみ出して見えていた）
        for (const b of st.balls) drawFood(b, now, 1, Math.min((0.6 + 0.4 * easeBack(b.grow)) / (0.6 + 0.4 * b.grow), Math.max(1, Math.min(b.x - L, Rw - b.x, F - b.y) / b.r)));   // 育つときのはずみは、壁・底までの長さまで
        if (st.fly) for (const f of st.fly) { g.save(); g.translate(f.x, f.y); g.rotate(f.rot); g.translate(-f.x, -f.y); drawFood(f, now, clamp(f.l * 1.5, 0, 1)); g.restore(); }   // ふっとんでいく生きもの   // b.r は育ち具合を含むので、ここでは弾む分だけ
        // 寄っていく2つ（向かい合う向きにのびながら、少し小さく）
        for (const f of st.fx) {
          const p = clamp(f.t / (f.dur || SUCK), 0, 1), e = p * p;
          for (const b of [f.a, f.b]) drawFood({ x: b.x + (f.x - b.x) * e, y: b.y + (f.y - b.y) * e, t: b.t, r: b.r, a: b.a, sq: -0.18 * Math.sin(p * Math.PI), sqA: f.ang }, now, 1, 1 - 0.25 * e);
        }
        drawAbsorb(now);
        g.restore();
        // ふわっとした粒
        for (const p of st.parts) { g.globalAlpha = Math.min(1, p.l / 0.25) * 0.9; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, 1.1, 0, Math.PI * 2); g.fill(); }
        g.globalAlpha = 1;
        // 피버 타임：箱そのものが光る（ななめの光の帯が箱の上を流れる）
        if (st.fever > 0) {
          g.save(); g.beginPath(); g.rect(L, TOP, Rw - L, F - TOP); g.clip();
          const bw = Rw - L, bh = F - TOP, p = (now / 1400) % 1, x = L - bh + (bw + bh * 2) * p;
          const gr = g.createLinearGradient(x - 24, 0, x + 24, 0); gr.addColorStop(0, 'rgba(255,215,245,0)'); gr.addColorStop(0.5, 'rgba(255,215,245,0.32)'); gr.addColorStop(1, 'rgba(255,215,245,0)');
          g.fillStyle = gr; g.beginPath(); g.moveTo(x - 24, F); g.lineTo(x + 24, F); g.lineTo(x + 24 + bh * 0.6, TOP); g.lineTo(x - 24 + bh * 0.6, TOP); g.closePath(); g.fill();
          g.globalAlpha = 0.06 + 0.04 * Math.sin(now / 200); R(L, TOP, bw, bh, '#ffd0f4'); g.globalAlpha = 1;
          g.restore();
        }
        // 点数のポップ（くっきりした文字）
        for (const p of st.pops) {
          if (p.bn && st.wh.rz > 0) continue;   // まん中のルーレット中の帯は、盤の下にかく（drawRoulBig）
          g.globalAlpha = Math.min(1, p.l / 0.3);
          g.font = `900 ${p.size}px "Segoe UI", "Yu Gothic UI", "Malgun Gothic", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 2.5; g.strokeStyle = '#754c60'; g.lineJoin = 'round'; g.strokeText(p.txt, p.x, p.y, BW - 8); g.fillStyle = p.col || (p.gold ? '#ffe066' : '#fff8e6'); g.fillText(p.txt, p.x, p.y, BW - 8);
        }
        g.globalAlpha = 1;
        // 콤보：箱の右上。数がふえるほど大きく・明るく（5から×1.5、10から×2、20から×3）
        if (dopa && st.combo >= 2 && st.comboT > 0 && st.wh.rz < 1) {   // まん中のルーレット中は消す（戻ると また出る）
          const n = st.combo, cxm = comboX(n), sz = Math.round(Math.min(22, 9 + n * 0.6) * (1 + 0.35 * st.comboK)), ct = `${n} ${u().combo}!${cxm > 1 ? ' ×' + cxm : ''}`;
          g.globalAlpha = Math.min(1, st.comboT / 0.3) * (1 - st.wh.rz); g.font = `900 ${sz}px ${FNT}`; g.textAlign = 'right'; g.textBaseline = 'top'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#754c60';
          g.strokeText(ct, Rw - 4, TOP + 3); g.fillStyle = n >= 20 ? '#ff8a5c' : n >= 10 ? '#ffb347' : n >= 5 ? '#ffe066' : '#fff8e6'; g.fillText(ct, Rw - 4, TOP + 3); g.globalAlpha = 1;
        }
        // つぎ
        const nx = LY.next.x, ny = LY.next.y, nw = 46;
        R(nx - 1, ny - 1, nw + 2, nw + 12, '#754c60'); R(nx, ny, nw, nw + 10, '#f3e5c2');
        g.font = `800 8px "Segoe UI", "Yu Gothic UI", "Malgun Gothic", sans-serif`; g.fillStyle = '#754c60'; g.textAlign = 'center'; g.textBaseline = 'top';
        g.fillText(lang === 'ja' ? 'つぎ' : '다음', nx + nw / 2, ny + 1);
        drawFood({ x: nx + nw / 2, y: ny + 10 + nw / 2, t: st.nextT, r: RAD[st.nextT], a: 0, gold: st.nextG, id: 9 }, now);
        if (dopa) {   // 箱のいちばん下：石ころが降りはじめるまでの時間 → 始まったら、つぎの石ころまで あと何回か
          const on = st.pt >= HARD_AT, left = Math.max(0, Math.ceil(HARD_AT - st.pt)), n = on ? hardLeft() : 0;
          const txt = on ? (lang === 'ja' ? `あと${n}回` : `${n}번 뒤`) : `${left / 60 | 0}:${String(left % 60).padStart(2, '0')}`;
          g.font = '800 7px "Segoe UI", "Yu Gothic UI", "Malgun Gothic", sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
          const w = 9 + g.measureText(txt).width, x0 = nx + nw / 2 - w / 2;
          R(nx, ny + nw + 1, nw, 9, on ? '#e0b8a8' : '#e6d6b0'); icon('rock', x0, ny + nw + 1.5, 8);
          g.fillStyle = on ? '#a3341a' : '#754c60'; g.fillText(txt, x0 + 9, ny + nw + 6);
        }
        // 効果の札（つぎの箱の下）：点数5倍の残り秒・おなじ子の残り
        const tags = [];
        if (st.rush > 0 && !(st.fever > 0)) tags.push([`${u().rushTag} ${Math.ceil(st.rush)}${lang === 'ja' ? '秒' : '초'}`, '#ffc8a0']);
        if (st.goldT > 0) tags.push([`🪙 ${Math.ceil(st.goldT)}${lang === 'ja' ? '秒' : '초'}`, '#ffe680']);
        if (st.fever > 0) tags.push([`✨×${st.feverX || FEVER_X} ${Math.ceil(st.fever)}${lang === 'ja' ? '秒' : '초'}`, '#ffc2ee']);
        if (st.dbl > 0) tags.push([`⭐×${st.dblX || DBL} ${lang === 'ja' ? 'のこり' : '남은 '}${st.dbl}${lang === 'ja' ? '回' : '회'}`, '#ffc58f', `⭐×${st.dblX || DBL} ${st.dbl}${lang === 'ja' ? '回' : '회'}`]);   // 3つ目：入らないときの短い文
        tags.forEach(([txt0, c, short], i) => {
          const ty = ny + nw + 16 + i * 14, fnt = z => `800 ${z}px "Segoe UI", "Yu Gothic UI", "Malgun Gothic", sans-serif`;
          // 札は「다음」の箱の幅に入れる：入らなければ短い文、それでも入らなければ字を小さく（6px まで）
          let txt = txt0, fz = 8; g.font = fnt(fz);
          if (short && g.measureText(txt).width + 8 > nw) txt = short;
          const w0 = g.measureText(txt).width + 8; if (w0 > nw) { fz = Math.max(6, Math.floor(8 * nw / w0 * 10) / 10); g.font = fnt(fz); }
          const tw = Math.min(nw, Math.ceil(g.measureText(txt).width) + 8), tx = Math.min(nx + nw / 2, BW - 3 - tw / 2);
          R(Math.round(tx - tw / 2) - 1, ty - 1, tw + 2, 13, '#754c60'); R(Math.round(tx - tw / 2), ty, tw, 11, c);
          g.fillStyle = '#4a2f3c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, tx, ty + 6, tw - 4);
        });
        if (dopa) { drawWheel(now); drawRoulBig(now); }
        drawShow(now);
        drawRevive(now);
        g.setTransform(Z, 0, 0, Z, 0, 0);
        if (st.flash) { g.globalAlpha = st.flash * (showing() ? 0.18 : 0.5); R(0, 0, BW, BH, '#ffffff'); g.globalAlpha = 1; }   // 盤・スロットが出ているあいだは うすく（読めるように）
      },
    };
    return cur;
  }

  // 順位表に入ったときのお祝い（rank は0から）：1位 → 金色の行・王冠・「🏆 1등!」・紙ふぶき・ファンファーレ／2〜3位 → 「🎉 n등!」・少しの紙ふぶき・和音／4〜10位 → 行が光って小さなチャイム
  function celebrate(box, rank) {
    if (!(rank >= 0 && rank <= 9)) return;
    const top1 = rank === 0, top3 = rank <= 2, li = box.querySelector('li.me');
    if (li) { li.classList.add(top1 ? 'r1' : top3 ? 'r3' : 'r10'); if (top1) li.querySelector('.nm').insertAdjacentHTML('afterbegin', `<span class="crown">${window.Icons.html('crown')}</span>`); }
    if (top3) { const h = document.createElement('b'); h.className = 'lbcele' + (top1 ? '' : ' s'); h.innerHTML = window.Icons.rich(top1 ? u().rank1 : u().rankTop3.replace('{n}', rank + 1)); box.prepend(h); }
    Sfx.play(top1 ? 'fanfare' : top3 ? 'rankUp' : 'rankIn');
    if (!top3) return;
    const cf = document.createElement('div'), cols = ['#ffd84a', '#ff8a8a', '#8ad8ff', '#b8f08a', '#d6a8ff', '#fff8e6'];
    cf.className = 'confetti';
    cf.innerHTML = Array.from({ length: top1 ? 90 : 36 }, (_, i) => `<i style="left:${(Math.random() * 100).toFixed(1)}%;background:${cols[i % cols.length]};--t:${(2 + Math.random() * 1.5).toFixed(2)}s;--d:${(Math.random() * 0.8).toFixed(2)}s;--dx:${Math.round(Math.random() * 120 - 60)}px;--r:${Math.round(Math.random() * 720 - 360)}deg"></i>`).join('');
    wrap.appendChild(cf); setTimeout(() => cf.remove(), 4500);
  }

  const MAKERS = { merge: makeMerge };
  window.Games = { open, close: () => close({ skipped: true }), isOpen: () => !!cur, setLang, itemImgs };
})();
