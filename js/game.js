// ゲーム本体：入力、ねこの移動と当たり判定、走る・ダッシュ、建物を調べる・ミニゲームを始める、ルート案内とエンディング、
// 空港から日本への飛行の演出、地図ワープ、ドット絵の描画、デバッグ用パラメータ。
(function () {
  const PF = window.PF, W = window.World, Cat = window.Cat, A = window.Art, UI = window.UI, G = window.Games, T = W.T;
  const $ = s => document.querySelector(s);
  const cv = $('#game'), ctx = cv.getContext('2d');
  const Q = new URLSearchParams(location.search);
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const FISH_TOTAL = PF.fish.length;
  const ROUTE = PF.locations.filter(l => l.n > 0).sort((a, b) => a.n - b.n);   // ①〜⑥（⑥は2つのサービスを1か所にまとめた）
  const STEPS = [...new Set(ROUTE.map(l => l.n))];
  const HOME = PF.locations.find(l => l.id === 'home');
  const NUM = '①②③④⑤⑥⑦⑧⑨';

  // ───── 保存データ ─────
  // 第5版で道順・場所が変わったので、進み具合は pf5- で新しく数える（ランキングの pf3-lb-merge と言語 pf-lang はそのまま）
  const KEYS = ['pf5-visited', 'pf5-fish', 'pf5-ended', 'pf5-merge-best', 'pf5-flown', 'pf5-merge-save', 'pf5-warp', 'pf5-merge-best-hard', 'pf5-merge-save-hard', 'pf5-merge-best-calm', 'pf5-merge-save-calm', 'pf5-magnet'];
  if (Q.has('reset')) KEYS.forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* 無視 */ } });
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 保存できない環境では無視 */ } };
  const loadArr = k => { const v = load(k, []); return Array.isArray(v) ? v : []; };   // 保存した値の形がこわれていても止まらないように
  let visited = new Set(loadArr('pf5-visited').filter(id => PF.locations.some(l => l.id === id)));   // 前の版の場所（kart など）は数えない
  let fishGot = new Set(loadArr('pf5-fish'));
  let ended = load('pf5-ended', false);
  let magnetUsed = load('pf5-magnet', false);   // まほうの釣りざお（一度使うとなくなる）
  const fishFly = [];                           // 釣りざおで、ねこへ飛んでくるさかな（{ f, t }）
  if (Q.get('allvisited') === '1' || Q.get('ending') === '1') visited = new Set(PF.locations.map(l => l.id));
  if (Q.get('fish') === 'all') fishGot = new Set([...Array(FISH_TOTAL).keys()]);
  // 橋：はじめて飛行機で日本へ渡ると下の大通りに、日本側の場所（④〜⑥）をすべて回ると上の大通りに橋がかかる
  // （言語は、上の「한/日」ボタンと E キーでいつでも切り替えられる）
  const JP_ROUTE = ROUTE.filter(l => l.x >= W.JP_X);
  const jpDone = () => JP_ROUTE.every(l => visited.has(l.id));
  let flown = load('pf5-flown', false) || JP_ROUTE.some(l => visited.has(l.id)) || Q.get('flown') === '1';
  if (flown || Q.get('bridge') === '1') W.openBridge('lower');
  if (jpDone() || Q.get('bridge') === '1') W.openBridge('upper');

  let lang = Q.get('lang') || load('pf-lang', null) || ((navigator.language || '').startsWith('ja') ? 'ja' : 'ko');
  if (lang !== 'ja') lang = 'ko';
  const u = () => PF.ui[lang];
  const routeDone = () => ROUTE.every(l => visited.has(l.id));

  // ───── ねこ ─────
  const cat = { x: W.start.x, y: W.start.y, dir: 'down', face: 'right', moving: false, phase: 0, idle: 0 };
  function place(tx, ty, dir = 'up') { cat.x = (tx + 0.5) * T; cat.y = (ty + 0.8) * T; cat.dir = dir; if (dir === 'left' || dir === 'right') cat.face = dir; }
  const ARRIVE = [26, 25];   // 日本の到着地点
  const atQ = Q.get('at');
  const atLoc = PF.locations.find(l => l.id === atQ);
  if (atLoc) place(atLoc.spot[0], atLoc.spot[1]);
  else if (atQ === 'signs') place(16, 17, 'up');
  else if (atQ === 'hole') place(1, 3, 'up');
  else if (atQ === 'holeb') place(27, 10, 'up');
  else if (atQ === 'magnet') place(W.magnet.tx, W.magnet.ty + 1, 'up');
  else if (atQ === 'japan') place(ARRIVE[0], ARRIVE[1], 'right');
  else if (atQ === 'set') place(41, 12, 'up');
  else if (atQ === 'corner') place(29, 8, 'up');
  else if (atQ === 'bridge') place(22, 12, 'left');
  const forceWalk = ['down', 'up', 'left', 'right'].includes(Q.get('walk')) ? Q.get('walk') : null;
  if (forceWalk) { cat.dir = forceWalk; if (forceWalk === 'left' || forceWalk === 'right') cat.face = forceWalk; }

  let started = ['autostart', 'panel', 'resume', 'at', 'map', 'fly', 'merge', 'ending', 'auto'].some(k => Q.has(k));
  let unlocked = routeDone();
  let panelId = null;
  const sparks = [];
  let hudDirty = true, hudT = 0, pendingProfile = false;
  const pendingBridges = [];   // かける順番を待っている橋（'lower' / 'upper'）

  // お知らせを順番に出す
  const notes = []; let noteUntil = 0;
  function notify(msg, ms = 2600) { notes.push([msg, ms]); }
  function pumpNotes(now) { if (notes.length && now > noteUntil && !G.isOpen()) { const [m, ms] = notes.shift(); UI.toast(m, ms); noteUntil = now + ms + 150; } }

  const Sfx = window.Sfx || { play() {}, bgm() {}, bindBtn() {} };   // 音（js/sound.js）
  function giveFish(id) {
    if (fishGot.has(id)) return false;
    fishGot.add(id); save('pf5-fish', [...fishGot]); hudDirty = true; Sfx.play('fish');
    if (fishGot.size === FISH_TOTAL) { notify(u().fishAll, 3200); pendingProfile = true; }
    return true;
  }
  function markVisited(id) {
    if (visited.has(id)) return;
    visited.add(id); save('pf5-visited', [...visited]); hudDirty = true;
    if (!unlocked && routeDone()) { unlocked = true; notify(u().allToast, 6000); }
    if (jpDone()) queueBridge('upper');   // 窓が閉じたら橋の演出
  }

  // ───── 入力 ─────
  const keys = new Set();
  const joy = { on: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0, mag: 0, moved: false, t0: 0 };
  const modal = () => !!fly || G.isOpen() || UI.isResumeOpen() || UI.isMapOpen() || UI.isPanelOpen() || UI.isEndOpen();

  addEventListener('keydown', e => {
    if (G.isOpen()) return;                                    // ミニゲーム中は games.js が受け取る
    const k = e.key.toLowerCase();
    const act = k === ' ' || k === 'enter';                   // 調べる・決めるは Space（と Enter）だけ。E は言語の切り替え
    if (fly) { if ((act || k === 'escape') && !e.repeat) { endFly(); e.preventDefault(); } return; }
    // ショートカット（マウスなしで）：E 言語・Q 自動で見てまわる・F プロフィール・R 履歴書をすぐ見る。文字を入力しているあいだは使わない
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && 'eqfr'.includes(k) && k.length === 1) {
      e.preventDefault(); if (!e.repeat) shortcut(k); return;
    }
    if (UI.isResumeOpen()) { if (k === 'escape') UI.closeResume(); return; }
    if (UI.isEndOpen()) { if (k === 'escape') UI.closeEnding(); return; }
    if (!started) {                                            // タイトル：1段目は ← → で言語、Space で決める。2段目は ← → で選び Space で実行、↑ / Esc で戻る
      if (act) { if (!e.repeat) (tstep === 1 ? confirmLang() : runOpt(tsel)); e.preventDefault(); }
      else if (tstep === 1 && (k === 'arrowdown' || k === 's')) { confirmLang(); e.preventDefault(); }
      else if (tstep === 2 && (k === 'arrowup' || k === 'w' || k === 'escape')) { backLang(); e.preventDefault(); }
      else if (['arrowleft', 'arrowright', 'a', 'd'].includes(k)) {
        keys.add(k); e.preventDefault();
        if (!e.repeat && tcat.ty == null && !tcat.wrap) {     // となりの看板を目標に
          const dir = k === 'arrowright' || k === 'd' ? 1 : -1, ps = Object.values(tstep === 1 ? TL.pads : optPos()).sort((p, q) => (p - q) * dir);
          const nx = ps.find(p => (p - tcat.x) * dir > 2);
          if (nx != null) { tcat.tx = nx; tcat.hold = 0; }
          else if (tstep === 2) { tcat.wrap = dir; tcat.wrapTo = ps[0]; tcat.tx = null; tcat.hold = 0; }   // 2段目のはしで押すと、画面の外へ出て反対側から入ってくる
        }
      }
      return;
    }
    if (UI.isMapOpen()) {
      if (k === 'escape' || (k === 'tab' && !e.repeat)) UI.closeMap();
      else if (k === 'arrowright' || k === 'arrowdown' || k === 'd' || k === 's') { if (mapShown) mapSel = (mapSel + 1) % PF.locations.length; mapShown = true; UI.setMapSel(mapSel); }
      else if (k === 'arrowleft' || k === 'arrowup' || k === 'a' || k === 'w') { if (mapShown) mapSel = (mapSel + PF.locations.length - 1) % PF.locations.length; mapShown = true; UI.setMapSel(mapSel); }
      else if (act) { if (mapShown) pickMap(mapSel); else { mapShown = true; UI.setMapSel(mapSel); } }
      e.preventDefault(); return;
    }
    if (UI.isPanelOpen() && act && !e.repeat && panelId === AP.id) { closePanel(); startFly(); e.preventDefault(); return; }   // 空港の窓では Space ですぐ搭乗
    if (UI.isPanelOpen()) { if ((k === 'escape' || (act && e.target === document.body)) && !e.repeat) { closePanel(); e.preventDefault(); } return; }
    if (auto && !e.repeat && k !== 'shift' && k !== 'm') stopAuto(true);   // 自動モード中にキー → 手動へ
    if (act) { if (!e.repeat) primary(); e.preventDefault(); return; }
    if (k === 'tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); if (!e.repeat) openMap(); return; }   // 地図は Tab（M は音だけ：sound.js）
    if (k.startsWith('arrow')) e.preventDefault();
    keys.add(k);
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  // ミニマップの位置（CSSピクセル）
  let mini = { x: 0, y: 0, w: 0, h: 0 };
  const inMini = (cx, cy) => { const r = cv.getBoundingClientRect(), x = cx - r.left, y = cy - r.top; return x >= mini.x - 4 && x <= mini.x + mini.w + 4 && y >= mini.y - 4 && y <= mini.y + mini.h + 4; };

  // フローティング・ジョイスティック：触れた場所が中心になる（強く倒すと走る）
  const stage = $('#stage'), ring = $('#joy'), knob = $('#joy .knob');
  const RJ = 46;
  cv.addEventListener('pointerdown', e => {
    if (!started) return;                                     // タイトルのあいだは、窓の「スタート」の札・ボタンだけで始める
    if (fly) { endFly(); return; }
    if (modal()) return;
    if (inMini(e.clientX, e.clientY)) { openMap(); return; }
    if (auto) stopAuto(true);
    if (e.pointerType === 'mouse') { if (e.button === 0) goTo(e.clientX, e.clientY); return; }
    if (joy.on) return;
    joy.on = true; joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.dx = joy.dy = joy.mag = 0;
    joy.moved = false; joy.t0 = performance.now();
    const r = stage.getBoundingClientRect();
    ring.style.left = (e.clientX - r.left) + 'px'; ring.style.top = (e.clientY - r.top) + 'px';
    knob.style.transform = 'translate(-50%,-50%)';
    ring.classList.add('on');
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    if (!joy.on || e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
    const d = Math.hypot(dx, dy);
    if (d > 8) joy.moved = true;
    if (d > RJ) { dx *= RJ / d; dy *= RJ / d; }
    joy.dx = dx / RJ; joy.dy = dy / RJ; joy.mag = Math.min(1, d / RJ);
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  });
  const joyEnd = e => {
    if (!joy.on || e.pointerId !== joy.id) return;
    if (!joy.moved && performance.now() - joy.t0 < 300) { const n = nearest(); if (n) interact(n); }   // 短いタップで調べる
    joy.on = false; joy.dx = joy.dy = joy.mag = 0; ring.classList.remove('on');
  };
  cv.addEventListener('pointerup', joyEnd);
  cv.addEventListener('pointercancel', joyEnd);
  // タイトルの「▶ Space …」の行：1段目では言語を決める、2段目では選んでいる看板を実行
  $('#title .start').addEventListener('click', () => (tstep === 1 ? confirmLang() : runOpt(tsel)));
  // 2段目の「にゃんの遊び場」：냥이의 놀이터をすぐ遊ぶ（言語はいま選んでいるまま）
  function playNow() {
    start();
    const arc = byGame('merge');
    place(arc.spot[0], arc.spot[1], 'up');   // 閉じたら、냥이의 놀이터の前にいる（Space でもう一度遊べる）
    launch(arc);
  }
  // 言語の切り替え（上のバーの「한/日」と L キー）。タイトルでは、ねこもその言語の看板の前へ歩く
  function toggleLang() { const l = lang === 'ko' ? 'ja' : 'ko'; if (!started && tstep === 1) tcat.tx = TL.pads[l]; setLang(l, started); }
  // ショートカットのキー（E・Q・F・R）。開いている窓は、先に閉じてから動く
  function closeAll() { if (UI.isPanelOpen()) closePanel(); if (UI.isResumeOpen()) UI.closeResume(); if (UI.isEndOpen()) UI.closeEnding(); if (UI.isMapOpen()) UI.closeMap(); }
  function shortcut(k) {
    if (k === 'e') return toggleLang();
    if (fly) return;
    if (k === 'q') {                                          // Q：自動で見てまわる（自動モード中なら、やめる）
      if (auto) return stopAuto(true);
      if (!started) return runOpt('auto');
      closeAll(); return startAuto();
    }
    if (k === 'r') {                                          // R：履歴書をすぐ見る（開いていれば閉じる）。タイトルのあいだも使える（上のバーに R と出ているので）
      if (UI.isResumeOpen()) return UI.closeResume();
      closeAll(); if (auto) stopAuto(true); return UI.openResume();
    }
    if (!started) return;
    if (k === 'f') {                                          // F：プロフィール（さかなを7匹集めてから）。開いていれば閉じる
      if (panelId === 'secret' && UI.isPanelOpen()) return closePanel();
      if (fishGot.size < FISH_TOTAL) return UI.toast(u().profLocked);
      closeAll(); return openPanel('secret');
    }
  }
  $('#langBtn').addEventListener('click', e => { e.currentTarget.blur(); toggleLang(); });
  Sfx.bindBtn($('#muteBtn'));                     // 音のオン・オフ（M キーでも）
  $('#autoBtn').addEventListener('click', () => stopAuto(true));
  // 左下の「自動で見てまわる」：押すと自動モード、自動モード中は「やめる」
  $('#autoFab').addEventListener('click', e => {
    e.currentTarget.blur();
    if (auto) return stopAuto(true);
    if (UI.isPanelOpen()) closePanel();
    if (!modal()) startAuto();
  });
  // スマホのボタン：指が触れた瞬間に動かす（click は、もう1本の指で動いているあいだ出ないことがあるので、pointerdown で）。キーボードの Enter などの click も受ける
  function touchBtn(el, fn) {
    let at = 0;
    el.addEventListener('touchstart', e => e.preventDefault(), { passive: false });   // 同じタップの click を出さない
    el.addEventListener('pointerdown', e => { e.preventDefault(); at = performance.now(); el.classList.add('on'); fn(); });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, () => el.classList.remove('on'));
    el.addEventListener('click', () => { if (performance.now() - at > 600) fn(); });
  }
  touchBtn($('#dashbtn'), () => { if (!modal()) dash(); });
  $('#panel .close').addEventListener('click', closePanel);
  $('#mapov .close').addEventListener('click', () => UI.closeMap());
  $('#resumeBtn').addEventListener('click', () => UI.openResume());
  $('#secretBtn').addEventListener('click', () => openPanel('secret'));
  UI.onResumeLang(l => setLang(l));
  if (isTouch) document.body.classList.add('touch');

  function start() {
    if (started) return;
    keys.clear();
    started = true; $('#title').classList.add('hide'); keys.clear(); hudDirty = true; Sfx.bgm('village');   // 町の BGM（音は最初の操作のあとで鳴り始める）
  }

  // ───── タイトル（2段） ─────
  // 1段目：韓国（한국어）と日本（日本語）の国旗の看板。← → でねこを動かし、看板の前で止まるとその言語に。Space で決める。
  // 2段目：決めると、ねこが下の道へ降りる。「はじめる・自動で見てまわる・にゃんの遊び場」の3つの看板から ← → で選び、Space で実行。↑（か Esc）で1段目へ戻る。
  // マウスでも押せる（1段目の看板 → その言語に決めて2段目へ、2段目の看板 → すぐ実行）。
  // 看板はまん中に寄せる。「にゃんの遊び場」は、エンディングを見たあとだけ（それまでは町のどこかの、ひみつの抜け道から）
  const TL = { W: 208, H: 128, FY: [61, 125], pads: { ko: 70, ja: 138 } };
  const optList = () => ended ? ['start', 'auto', 'play'] : ['start', 'auto'];
  const optPos = () => ended ? { start: 36, auto: 104, play: 172 } : { start: 70, auto: 138 };
  const tcat = { x: TL.pads[lang], fy: TL.FY[0], tx: null, ty: null, left: false, moving: false, phase: 0 };
  let tstep = 1, tsel = 'start';
  const tcv = $('#title .langstage canvas');
  let tbg = null;
  function titleBg() {
    if (tbg) return tbg;
    tbg = window.Pix.mk(TL.W, TL.H);
    const C = Math.ceil(TL.W / T), R = Math.ceil(TL.H / T), pr = TL.FY.map(y => Math.floor((y - 1) / T));
    const grid = Array.from({ length: R }, (_, y) => Array(C).fill(pr.includes(y) ? 'P' : 'G'));
    A.ground(tbg.getContext('2d'), grid, C, R);
    return tbg;
  }
  const near = (x, pads) => Object.keys(pads).reduce((a, b) => Math.abs(x - pads[a]) <= Math.abs(x - pads[b]) ? a : b);
  // 1段目 → 2段目（いま立っている看板の言語に決める）
  function confirmLang() {
    if (tstep !== 1 || tcat.ty != null) return;
    const l = near(tcat.x, TL.pads); if (l !== lang) setLang(l);
    tcat.x = TL.pads[l]; tstep = 2; tsel = 'start'; tcat.tx = optPos().start; tcat.ty = TL.FY[1]; titleLine();   // 下の段に降りたら「시작하기」の前へ
  }
  function backLang() { if (tstep !== 2 || tcat.ty != null || tcat.wrap) return; tstep = 1; tcat.tx = TL.pads[lang]; tcat.ty = TL.FY[0]; titleLine(); }   // 上の段に戻ったら、いまの言語の看板の前へ
  function runOpt(o) {
    if (tcat.ty != null || tcat.wrap) return;
    if (o === 'play') return playNow();
    start();
    if (o === 'auto') startAuto();
  }
  tcv.addEventListener('pointerdown', e => {
    e.stopPropagation();
    const r = tcv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * TL.W, y = (e.clientY - r.top) / r.height * TL.H;
    if (y < TL.H / 2) {                                     // 1段目の看板：その言語に決めて2段目へ
      const l = near(x, TL.pads); if (l !== lang) setLang(l);
      tcat.ty = null; tcat.fy = TL.FY[0]; tstep = 1; tcat.x = TL.pads[l]; confirmLang();
    } else { tcat.ty = null; tcat.wrap = 0; runOpt(near(x, optPos())); }   // 2段目の看板：すぐ実行
  });
  tcv.addEventListener('click', e => e.stopPropagation());
  function titleStep(dt) {
    if (tcat.ty != null) {                                  // 段のあいだを上り下り
      const d = tcat.ty - tcat.fy;
      tcat.moving = true; tcat.phase += 80 * dt / 4;
      if (Math.abs(d) <= 140 * dt) { tcat.fy = tcat.ty; tcat.ty = null; tcat.moving = false; }
      else tcat.fy += Math.sign(d) * 140 * dt;
      return;
    }
    if (tcat.wrap) {                                        // はしから外へ歩いて出て、反対側から入ってくる
      tcat.moving = true; tcat.left = tcat.wrap < 0; tcat.phase += 110 * dt / 4; tcat.x += tcat.wrap * 110 * dt;
      if (tcat.x > TL.W + 14 || tcat.x < -14) { tcat.x = tcat.wrap > 0 ? -14 : TL.W + 14; tcat.tx = tcat.wrapTo; tcat.wrap = 0; tcat.hold = 0; }
      return;
    }
    const pads = tstep === 1 ? TL.pads : optPos();
    let mx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    if (mx) { tcat.hold = (tcat.hold || 0) + dt; if (tcat.hold < 0.3 && tcat.tx != null) mx = 0; else tcat.tx = null; }   // 1回押すと となりの看板へ。長く押すと そのまま歩く
    else { tcat.hold = 0; if (tcat.tx == null) { const p = pads[near(tcat.x, pads)]; if (Math.abs(p - tcat.x) > 0.5) tcat.tx = p; } }   // キーをはなしたら、いちばん近い看板の前まで歩く
    if (!mx && tcat.tx != null) { const d = tcat.tx - tcat.x; if (Math.abs(d) < 1.5) { tcat.x = tcat.tx; tcat.tx = null; } else mx = Math.sign(d); }
    tcat.moving = !!mx;
    if (mx) { tcat.x += mx * 80 * dt; if (tcat.tx == null) tcat.x = Math.max(12, Math.min(TL.W - 12, tcat.x)); tcat.left = mx < 0; tcat.phase += 80 * dt / 4; }   // 看板へ向かうときは、画面の外からでも歩いて入る
    if (tstep === 1) { if (!mx) for (const l of ['ko', 'ja']) if (l !== lang && Math.abs(tcat.x - TL.pads[l]) < 22) setLang(l); }   // 看板の前で止まったときだけ（通りすぎても変わらない）
    else { const s = near(tcat.x, optPos()); if (s !== tsel) { tsel = s; titleLine(); } }
  }
  // 看板の下の一行：1段目は言語えらびの説明、2段目は選んでいる看板の説明。「▶ Space …」の行も段に合わせる
  // タイトルの文：もう一方の言語の文を見えないまま重ねて、広い・高いほうの大きさにしておく（言語を変えても、まわりが動かない）
  const other = () => PF.ui[lang === 'ko' ? 'ja' : 'ko'];
  const dualB = (a, b) => `<span class="dual dualb"><span lang="${lang}">${a}</span><span lang="${lang === 'ko' ? 'ja' : 'ko'}" aria-hidden="true">${b}</span></span>`;   // lang：それぞれの言語の折り返し方で高さを出す
  function titleLine() {
    const q = $('#title .lq'), o = other();
    const TS = isTouch ? 'T' : '';   // スマホ：キーがないので「押す」言い方
    q.innerHTML = tstep === 1 ? dualB(u()['langPick' + TS], o['langPick' + TS]) : dualB(u().optDesc[tsel], o.optDesc[tsel]);
    q.classList.toggle('play', tstep === 2);
    $('#title .start').innerHTML = tstep === 1 ? dualB(u()['start' + TS], o['start' + TS]) : dualB(u()['start2' + TS], o['start2' + TS]);
    const D = '<b class="tsd">✦</b> ', ts = $('#title .tsecret'); ts.innerHTML = dualB(D + u().titleSecret, D + o.titleSecret); ts.hidden = ended;   // 遊び場への近道があることだけを知らせる（場所はひみつ）
  }
  function drawTitle(t) {
    const dpr = window.devicePixelRatio || 1, aw = Math.min(300, tcv.parentElement.clientWidth || 300);
    const s = Math.max(1, Math.ceil(aw * dpr / TL.W));
    if (tcv.width !== TL.W * s) { tcv.width = TL.W * s; tcv.height = TL.H * s; }
    const cssW = aw + 'px'; if (tcv.style.width !== cssW) { tcv.style.width = cssW; tcv.style.height = Math.round(aw * TL.H / TL.W) + 'px'; }
    const g = tcv.getContext('2d');
    g.setTransform(s, 0, 0, s, 0, 0); g.imageSmoothingEnabled = false;
    g.drawImage(titleBg(), 0, 0);
    const sb = A.signBoard();
    const signs = [['ko', TL.pads.ko, 0], ['ja', TL.pads.ja, 0], ...optList().map(o => [o, optPos()[o], 1])];
    for (const [id, px, row] of signs) {
      const FY = TL.FY[row], active = (row === 0) === (tstep === 1);
      const on = row === 0 ? id === lang : tstep === 2 && id === tsel;
      const ix = Math.round(px - sb.w / 2), iy = FY - 10 - sb.h;
      if (on && active) {                                         // 選んでいる看板：足もとの光と、まわりの黄色い縁
        g.fillStyle = 'rgba(255,216,74,0.55)'; g.beginPath(); g.ellipse(px, FY - 1, 20, 4, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffd84a'; g.fillRect(ix - 2, iy - 2, sb.w + 4, 23);
      }
      g.globalAlpha = active ? (on ? 1 : 0.85) : (on ? 0.7 : 0.45);   // いま選ばない段は薄く（決めた言語は少し濃く）
      g.drawImage(sb.img, ix, iy);
      if (row === 0) (id === 'ko' ? A.flagKR : A.flagJP)(g, ix + 3, iy + 3, 20);
      else g.drawImage(window.Icons.canvas({ start: 'home', auto: 'ai', play: 'game' }[id]), Math.round(px - 8), iy + 2, 16, 16);
      // 看板の上の名札（長い名前は字を小さくして、となりの名札と重ならないように）
      const txt = id === 'ko' ? '한국어' : id === 'ja' ? '日本語' : u().opt[id];
      const font = fs => `bold ${fs}px "Segoe UI", "Yu Gothic UI", "Malgun Gothic", "Meiryo", sans-serif`;
      let fs = 8; g.font = font(fs);
      while (g.measureText(txt).width > 58 && fs > 6) { fs -= 0.5; g.font = font(fs); }
      const tw = Math.ceil(g.measureText(txt).width) + 8, ly = FY - 59;
      g.fillStyle = on ? (id === 'ko' ? '#3d6fd1' : id === 'ja' ? '#d94b4b' : '#3f9a5a') : 'rgba(42,34,64,0.75)';
      g.beginPath(); if (g.roundRect) g.roundRect(px - tw / 2, ly, tw, 12, 3); else g.rect(px - tw / 2, ly, tw, 12); g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, px, ly + 6.5);
      g.globalAlpha = 1;
    }
    const img = tcat.moving ? Cat.frame('run', Math.floor(tcat.phase), tcat.left) : Cat.frame('idle', Math.floor(t / 160), tcat.left);
    const fx = tcat.left ? Cat.W - 1 - Cat.FOOT.x : Cat.FOOT.x, fy = Math.round(tcat.fy);
    g.fillStyle = 'rgba(40,30,70,0.2)'; g.fillRect(Math.round(tcat.x) - 6, fy, 12, 1);
    g.drawImage(img, Math.round(tcat.x) - fx, fy - Cat.FOOT.y);
  }

  // ───── 言語 ─────
  // 言語を切り替えると、開いている画面（説明の窓・ミニゲーム・大きい地図・エンディング・履歴書）もその言語で作り直す
  function setLang(l, fromSign) {
    lang = l; save('pf-lang', l);
    UI.setLang(l); applyStatic();
    if (panelId) openPanel(panelId);
    if (G.isOpen()) G.setLang(l);
    if (UI.isMapOpen()) { UI.closeMap(); openMap(); }
    if (fromSign) UI.toast(u().langToast);
  }
  function applyStatic() {
    document.documentElement.lang = u().htmlLang;
    $('#title h1').textContent = u().title;
    const o = other();
    $('#title .sub').innerHTML = dualB(u().subtitle, o.subtitle);
    $('#title .keys').innerHTML = u().keys.map(([ic, t], i) => `<li>${window.Icons.html(ic)}<span>${dualB(t, o.keys[i][1])}</span></li>`).join('');
    { const sp = t => t.replace(/^\S+\s+/, ''); $('#title .tagline').innerHTML = window.Icons.rich(u().tagline.split(' ')[0]) + '<span>' + dualB(window.Icons.rich(sp(u().tagline)), window.Icons.rich(sp(o.tagline))) + '</span>'; }   // 文だけを span に（ことばの切れ目でそろえて折り返す）
    titleLine();
    $('#title .hint').innerHTML = PF.controls(lang, true) + `<span class="follow">${dualB(u().hint, o.hint)}</span>`;
    const lb = $('#langBtn'); lb.innerHTML = `<span class="${lang === 'ko' ? 'on' : ''}">한</span><i>/</i><span class="${lang === 'ja' ? 'on' : ''}">日</span><kbd>E</kbd>`; lb.setAttribute('aria-label', u().langBtn + ' (E)');
    hudDirty = true;
  }

  // ───── パネル ─────
  const GAME_LABEL = { merge: 'play' };
  const byGame = g => PF.locations.find(l => l.game === g);
  function openPanel(id) {
    if (id === 'secret') { if (fishGot.size < FISH_TOTAL && !Q.has('panel')) return; panelId = id; UI.openPanel(u().secretTitle, PF.secret[lang], 'secret'); return; }
    const l = PF.locations.find(x => x.id === id);
    if (!l) return;
    panelId = id;
    const extra = l.game ? { label: u()[GAME_LABEL[l.game]], fn: () => { closePanel(); launch(l); } }
      : l.link ? { label: l.linkLabel[lang], fn: () => window.open(l.link, '_blank', 'noopener') }
      : l.fly ? { label: u().board + ' · Space', fn: () => { closePanel(); startFly(); } }
      : l === HOME && ended ? { label: u().endAgain, left: true, fn: () => { closePanel(); showEnding(); } } : null;
    UI.openPanel(l.name[lang], (l.game === 'merge' ? '<div class="lbx"></div>' : '') + l.body[lang], l.scene, extra);
    if (l.game === 'merge') UI.renderBoard(document.querySelector('#panel .lbx'), load('pf5-merge-mode', 'dopa') === 'calm' ? 'merge_normal' : 'merge');   // いまのモードの順位表（札で切り替えられる）
    markVisited(id);
  }
  function closePanel() {
    const was = PF.locations.find(l => l.id === panelId);
    panelId = null; UI.closePanel();
  }

  // ───── ミニゲーム ─────
  function launch(l, extra = {}) {
    keys.clear();
    G.open(l.game, {
      lang, onLang: toggleLang, mode: Q.get('mode'), layout: Q.get('mlayout'), demo: +Q.get('demo') || 0, ff: +Q.get('ff') || 0, mfx: Q.has('mfx'), near: Q.has('mnear'), overSoon: Q.has('mover'), roul: Q.has('roul') ? +Q.get('roul') || 1 : 0, slot: Q.has('slot'), revive: Q.has('revive') ? Q.get('revive') || 'rnd' : null, gold: Q.has('gold'), rpick: Q.get('rpick'), peek: Q.has('peek'), reels: Q.has('reels') ? Q.get('reels').split(',').map(v => Math.max(0, Math.min(7, v | 0))) : null, ...extra,
      onClose(r) {
        markVisited(l.id);
        if (r.details) openPanel(l.id);
      },
    });
  }

  // ───── 空港 → 日本：飛行機の短い演出（数秒。Space / Esc / クリックで飛ばせる） ─────
  // 空港の前の滑走 → 離陸して海の上へ → 日本の到着地点に着陸。カメラは飛行機を追う
  let fly = null;
  const AP = PF.locations.find(l => l.fly);
  const FLY_PATH = { x0: (AP.spot[0] + 0.5) * T, y0: (AP.spot[1] + 1.4) * T, x1: (ARRIVE[0] + 0.5) * T, y1: (ARRIVE[1] + 0.8) * T, dur: 5 };
  function startFly() {
    keys.clear(); markVisited(AP.id);
    fly = { t: +Q.get('flyt') || 0, clouds: Array.from({ length: 9 }, (_, i) => ({ x: FLY_PATH.x0 - 60 + i * 34 + Math.random() * 20, y: FLY_PATH.y0 - 70 - Math.random() * 60, s: 0.6 + Math.random() * 0.6 })) };
  }
  function flyPos(t) {
    const P = FLY_PATH, p = Math.min(1, t / P.dur);
    // 0〜0.2 滑走（ゆっくり加速）、0.2〜0.8 上昇して海を渡る、0.8〜1 降下して着陸
    const e = p < 0.2 ? (p / 0.2) * (p / 0.2) * 0.08 : 0.08 + (p - 0.2) / 0.8 * 0.92;
    const x = P.x0 + (P.x1 + 30 - P.x0) * e;
    const alt = p < 0.2 ? 0 : p < 0.8 ? Math.sin(Math.min(1, (p - 0.2) / 0.25) * Math.PI / 2) * 64 : 64 * (1 - (p - 0.8) / 0.2) ** 0.8;
    const y = P.y0 + (P.y1 - P.y0) * Math.min(1, e);
    return { x, y, alt, p, tilt: p < 0.2 ? 0 : p < 0.35 ? -0.18 : p > 0.8 ? 0.1 : 0 };
  }
  function endFly() {
    if (!fly) return;
    fly = null;
    place(ARRIVE[0], ARRIVE[1], 'right');
    for (let i = 0; i < 18; i++) spark(cat.x, cat.y - 10);
    notify(u().flyEnd, 3200);
    if (!flown) { flown = true; save('pf5-flown', true); }
    queueBridge('lower');   // はじめて飛んだら、下の大通りに橋がかかる
  }
  // 橋がかかる短い演出：カメラが橋へ移ってから、板が左から順に、ぽんぽんと置かれていく（t が負のあいだは待ち）
  let bridgeAnim = null, camB = 0, camBr = W.bridges.lower;   // camB：カメラが橋を向いている度合い（0〜1）、camBr：映している橋
  const BR_STEP = 0.12;
  let BR_TILES = [];
  function queueBridge(key) { if (!W.bridges[key].open && !pendingBridges.includes(key) && !(bridgeAnim && bridgeAnim.key === key)) pendingBridges.push(key); }
  function startBridge(key, t = -0.8) {
    camBr = W.bridges[key];
    BR_TILES = camBr.tiles.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    bridgeAnim = { t, key };
  }
  function updateBridge(dt) {
    if (!bridgeAnim) return;
    const before = Math.floor(bridgeAnim.t / BR_STEP);
    bridgeAnim.t += dt;
    const now = Math.floor(bridgeAnim.t / BR_STEP);
    for (let k = Math.max(0, before); k < now && k < BR_TILES.length; k++) { const [x, y] = BR_TILES[k]; for (let i = 0; i < 6; i++) spark((x + 0.5) * T, (y + 0.5) * T, ['#fff6a8', '#ffffff', '#e8cfa6']); }
    if (bridgeAnim.t > BR_TILES.length * BR_STEP + 0.6) {
      const key = bridgeAnim.key; bridgeAnim = null; W.openBridge(key);
      notify(key === 'lower' ? u().bridgeLowerToast : u().bridgeToast, 5200);
    }
  }
  function drawBridgeAnim() {
    if (!bridgeAnim) return;
    BR_TILES.forEach(([x, y], k) => {
      const p = Math.max(0, Math.min(1, (bridgeAnim.t - k * BR_STEP) / 0.2));
      if (!p) return;
      const col = x === BR_TILES[0][0] ? 2 : x === BR_TILES[BR_TILES.length - 1][0] ? 4 : 3, row = y === BR_TILES[0][1] ? 0 : 1;
      ctx.globalAlpha = p;
      ctx.drawImage(window.Sprout.bridge, col * T, row * T, T, T, x * T, y * T - Math.round((1 - p) * 6), T, T);
    });
    ctx.globalAlpha = 1;
  }

  // ───── エンディング ─────
  function showEnding() {
    ended = true; save('pf5-ended', true); hudDirty = true;
    UI.openEnding(() => { UI.closeEnding(); UI.openResume(); }, () => UI.closeEnding(), () => { UI.closeEnding(); openPanel(HOME.id); });
  }

  // ───── 近くのもの ─────
  function nearest() {
    let best = null, bd = Infinity;
    const consider = (d, r, item) => { if (d < r && d < bd) { bd = d; best = item; } };
    for (const l of PF.locations) {
      let label = l.game ? u()[GAME_LABEL[l.game]] : l.name[lang];
      if (l === HOME && (routeDone() || ended)) label = ended ? u().endAgain : u().homeAgain;
      consider(Math.hypot(cat.x - (l.spot[0] + 0.5) * T, cat.y - (l.spot[1] + 0.6) * T), 15, { type: 'loc', loc: l, label });
    }
    if (magnetOn()) consider(Math.hypot(cat.x - W.magnet.x, cat.y - W.magnet.y), 20, { type: 'magnet', label: u().magnet });
    return best;
  }
  // Space：近くに何かあれば調べる。なければダッシュ
  function primary() {
    const n = nearest();
    if (n) interact(n); else dash();
  }
  function interact(n) {
    if (!started || modal()) return;
    if (n.type === 'magnet') return useMagnet();
    const l = n.loc;
    if (l === HOME && (routeDone() || ended)) return showEnding();   // 全部回ったあと（エンディングを見たあとも）はエンディングが先。家の説明はエンディング左下のボタンから
    if (l.game) return launch(l);
    openPanel(l.id);
  }

  // ───── まほうの釣りざお：町のどこかにかくれている。Space で、まだ見つけていないさかなが全部ねこへ飛んでくる ─────
  const magnetOn = () => !magnetUsed && fishGot.size < FISH_TOTAL;
  function useMagnet() {
    magnetUsed = true; save('pf5-magnet', true); Sfx.play('whoosh');
    for (let i = 0; i < 16; i++) spark(W.magnet.x, W.magnet.y - 6, ['#ff7a59', '#ffffff', '#c9c3b8']);
    W.fish.filter(f => !fishGot.has(f.id)).forEach((f, i) => fishFly.push({ f, t: -i * 0.15 }));
    notify(u().magnetToast, 2600);
  }
  const FLY_FISH_T = 0.8;
  function fishFlyStep(dt) {
    for (const q of fishFly) {
      q.t += dt;
      if (q.t >= FLY_FISH_T && !q.done) { q.done = true; for (let i = 0; i < 10; i++) spark(cat.x, cat.y - 8, ['#7fd4ff', '#ffffff', '#fff6a8']); giveFish(q.f.id); }
    }
    for (let i = fishFly.length - 1; i >= 0; i--) if (fishFly[i].done) fishFly.splice(i, 1);
  }
  const flyingFish = id => fishFly.some(q => q.f.id === id);

  // ───── 地図ワープ ─────
  let mapSel = 0, mapShown = false;   // mapShown：キーで選びはじめるまでは、どの建物も選んだ色にしない
  function openMap() {
    if (modal()) return;
    // 選んでいる場所は、開くたびに「いまいる場所にいちばん近い建物」から
    let bd = Infinity; PF.locations.forEach((l, i) => { const d = Math.hypot(cat.x - (l.spot[0] + 0.5) * T, cat.y - (l.spot[1] + 0.6) * T); if (d < bd) { bd = d; mapSel = i; } });
    const items = PF.locations.map(l => ({ label: (l.n ? NUM[l.n - 1] + ' ' : '') + l.name[lang], fx: (l.spot[0] + 0.5) / W.COLS, fy: (l.y + l.h / 2) / W.ROWS }));
    mapShown = false;
    UI.openMap(W.full, items, -1, pickMap, !unlocked);
  }
  // 地図はいつでも開ける。①〜⑥を全部回る前は歩いて行き、回ったあとはワープ
  function pickMap(i) {
    if (unlocked) return warpTo(i);
    mapSel = i; UI.closeMap();
    if (!goLoc(PF.locations[i])) UI.toast(u().mapNoWay, 2600);
  }
  function warpTo(i) {
    const l = PF.locations[i]; mapSel = i;
    for (let k = 0; k < 12; k++) spark(cat.x, cat.y - 8);
    place(l.spot[0], l.spot[1]);
    for (let k = 0; k < 18; k++) spark(cat.x, cat.y - 8);
    UI.closeMap();
  }

  // ───── 移動 ─────
  // 足もとの当たり（横 ±5、奥 4）
  const blocked = (x, y) => W.solidAt(x - 5, y - 4) || W.solidAt(x + 5, y - 4) || W.solidAt(x - 5, y) || W.solidAt(x + 5, y);
  function tryMove(dx, dy) {
    let moved = false;
    if (dx && !blocked(cat.x + dx, cat.y)) { cat.x += dx; moved = true; }
    if (dy && !blocked(cat.x, cat.y + dy)) { cat.y += dy; moved = true; }
    return moved;
  }
  const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  let dashCool = 0, dashT = 0;
  const DASH_T = 0.4;   // 大ダッシュの間は「突進」のコマ（伸びて飛び出すところ）を流す
  // ダッシュ：前方へ瞬間移動。障害物は飛びこえる。着地点がふさがっていれば、手前の空いている所まで縮める
  function dash() {
    if (!started || modal() || dashCool > 0) return;
    const [vx, vy] = DIRV[cat.dir];
    const sx0 = cat.x, sy0 = cat.y;
    let d = 52;
    while (d > 0 && blocked(sx0 + vx * d, sy0 + vy * d)) d -= 2;
    if (d <= 0) return;
    cat.x = sx0 + vx * d; cat.y = sy0 + vy * d;
    const n = Math.max(6, d / 3);
    for (let i = 0; i < n; i++) { const k = i / n; spark(sx0 + (cat.x - sx0) * k, sy0 + (cat.y - sy0) * k - 8); }
    for (let i = 0; i < 10; i++) spark(cat.x, cat.y - 14);
    dashCool = 0.4; dashT = DASH_T;
  }
  function spark(x, y, colors = ['#fff6a8', '#ffffff', '#9fe8ff', '#ffc8d6']) {
    sparks.push({ x, y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.8) * 40, life: 0.5 + Math.random() * 0.4, c: colors[(Math.random() * colors.length) | 0] });
  }

  // ───── マウス：建物を押すと、歩いて行って調べる。地面を押すと、そこへ歩く（キー・ジョイスティックで動かすと取り消し） ─────
  let go = null;   // { path, i, gx, gy, act, stuck, lastX, lastY, fails }
  function goTo(cx, cy) {
    if (bridgeAnim || warp) return;
    const r = cv.getBoundingClientRect(), wx = (cx - r.left) / k + camX, wy = (cy - r.top) / k + camY;
    let tx, ty, act = false;
    const l = PF.locations.find(l => (wx >= l.x * T && wx < (l.x + l.w) * T && wy >= l.y * T && wy < (l.y + l.h + 1) * T) || Math.hypot(wx - (l.spot[0] + 0.5) * T, wy - (l.spot[1] + 0.5) * T) < 12);
    if (l) return void goLoc(l);
    if (magnetOn() && Math.hypot(wx - W.magnet.x, wy - W.magnet.y) < 14) { tx = Math.floor(W.magnet.x / T); ty = Math.floor(W.magnet.y / T); act = true; }
    else { tx = Math.floor(wx / T); ty = Math.floor(wy / T); }
    if (!passable(tx, ty)) {   // 通れない所 → いちばん近い通れるタイル（3タイル以内）
      let best = null, bd = Infinity;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const d = Math.hypot(dx, dy); if (d < bd && passable(tx + dx, ty + dy)) { bd = d; best = [tx + dx, ty + dy]; } }
      if (!best) return;
      [tx, ty] = best;
    }
    const path = findPath(Math.floor(cat.x / T), Math.floor((cat.y - 2) / T), tx, ty);
    if (!path) return;
    go = { path, i: 0, gx: (tx + 0.5) * T, gy: (ty + 0.8) * T, act, stuck: 0, lastX: cat.x, lastY: cat.y, fails: 0 };
    for (let i = 0; i < 6; i++) spark(go.gx, go.gy - 2);
  }
  // 建物の前まで歩いて、着いたら調べる。道がなければ false
  function goLoc(l) {
    const path = findPath(Math.floor(cat.x / T), Math.floor((cat.y - 2) / T), l.spot[0], l.spot[1]);
    if (!path) return false;
    go = { path, i: 0, gx: (l.spot[0] + 0.5) * T, gy: (l.spot[1] + 0.8) * T, act: true, stuck: 0, lastX: cat.x, lastY: cat.y, fails: 0 };
    return true;
  }
  function goStep(dt) {
    const [tx, ty] = go.i < go.path.length ? go.path[go.i] : [null, null];
    const wx = tx == null ? go.gx : (tx + 0.5) * T, wy = tx == null ? go.gy : (ty + 0.8) * T, dx = wx - cat.x, dy = wy - cat.y, d = Math.hypot(dx, dy);
    if (d < 2.5) {
      if (tx != null) { go.i++; return; }
      const act = go.act; go = null; cat.moving = false;   // 着いた
      if (act) { const n = nearest(); if (n) interact(n); }
      return;
    }
    const sp = 110 * dt, mx = dx / d, my = dy / d;
    if (Math.abs(mx) > Math.abs(my)) cat.dir = mx > 0 ? 'right' : 'left'; else cat.dir = my > 0 ? 'down' : 'up';
    if (Math.abs(mx) > 0.2) cat.face = mx > 0 ? 'right' : 'left';
    tryMove(mx * Math.min(sp, d), my * Math.min(sp, d));
    cat.moving = true; cat.phase += sp / 4; cat.idle = 0; hudDirty = true;
    go.stuck += dt;
    if (go.stuck > 0.5) {   // 引っかかったら次の点へ。それでもだめならやめる
      if (Math.hypot(cat.x - go.lastX, cat.y - go.lastY) < 2) { if (++go.fails > 2) { go = null; cat.moving = false; return; } go.i++; } else go.fails = 0;
      go.stuck = 0; go.lastX = cat.x; go.lastY = cat.y;
    }
  }

  // ───── 自動モード：①から順に、道をたどって自動で歩く ─────
  // 着いたら説明の窓を開き、閉じられたら次へ。空港では少し待って自動で搭乗。最後は家に帰ってエンディング。
  // 歩いている間にキーを押したり画面に触れたりすると、手動に切り替わる。
  // 道順は、これまでの訪問記録に関係なく、いつも①から（最後に家へ帰ってエンディング）
  const TOUR = [...ROUTE, HOME];
  let auto = null;   // { step, target, path, i, wait, stuck, lastX, lastY, boardT }
  function startAuto() {
    // ①の家の前で（家の説明を読んだあとに）押したときは、①をとばして②から
    const here = Math.hypot(cat.x - (TOUR[0].spot[0] + 0.5) * T, cat.y - (TOUR[0].spot[1] + 0.8) * T) < 24 && visited.has(TOUR[0].id);
    auto = { step: here ? 1 : 0, target: null, path: null, i: 0, wait: false, stuck: 0, lastX: cat.x, lastY: cat.y, boardT: 0, fails: 0 };
    keys.clear(); hudDirty = true;
  }
  function stopAuto(manual) {
    if (!auto) return;
    auto = null; hudDirty = true; cat.moving = false;
    if (manual) UI.toast(u().autoManual, 2200);
  }
  const passable = (tx, ty) => tx >= 0 && ty >= 0 && tx < W.COLS && ty < W.ROWS && !W.solidAt((tx + 0.5) * T, (ty + 0.5) * T);
  // 道を優先した最短の道のり（草は少し遠回り扱い）。タイルの列を返す
  function findPath(fx, fy, gx, gy) {
    const N = W.COLS * W.ROWS, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
    const id = (x, y) => y * W.COLS + x, start = id(fx, fy), goal = id(gx, gy);
    dist[start] = 0;
    const open = [start];
    while (open.length) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (dist[open[k]] < dist[open[bi]]) bi = k;
      const c = open.splice(bi, 1)[0];
      if (done[c]) continue; done[c] = 1;
      if (c === goal) break;
      const cx = c % W.COLS, cy = (c / W.COLS) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (!passable(nx, ny) && id(nx, ny) !== goal) continue;
        const n = id(nx, ny), road = W.grid[ny][nx] === 'P' || W.grid[ny][nx] === 'B';
        const d = dist[c] + (road ? 1 : 2.2);
        if (d < dist[n]) { dist[n] = d; prev[n] = c; open.push(n); }
      }
    }
    if (prev[goal] < 0 && goal !== start) return null;
    const out = []; for (let c = goal; c !== -1 && c !== start; c = prev[c]) out.push([c % W.COLS, (c / W.COLS) | 0]);
    return out.reverse();
  }
  function autoStep(dt) {
    if (!auto || !started || fly) return false;
    if (modal()) {                                             // 窓が開いている：空港だけは少し待って自動で搭乗
      if (auto.wait && panelId === AP.id) { auto.boardT += dt; if (auto.boardT > 2.6) { closePanel(); startFly(); auto.wait = false; auto.target = null; } }
      if (Q.has('autoskip') && UI.isPanelOpen() && panelId !== AP.id) { auto.skipT = (auto.skipT || 0) + dt; if (auto.skipT > 1.2) { auto.skipT = 0; closePanel(); } }   // 確認用
      return true;
    }
    if (auto.wait) { auto.wait = false; auto.target = null; }   // 窓が閉じられた → 次へ
    if (bridgeAnim || pendingBridges.length) return true;    // 橋がかかるのを待つ
    if (!auto.target) {
      auto.target = TOUR[auto.step];
      if (!auto.target) { UI.toast(u().autoDone, 2600); stopAuto(); return false; }
      auto.path = findPath(Math.floor(cat.x / T), Math.floor((cat.y - 2) / T), auto.target.spot[0], auto.target.spot[1]); auto.i = 0;
      if (!auto.path) { place(auto.target.spot[0], auto.target.spot[1]); auto.path = []; }
    }
    const tg = auto.target, gx = (tg.spot[0] + 0.5) * T, gy = (tg.spot[1] + 0.8) * T;
    if (auto.i >= auto.path.length && Math.hypot(cat.x - gx, cat.y - gy) < 3) {   // 着いた
      cat.moving = false; auto.step++;
      if (auto.step === TOUR.length) { stopAuto(); showEnding(); return true; }
      if (tg.fly) { openPanel(tg.id); UI.toast(u().autoBoard, 2400); auto.wait = true; auto.boardT = 0; return true; }
      if (tg.game) launch(tg); else openPanel(tg.id);
      auto.wait = true; return true;
    }
    const [tx, ty] = auto.i < auto.path.length ? auto.path[auto.i] : [tg.spot[0], tg.spot[1]];
    const wx = (tx + 0.5) * T, wy = (ty + 0.8) * T, dx = wx - cat.x, dy = wy - cat.y, d = Math.hypot(dx, dy);
    if (d < 2.5) { auto.i++; return true; }
    // まっすぐな道が長く続くときはダッシュ
    if (dashCool <= 0 && auto.i + 5 < auto.path.length) {
      const [ax, ay] = auto.path[auto.i], [bx, by] = auto.path[auto.i + 4];
      const straight = (ax === bx || ay === by) && auto.path.slice(auto.i, auto.i + 5).every(([px, py]) => px === ax || py === ay);
      if (straight && d < 9 && Math.random() < 0.04) {
        cat.dir = ax === bx ? (by > ay ? 'down' : 'up') : (bx > ax ? 'right' : 'left'); if (ax !== bx) cat.face = cat.dir;
        dash(); auto.i += 3; return true;
      }
    }
    const sp = 125 * dt, mx = dx / d, my = dy / d;
    if (Math.abs(mx) > Math.abs(my)) cat.dir = mx > 0 ? 'right' : 'left'; else cat.dir = my > 0 ? 'down' : 'up';
    if (Math.abs(mx) > 0.2) cat.face = mx > 0 ? 'right' : 'left';
    tryMove(mx * Math.min(sp, d), my * Math.min(sp, d));
    cat.moving = true; cat.phase += sp / 4; cat.idle = 0; hudDirty = true;
    if (Math.random() < 0.3) sparks.push({ x: cat.x + (Math.random() - 0.5) * 8, y: cat.y - 1, vx: -mx * 10, vy: -6, life: 0.35, c: '#efe3c4' });
    // 引っかかったら道を探し直す（だめなら次の点へ移る）
    auto.stuck += dt;
    if (auto.stuck > 0.5) {
      if (Math.hypot(cat.x - auto.lastX, cat.y - auto.lastY) < 2) {
        auto.fails++;
        if (auto.fails > 2) { cat.x = wx; cat.y = wy; auto.fails = 0; }
        else { auto.path = findPath(Math.floor(cat.x / T), Math.floor((cat.y - 2) / T), tg.spot[0], tg.spot[1]) || []; auto.i = 0; }
      } else auto.fails = 0;
      auto.stuck = 0; auto.lastX = cat.x; auto.lastY = cat.y;
    }
    return true;
  }

  // ───── ひみつの抜け道：穴に入ると暗くなり、もう一つの穴の前に出る（韓国の左上のすみの茂みの下 ⇄ 냥이의 놀이터のうしろ） ─────
  let warp = null, warpArmed = true;
  // 木の出口（tree）は、木のすぐ下のマスで幹に向かって上へ歩き、幹にぶつかっているときに入る
  function holeAt() {
    const tx = Math.floor(cat.x / T), ty = Math.floor((cat.y - 2) / T);
    return W.holes.find(h => h.tree
      ? tx === h.x && ty === h.y + 1 && cat.dir === 'up' && cat.moving && cat.y - (h.y + 1) * T < 10 && Math.abs(cat.x - (h.x + 0.5) * T) < 6
      : h.x === tx && h.y === ty);
  }
  const WARP_MID = 0.35;
  function warpStep(dt) {
    if (warp) {
      warp.t += dt;
      if (!warp.moved && warp.t >= WARP_MID) {
        warp.moved = true;
        const to = W.holes.find(h => h.id !== warp.from.id);
        place(to.out[0], to.out[1], to.dir);
        if (to.tree) {                                          // 桜から飛び出す：木の葉と花びらがぱっと散る（少し大きめの粒）
          const C = ['#f7b6c8', '#ffd6e0', '#ffffff', '#9bc35f', '#e88aa6'], tx = (to.x + 0.5) * T, ty = to.y * T - 4;
          for (let i = 0; i < 40; i++) sparks.push({ x: tx + (Math.random() - 0.5) * 22, y: ty + (Math.random() - 0.5) * 16, vx: (Math.random() - 0.5) * 90, vy: -Math.random() * 50, life: 0.9 + Math.random() * 0.6, c: C[i % C.length], sz: 2 });
        }
        else for (let i = 0; i < 14; i++) spark(cat.x, cat.y - 6, ['#fff6a8', '#ffffff', '#c7bde6']);
      }
      if (warp.t >= WARP_MID * 2) warp = null;
      return;
    }
    const h = holeAt();
    if (!h) { warpArmed = true; return; }                       // 穴から出たら、また入れる
    if (!warpArmed || auto) return;
    warpArmed = false; warp = { t: 0, from: h, moved: false }; keys.clear(); cat.moving = false;
    if (!load('pf5-warp', false)) { save('pf5-warp', true); notify(u().secretWay, 3000); }
  }

  function update(dt) {
    dashCool = Math.max(0, dashCool - dt); dashT = Math.max(0, dashT - dt);
    for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 30 * dt; s.life -= dt; }
    for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life <= 0) sparks.splice(i, 1);
    if (!started) { titleStep(dt); return; }
    if (pendingBridges.length && !bridgeAnim && !modal() && !fly) { startBridge(pendingBridges.shift()); keys.clear(); cat.moving = false; }
    updateBridge(dt);
    camB = Math.max(0, Math.min(1, camB + (bridgeAnim ? dt : -dt) / 0.7));
    if (fly) { fly.t += dt; for (const c of fly.clouds) c.x -= 30 * c.s * dt; if (fly.t >= FLY_PATH.dur + 0.3) endFly(); return; }

    let mx = 0, my = 0, mag = 0;
    const autoMoving = autoStep(dt);
    if (started && !modal() && !auto && !bridgeAnim && !warp) {
      if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
      if (keys.has('d') || keys.has('arrowright')) mx += 1;
      if (keys.has('w') || keys.has('arrowup')) my -= 1;
      if (keys.has('s') || keys.has('arrowdown')) my += 1;
      if (mx || my) { const l = Math.hypot(mx, my); mx /= l; my /= l; mag = 1; }
      if (joy.on && joy.mag > 0.18) { mx = joy.dx / joy.mag; my = joy.dy / joy.mag; mag = joy.mag; }
    }
    if (go && (mag || auto || modal() || bridgeAnim || warp)) go = null;
    if (go) goStep(dt);
    const running = (keys.has('shift') && mag) || (joy.on && joy.mag > 0.85);
    if (mag) {
      const sp = (running ? 125 : 70) * Math.max(0.45, mag) * dt;
      if (Math.abs(mx) > Math.abs(my)) cat.dir = mx > 0 ? 'right' : 'left'; else cat.dir = my > 0 ? 'down' : 'up';
      if (Math.abs(mx) > 0.2) cat.face = mx > 0 ? 'right' : 'left';   // 上下に動くときは、最後の左右の向きのまま
      const moved = tryMove(mx * sp, my * sp);
      cat.moving = true; cat.phase += (moved ? sp : sp * 0.5) / 4; cat.idle = 0; hudDirty = true;
      if (running && moved && Math.random() < 0.3) sparks.push({ x: cat.x + (Math.random() - 0.5) * 8, y: cat.y - 1, vx: -mx * 10, vy: -6, life: 0.35, c: '#efe3c4' });
    } else if (auto && autoMoving && cat.moving) {
      /* 自動モードが動かしている */
    } else if (go) {
      /* マウスで押した所へ歩いている */
    } else if (forceWalk) {
      cat.moving = true; cat.phase += 70 * dt / 4;
    } else { cat.moving = false; cat.idle += dt; }


    warpStep(dt);
    fishFlyStep(dt);

    // さかなを拾う
    for (const f of W.fish) {
      if (fishGot.has(f.id) || flyingFish(f.id) || Math.hypot(cat.x - f.x, cat.y - f.y) > 11) continue;
      for (let i = 0; i < 14; i++) spark(f.x, f.y - 4, ['#7fd4ff', '#ffffff', '#fff6a8']);
      giveFish(f.id);
      if (fishGot.size < FISH_TOTAL) notify(`${u().fishToast} (${fishGot.size}/${FISH_TOTAL})`);
    }
  }

  // ───── 描画（ドット絵：ワールドの1単位 = 画面の S デバイスピクセル、S は整数） ─────
  let S = 3, k = 3, vw = 0, vh = 0, camX = 0, camY = 0, cw = 0, ch = 0, dpr = 1;
  function resize() {
    const box = cv.parentElement;
    dpr = window.devicePixelRatio || 1;
    cw = box.clientWidth; ch = box.clientHeight;
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    const want = Math.max(2, Math.min(4, Math.min(cw / 360, ch / 210)));
    S = Math.max(1, Math.round(want * dpr));
    if (Q.has('zoom')) S = Math.max(1, +Q.get('zoom') || 1);   // 確認用
    k = S / dpr;
    vw = cv.width / S; vh = cv.height / S;
  }
  addEventListener('resize', resize);

  const FONT = '"Segoe UI", "Yu Gothic UI", "Malgun Gothic", "Meiryo", sans-serif';
  // 先頭の絵文字：ドット絵があればそれを（16px）、なければ少し小さな絵文字で。幅を返し、draw で描く
  function leadIcon(text, size) {
    const L = window.Icons.lead(text);
    if (L.icon) return { text: L.text, w: 16 + 5, draw(x, cy) { ctx.imageSmoothingEnabled = L.icon.width > 16; ctx.drawImage(L.icon, Math.round(x), Math.round(cy - 8), 16, 16 * L.icon.height / L.icon.width); ctx.imageSmoothingEnabled = false; } };
    if (L.emoji) { const es = Math.round(size * 0.78); ctx.font = `${es}px ${FONT}`; const ew = ctx.measureText(L.emoji).width; return { text: L.text, w: ew + 4, draw(x, cy) { ctx.font = `${es}px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText(L.emoji, x, cy + 1); } }; }
    return { text: L.text, w: 0, draw() {} };
  }
  function label(text, x, y, opt = {}) {
    // x, y は CSS ピクセル（中心・下端）。画面の外に出ないように寄せる。
    const size = opt.size || 13;
    const ic = leadIcon(text, size); text = ic.text;
    ctx.font = `bold ${size}px ${FONT}`;
    const tw = Math.ceil(ctx.measureText(text).width), w = tw + ic.w + 16, h = size + 10;
    let lx = Math.round(x - w / 2), ly = Math.round(y - h);
    if (opt.noClamp && (lx + w < 0 || lx > cw || ly + h < 0 || ly > ch)) return;
    lx = Math.max(6, Math.min(cw - w - 6, lx));
    ly = Math.max(6, Math.min(ch - h - 6, ly));
    ctx.fillStyle = opt.bg || 'rgba(42,34,64,0.88)';
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(lx, ly, w, h, 6); else ctx.rect(lx, ly, w, h); ctx.fill();
    if (opt.border) { ctx.strokeStyle = opt.border; ctx.lineWidth = 2; ctx.stroke(); }
    if (opt.tail) {
      const tx = Math.max(lx + 10, Math.min(lx + w - 10, x));
      ctx.beginPath(); ctx.moveTo(tx - 6, ly + h - 1); ctx.lineTo(tx + 6, ly + h - 1); ctx.lineTo(tx, ly + h + 6); ctx.closePath();
      ctx.fillStyle = opt.bg; ctx.fill();
      if (opt.border) { ctx.beginPath(); ctx.moveTo(tx - 6, ly + h); ctx.lineTo(tx, ly + h + 6); ctx.lineTo(tx + 6, ly + h); ctx.stroke(); }
    }
    ctx.fillStyle = opt.color || '#fff';
    ctx.textBaseline = 'middle';
    ic.draw(lx + 8, ly + h / 2);
    ctx.font = `bold ${size}px ${FONT}`; ctx.fillStyle = opt.color || '#fff'; ctx.textAlign = 'left';
    ctx.fillText(text, lx + 8 + ic.w, ly + h / 2 + 1);
  }
  const sx = x => Math.round((x - camX) * k), sy = y => Math.round((y - camY) * k);
  const P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  function footShadow(x, y, w) { P(x - w / 2 + 1, y - 1, w - 2, 1, 'rgba(40,30,70,0.2)'); P(x - w / 2, y, w, 1, 'rgba(40,30,70,0.2)'); P(x - w / 2 + 1, y + 1, w - 2, 1, 'rgba(40,30,70,0.12)'); }

  // いま目指す場所：①〜⑧の未訪問 → すべて済んだら家（エンディング）
  function nextTarget() {
    const n = ROUTE.find(l => !visited.has(l.id));
    if (n) return n;
    return ended ? null : HOME;
  }

  function draw(t) {
    const box = cv.parentElement;
    if (box.clientWidth !== cw || box.clientHeight !== ch) resize();
    const fp = fly && flyPos(fly.t);
    let fx = fp ? fp.x : cat.x, fy = fp ? fp.y - fp.alt * 0.6 : cat.y - 8;
    if (camB > 0) { const e = camB * camB * (3 - 2 * camB); fx += (camBr.cx - fx) * e; fy += (camBr.cy - fy) * e; }   // 橋の演出のあいだは橋を映す
    camX = Math.max(0, Math.min(W.WW - vw, fx - vw / 2));
    camY = Math.max(0, Math.min(W.WH - vh, fy - vh / 2));
    if (W.WW < vw) camX = (W.WW - vw) / 2;
    if (W.WH < vh) camY = (W.WH - vh) / 2;
    camX = Math.round(camX * S) / S; camY = Math.round(camY * S) / S;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#9bd4c3'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(S, 0, 0, S, -camX * S, -camY * S);
    const gx = Math.max(0, Math.floor(camX)), gy = Math.max(0, Math.floor(camY)), gw = Math.min(W.WW - gx, Math.ceil(vw) + 1), gh = Math.min(W.WH - gy, Math.ceil(vh) + 1);
    ctx.drawImage(W.ground, gx, gy, gw, gh, gx, gy, gw, gh);

    // 水面（Sprout Lands の水の4コマを順に）
    const x0 = camX / T - 1, x1 = (camX + vw) / T + 1, y0 = camY / T - 1, y1 = (camY + vh) / T + 1, wf = (t / 280 | 0) % 4;
    for (const [wx, wy] of W.water) {
      if (wx < x0 || wx > x1 || wy < y0 || wy > y1) continue;
      ctx.drawImage(A.water, wf * T, 0, T, T, wx * T, wy * T, T, T);
    }
    drawBridgeAnim();

    // 奥行き順：建物・小物・さかな・自分
    const list = [];
    for (const o of W.objects) {
      if (o.x > camX + vw || o.y > camY + vh || o.x + o.w < camX || o.y + o.h < camY) continue;
      list.push(o);
    }
    for (const f of W.fish) if (!fishGot.has(f.id) && !flyingFish(f.id)) list.push({ fish: f, base: f.y });
    if (magnetOn()) list.push({ magnet: true, base: W.magnet.y });
    if (!fly) list.push({ me: true, base: cat.y });
    list.sort((a, b) => a.base - b.base);
    for (const o of list) {
      if (o.me) drawCat(t);
      else if (o.magnet) drawMagnet(t);
      else if (o.fish) {
        const f = o.fish, bob = Math.round(Math.sin(t / 300 + f.id) * 1.5);
        footShadow(Math.round(f.x), Math.round(f.y), 8);
        ctx.drawImage(A.fishImg, Math.round(f.x - 6), Math.round(f.y - 12 + bob));
        if ((t / 140 + f.id * 3 | 0) % 9 === 0) P(f.x + 4, f.y - 14 + bob, 1, 1, '#ffffff');
      } else ctx.drawImage(o.img, o.x, o.y);
    }
    // えんとつのけむり
    for (const s of W.smoke) for (let i = 0; i < 4; i++) {
      const p = ((t / 2600) + i / 4) % 1, r = 2 + Math.round(p * 3);
      ctx.globalAlpha = 0.75 * (1 - p);
      P(s.x + p * 8 + Math.sin(p * 6 + i) * 1.5 - r / 2, s.y - p * 22 - r / 2, r, r, '#ffffff');
    }
    ctx.globalAlpha = 1;
    if (fp) drawFly(fp, t);
    for (const q of fishFly) {                                  // 釣りざおに引かれて、弧をえがいてねこへ
      if (q.t < 0) continue;
      const p = Math.min(1, q.t / FLY_FISH_T), e = p * p * (3 - 2 * p), x = q.f.x + (cat.x - q.f.x) * e, y = q.f.y + (cat.y - 8 - q.f.y) * e - Math.sin(p * Math.PI) * 36;
      ctx.drawImage(A.fishImg, Math.round(x - 6), Math.round(y - 12));
      if ((t / 60 | 0) % 2) P(x - 6 - (cat.x - q.f.x) * 0.02, y - 6, 1, 1, '#ffffff');
    }
    for (const s of sparks) { ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 2)); P(s.x, s.y, s.sz || 1, s.sz || 1, s.c); }
    ctx.globalAlpha = 1;

    // ───── 画面座標のラベル（CSSピクセル） ─────
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const next = nextTarget();
    // 建物の上に大きく：番号・名前（アイコンつき）・期間。遠くからでも何の建物か分かるように
    // ⑥ フリーランスは2つのサービスをまとめた大きな家：名札の下に一言（sub）
    for (const l of PF.locations) {
      const X = sx((l.x + l.w / 2) * T), top = sy(l.y * T - (l.top || 16)) - 6, bottom = sy((l.y + l.h) * T);
      if (X < -140 || X > cw + 140 || bottom < 30 || top > ch) continue;
      const Y = Math.max(top, 50);
      bigLabel(l, X, Y);
      if (l.sub) label(l.sub[lang], X, Y + 25, { size: 11, bg: '#754c60', color: '#fff3d6', noClamp: true });
    }
    // 次の目的地を指す矢印（頭の上）
    if (next && started && !modal()) {
      const tx = (next.spot[0] + 0.5) * T, ty = (next.spot[1] + 0.6) * T, dist = Math.hypot(tx - cat.x, ty - cat.y);
      if (dist > 22) {
        const a = Math.atan2(ty - cat.y, tx - cat.x), bob = Math.sin(t / 220) * 2;
        ctx.save(); ctx.translate(sx(cat.x), sy(cat.y - 22) + bob); ctx.rotate(a); ctx.scale(k / 1.1, k / 1.1);
        ctx.fillStyle = '#ff7a59'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(6.5, 0); ctx.lineTo(-1.5, -4.6); ctx.lineTo(-0.2, -1.6); ctx.lineTo(-5, -1.6); ctx.lineTo(-5, 1.6); ctx.lineTo(-0.2, 1.6); ctx.lineTo(-1.5, 4.6); ctx.closePath();
        ctx.stroke(); ctx.fill();
        ctx.restore();
      }
    }

    const n = started && !modal() ? nearest() : null;
    if (n) {
      const tap = lang === 'ja' ? 'タッチ' : '터치', key = isTouch ? tap : 'Space';   // スマホは画面のどこでもタップで調べる
      label(n.raw ? (isTouch ? n.label.replace('Space', tap) : n.label) : `${n.label} · ${key}`, sx(cat.x), sy(cat.y - 18) - 8 + Math.round(Math.sin(t / 250) * 2), { size: 14, bg: '#fffdf5', color: '#2a2240', border: '#ff7a59', tail: true });
    }

    if (auto && !modal()) label(u().autoHint, cw / 2, ch - 14, { size: 12, bg: 'rgba(117,76,96,0.9)', color: '#fff8e6' });
    if (fp) {
      label((lang === 'ja' ? '日本へ' : '일본으로'), cw / 2, 64, { size: 18, bg: 'rgba(42,34,64,0.88)' });
      label(u().flySkip, cw / 2, ch - 14, { size: 11, bg: 'rgba(42,34,64,0.7)' });
    }
    drawMinimap(next);
    if (warp) { ctx.globalAlpha = Math.max(0, Math.min(1, 1 - Math.abs(warp.t - WARP_MID) / WARP_MID)); ctx.fillStyle = '#1e1a2e'; ctx.fillRect(0, 0, cw, ch); ctx.globalAlpha = 1; }   // 抜け道：暗くなって、また明るく
  }

  // 建物の名札：上段に「番号 アイコン 名前」、下段に期間
  function bigLabel(l, X, Y) {
    const done = visited.has(l.id), num = l.n ? NUM[l.n - 1] + ' ' : '';
    const ic = leadIcon(l.name[lang], 17), t1 = ic.text, t2 = l.period ? l.period[lang] : '';
    ctx.font = `bold 17px ${FONT}`;
    const wn = ctx.measureText(num).width, wt = ctx.measureText(t1).width, ck = done ? 20 : 0, w1 = wn + ic.w + wt + ck;   // 見た場所は名前の右にチェック
    ctx.font = `bold 11px ${FONT}`;
    const w = Math.ceil(Math.max(w1, ctx.measureText(t2).width)) + 22, h = t2 ? 44 : 28;
    const lx = Math.round(X - w / 2), ly = Math.round(Y - h);
    ctx.fillStyle = 'rgba(255,253,245,0.96)';
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(lx, ly, w, h, 8); else ctx.rect(lx, ly, w, h); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = done ? '#9aa1b2' : l.n ? '#754c60' : '#d79e61'; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const x1 = X - w1 / 2;
    ctx.font = `bold 17px ${FONT}`; ctx.fillStyle = '#2a2240'; ctx.textAlign = 'left'; ctx.fillText(num, x1, ly + 15);
    ic.draw(x1 + wn, ly + 15);
    ctx.font = `bold 17px ${FONT}`; ctx.fillStyle = '#2a2240'; ctx.textAlign = 'left'; ctx.fillText(t1, x1 + wn + ic.w, ly + 15);
    if (ck) { ctx.imageSmoothingEnabled = false; ctx.drawImage(window.Icons.canvas('check'), Math.round(x1 + w1 - 16), ly + 7); }
    ctx.textAlign = 'center';
    if (t2) { ctx.font = `bold 11px ${FONT}`; ctx.fillStyle = '#8a6a55'; ctx.fillText(t2, X, ly + 33); }
  }

  // 飛行機（ねこが乗っている）と、地面に落ちる影・雲
  function drawFly(fp, t) {
    const img = Cat.plane((t / 90 | 0) % 2, true), s = 1, w = img.width * s, h = img.height * s;
    const shW = Math.max(10, 34 - fp.alt * 0.25);
    ctx.fillStyle = 'rgba(40,30,70,0.22)'; ctx.fillRect(Math.round(fp.x - shW / 2), Math.round(fp.y), Math.round(shW), 3);
    ctx.save(); ctx.translate(Math.round(fp.x), Math.round(fp.y - 8 - fp.alt)); ctx.rotate(fp.tilt);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
    if (fp.p > 0.05 && fp.p < 0.95 && (t / 40 | 0) % 2) sparks.push({ x: fp.x - w / 2, y: fp.y - 6 - fp.alt, vx: -20, vy: 0, life: 0.4, c: '#ffffff' });
    ctx.globalAlpha = Math.min(1, Math.sin(Math.PI * fp.p) * 1.4);
    for (const c of fly.clouds) {
      ctx.drawImage(window.Sprout.uiEmoji, 32, 581, 32, 21, Math.round(c.x + (fp.x - FLY_PATH.x0) * 0.5) - 16, Math.round(c.y) - 10, 32, 21);
    }
    ctx.globalAlpha = 1;
  }

  // まほうの釣りざお（ときどき光る）
  function drawMagnet(t) {
    const x = Math.round(W.magnet.x) - 8, y = Math.round(W.magnet.y) - 16 + Math.round(Math.sin(t / 400) * 1);
    footShadow(Math.round(W.magnet.x), Math.round(W.magnet.y), 10);
    ctx.drawImage(window.Sprout.fishingRod, x, y);
    if ((t / 160 | 0) % 8 === 0) { P(x + 16, y - 1, 1, 3, '#fff6a8'); P(x + 15, y, 3, 1, '#fff6a8'); }
  }

  // ねこ：横向きの絵を等倍（ぼかさない）。左向きは反転。立っているとき待機、動くとき走り、ダッシュのとき突進
  const CS = 1;
  function drawCat(t) {
    const x = Math.round(cat.x), y = Math.round(cat.y), left = cat.face === 'left';
    footShadow(x, y, 12);
    let img;
    if (dashT > 0) img = Cat.frame('rush', 12 + Math.min(13, Math.floor((1 - dashT / DASH_T) * 14)), left);
    else if (cat.moving) img = Cat.frame('run', Math.floor(cat.phase), left);
    else img = Cat.frame('idle', Math.floor(t / 160), left);
    const fx = left ? Cat.W - 1 - Cat.FOOT.x : Cat.FOOT.x;
    ctx.drawImage(img, x - fx * CS, y - Cat.FOOT.y * CS, Cat.W * CS, Cat.H * CS);
  }

  function drawMinimap(next) {
    const mw = cw < 600 ? 96 : 128, mh = Math.round(mw * W.WH / W.WW);
    const X = cw - mw - 10, Y = 10;
    mini = { x: X, y: Y, w: mw, h: mh };
    ctx.fillStyle = 'rgba(42,34,64,0.9)';
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(X - 4, Y - 4, mw + 8, mh + 8, 6); else ctx.rect(X - 4, Y - 4, mw + 8, mh + 8); ctx.fill();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(W.full, X, Y, mw, mh);
    const kk = mw / W.WW;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1;
    ctx.strokeRect(X + camX * kk + 0.5, Y + camY * kk + 0.5, vw * kk, vh * kk);
    if (next) { ctx.fillStyle = '#ff7a59'; ctx.beginPath(); ctx.arc(X + (next.spot[0] + 0.5) * T * kk, Y + (next.spot[1] + 0.5) * T * kk, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2a2240'; ctx.beginPath(); ctx.arc(X + cat.x * kk, Y + cat.y * kk, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // ───── 上部バー ─────
  function hud(t) {
    if (!hudDirty || t - hudT < 120) return;
    hudDirty = false; hudT = t;
    const next = nextTarget();
    UI.hud({
      visited: STEPS.filter(n => ROUTE.every(l => l.n !== n || visited.has(l.id))).length, total: STEPS.length, fish: fishGot.size, fishTotal: FISH_TOTAL,
      next: next && (next === HOME && routeDone() ? u().homeAgain : next.name[lang]), nextAlt: next && (next === HOME && routeDone() ? PF.ui[lang === 'ko' ? 'ja' : 'ko'].homeAgain : next.name[lang === 'ko' ? 'ja' : 'ko']), nextNum: next && !(next === HOME && routeDone()) ? NUM[next.n - 1] : '',
      secret: fishGot.size === FISH_TOTAL, auto: !!auto, started, modal: modal(),
    });
  }

  // ───── ループ ─────
  let last = performance.now(), lastModal = null;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    update(dt);
    draw(now);
    const m = modal(); if (m !== lastModal) { lastModal = m; hudDirty = true; }   // 窓・ゲーム・エンディングが開いたら左下のボタンを隠す
    hud(now);
    pumpNotes(now);
    if (pendingProfile && !modal() && now > noteUntil - 2000) { pendingProfile = false; openPanel('secret'); }
    UI.drawScene(now);
    if (!started) drawTitle(now);
    requestAnimationFrame(frame);
  }

  // ───── 起動 ─────
  UI.setLang(lang);
  applyStatic();
  resize();
  if (started) { $('#title').classList.add('hide'); Sfx.bgm('village'); }
  if (Q.has('panel')) openPanel(Q.get('panel'));
  if (Q.has('resume')) UI.openResume();
  if (Q.get('map') === '1') setTimeout(openMap, 50);
  if (Q.get('fly') === '1') startFly();
  if (Q.has('bridgeanim')) { const k = W.bridges.lower.open ? 'upper' : 'lower'; if (!W.bridges[k].open) startBridge(k, +Q.get('bridgeanim') || 0); }   // 確認用（橋の演出の途中から）
  if (Q.get('merge') === '1') launch(byGame('merge'), Q.has('mreopen') ? { keepSave: true } : {});
  if (Q.has('mreopen')) setTimeout(() => { const sc = $('#mg .sc').textContent; G.close(); console.log('closed at: ' + sc); setTimeout(() => { launch(byGame('merge'), { demo: false, ff: 0 }); console.log('reopened: ' + $('#mg .sc').textContent); }, 300); }, +Q.get('mreopen') * 1000);   // 確認用：閉じて開き直す
  if (Q.get('ending') === '1') { place(HOME.spot[0], HOME.spot[1]); showEnding(); }
  if (Q.get('auto') === '1') startAuto();   // 確認用（&autoskip=1 で説明の窓を自動で閉じる）
  if (Q.has('debug')) window.__pf = () => ({ camX, camY, k, x: Math.round(cat.x), y: Math.round(cat.y), auto: !!auto, target: auto && auto.target && auto.target.id, panel: panelId, fly: !!fly, visited: visited.size, modal: modal(), started, tstep, tsel, lang, ended });   // 確認用：外から状態を見る
  if (Q.has('sim')) setTimeout(() => { for (let i = 0; i < +Q.get('sim') * 30; i++) update(1 / 30); draw(performance.now()); hud(performance.now()); console.log('sim: ' + Math.round(cat.x / T) + ',' + Math.round(cat.y / T) + ' panel=' + panelId + ' visited=' + visited.size); }, 100);   // 確認用：画面の更新が止まる環境で N 秒ぶん進める
  requestAnimationFrame(frame);
})();
