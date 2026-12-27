// 音（BGM・効果音）：音のファイルは使わず、すべてこのファイルの中で WebAudio の発振器とノイズから作る（曲も効果音もこのゲームのためのオリジナル）。
// ブラウザの決まりで、最初にクリック・キー・タッチがあってから鳴らし始める。ミュートは M キー・上のスピーカーのボタン（localStorage 'pf5-mute'）。
(function () {
  const KEY = 'pf5-mute';
  let muted = false; try { muted = localStorage.getItem(KEY) === '1'; } catch (e) { /* 無視 */ }
  const MASTER = 0.72;   // 全体の音量（第34回で 0.9 → 0.72、2割小さく）
  let ac = null, master = null, sfxBus = null, bgmBus = null, noiseBuf = null, want = null, cur = null, timer = 0, step = 0, nextT = 0;
  const subs = new Set(), log = {};
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ac) { if (ac.state === 'suspended' && !document.hidden) ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ac = new AC(); } catch (e) { ac = null; return; }
    master = ac.createGain(); master.gain.value = muted ? 0 : MASTER; master.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = 0.55;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 8; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.15;   // 効果音が重なっても割れないように
    sfxBus.connect(comp); comp.connect(master);
    bgmBus = ac.createGain(); bgmBus.gain.value = 0.16; bgmBus.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;   // 白いノイズ（その場で作る）
    if (want) bgm(want, true);
  }
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, init, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume(); });

  // ───── 部品：音を1つ（発振器）・ノイズを1つ ─────
  function tone(f, t0, dur, o = {}) {
    const osc = ac.createOscillator(), gn = ac.createGain(), vol = o.vol ?? 0.2, at = o.at ?? 0.005;
    osc.type = o.type || 'square'; osc.frequency.setValueAtTime(f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(vol, t0 + at);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let out = gn;
    if (o.lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; gn.connect(fl); out = fl; }
    osc.connect(gn); out.connect(o.bus || sfxBus); osc.start(t0); osc.stop(t0 + dur + 0.02);
    return osc;
  }
  function noise(t0, dur, o = {}) {
    const src = ac.createBufferSource(), fl = ac.createBiquadFilter(), gn = ac.createGain(), vol = o.vol ?? 0.2;
    src.buffer = noiseBuf; fl.type = o.ft || 'bandpass'; fl.frequency.setValueAtTime(o.f || 1200, t0); fl.Q.value = o.q ?? 1;
    if (o.to) fl.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(vol, t0 + (o.at ?? 0.004)); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(fl); fl.connect(gn); gn.connect(o.bus || sfxBus); src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.02);
  }
  const arp = (t, notes, gap, o) => notes.forEach((m, i) => tone(mtof(m), t + i * gap, o.dur || gap * 1.6, o));
  // ベル（ガラスのような澄んだ音）：サイン波＋2倍・3倍の高い倍音を少し。すぐ立ち上がって、短く消える
  const bell = (m, t, dur, vol) => { const f = mtof(m); tone(f, t, dur, { type: 'sine', vol, at: 0.003 }); tone(f * 2, t, dur * 0.6, { type: 'sine', vol: vol * 0.3, at: 0.003 }); tone(f * 3.01, t, dur * 0.3, { type: 'triangle', vol: vol * 0.07, at: 0.002 }); };
  const chord = (t, notes, gap, dur, vol) => notes.forEach((m, i) => bell(m, t + i * gap, dur, vol));
  const PENT_HI = [84, 86, 88, 91, 93, 96];   // 回るリールのやさしい音（ペンタトニック）
  const SL = 1.5;                              // スロットの音の大きさ（前より大きく）
  const thump = (t, v = 0.22) => tone(130, t, 0.14, { type: 'sine', to: 55, vol: v });   // 下で鳴る「とん」（重み。ベルの澄んだ音はそのまま）

  // ───── 効果音（どれも短い。名前 → 鳴らし方） ─────
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];   // 合体の音の高さ（段が上がるほど高く）
  const SFX = {
    drop: t => tone(420, t, 0.09, { type: 'triangle', to: 240, vol: 0.22 }),
    merge: (t, k = 0) => { const m = 64 + PENTA[Math.min(7, k)]; tone(mtof(m), t, 0.07, { vol: 0.13 }); tone(mtof(m + 7), t + 0.05, 0.11, { vol: 0.12 }); },
    gold: t => arp(t, [88, 91, 95, 100], 0.045, { type: 'sine', vol: 0.12, dur: 0.18 }),
    tick: (t, n = 1) => tone(1900 * Math.pow(2, Math.min(24, n - 1) / 24), t, 0.025, { vol: 0.06 }),   // n：連続ルーレットの何回目か（4分の1音ずつ高く、1オクターブまで）
    // 連続ルーレットが止まった：長音階を1段ずつ上がる（2オクターブまで）。そのあとも 7回ごとに音が重なっていく（3度 → 下のオクターブと5度 → 上のオクターブときらきら）。同じ音で止まらない
    chain: (t, n = 2) => {
      const k = Math.max(0, n - 2), MAJ = [0, 2, 4, 5, 7, 9, 11], lay = k / 7 | 0, m = 67 + MAJ[k % 7] + 12 * Math.min(2, lay);
      bell(m, t, 0.35, 0.09); thump(t, 0.08);
      if (lay >= 1) bell(m + 4, t + 0.025, 0.3, 0.05);
      if (lay >= 2) { bell(m - 12, t, 0.5, 0.06); bell(m + 7, t + 0.05, 0.3, 0.045); }
      if (lay >= 3) { bell(m + 12, t + 0.07, 0.25, 0.04); noise(t, 0.25, { f: 6000, to: 9000, q: 2, vol: 0.02 }); }
    },
    glow: t => chord(t, [96, 100, 103, 108], 0.035, 0.25, 0.05 * SL),
    goldUp: t => { chord(t, [84, 88, 91, 96, 100, 103], 0.045, 0.4, 0.07 * SL); noise(t, 0.5, { f: 5000, to: 9000, q: 3, vol: 0.03 }); },   // 황금 변신：きらきらと上がる
    fanfare: t => { arp(t, [67, 72, 76, 79], 0.11, { type: 'triangle', vol: 0.16, dur: 0.16 }); thump(t + 0.44, 0.25); chord(t + 0.44, [72, 76, 79, 84], 0, 1.6, 0.1); arp(t + 0.5, [84, 88, 91, 96, 100], 0.08, { type: 'triangle', vol: 0.09, dur: 0.2 }); for (let i = 0; i < 10; i++) bell([96, 100, 103, 108][i % 4], t + 1 + i * 0.08, 0.3, 0.04); },   // 順位表で1位：オリジナルのファンファーレ
    rankUp: t => { chord(t, [79, 84, 88], 0.08, 0.6, 0.1); chord(t + 0.3, [91, 96], 0.05, 0.5, 0.05); },   // 2〜3位
    rankIn: t => { bell(84, t, 0.3, 0.1); bell(91, t + 0.09, 0.4, 0.08); },   // 4〜10位   // 光るリール（白ねこ以上）が止まった：きらっ
    reel: t => bell(PENT_HI[Math.random() * PENT_HI.length | 0], t, 0.06, 0.035 * SL),   // 回っているリール：小さく澄んだ「ちりっ」（ペンタトニックの高い音から）
    stop: (t, i = 0) => { const m = [72, 76, 79][Math.min(2, i)]; thump(t); bell(m, t, 0.45, 0.16 * SL); bell(m + 12, t + 0.03, 0.3, 0.06 * SL); },   // リールが止まった：きらっとしたベル（1つ目 ド → ミ → ソと上がる）
    respin: (t, n = 0) => { const k = 2 * Math.min(6, n); chord(t, [79, 84, 88, 91].map(m => m + k), 0.05 - 0.004 * Math.min(6, n), 0.35, 0.08 * SL); noise(t, 0.35, { f: 2000, to: 6000, q: 2, vol: 0.03 }); },   // 리스핀：上がるベル＋さらっ。n：スペシャルの 한 번 더 の回数（1回ごとに全音ずつ高く・速く）
    pop: (t, n = 0) => { const m = 72 + Math.min(24, n); bell(m, t, 0.12, 0.09); noise(t, 0.04, { f: 3000, q: 1.2, vol: 0.04 }); },   // 順に消える：ぽん（だんだん高く）
    combo: (t, n = 2) => { const m = 76 + Math.min(20, n); bell(m, t + 0.04, 0.12, 0.06); bell(m + 7, t + 0.08, 0.16, 0.05); },   // 콤보（だんだん高く）
    pair: t => { thump(t, 0.15); chord(t, [76, 79, 84], 0.07, 0.5, 0.11 * SL); chord(t + 0.25, [88, 91, 96], 0, 0.7, 0.04 * SL); },   // 2つそろった：上がるベル＋きらきらの和音   // 2つそろった：明るく上がる3つの音（下がる音・細く高い音は使わない）
    jackpot: t => { thump(t, 0.28); chord(t, [72, 76, 79, 84, 88, 91, 96], 0.07, 0.5, 0.1 * SL); thump(t + 0.6, 0.3); chord(t + 0.6, [72, 76, 79, 84, 88], 0, 1.4, 0.06 * SL); for (let i = 0; i < 8; i++) bell([96, 100, 103, 108][i % 4], t + 0.65 + i * 0.09, 0.25, 0.03 * SL); },   // 3つそろい：かけ上がるベル→ひびく和音＋きらきら
    rush: t => { noise(t, 0.45, { f: 400, to: 3200, q: 1.2, vol: 0.12 }); arp(t, [60, 64, 67, 72, 76, 79, 84, 88], 0.04, { type: 'square', vol: 0.07, dur: 0.09, lp: 3200 }); },   // 러시 타임の始まり（さっと上がる音）
    feverOn: t => arp(t, [67, 71, 74, 79, 83, 86], 0.05, { vol: 0.1, dur: 0.1 }),
    feverOff: t => arp(t, [79, 74, 67], 0.11, { type: 'triangle', vol: 0.14, dur: 0.18 }),
    stone: t => { noise(t, 0.18, { ft: 'lowpass', f: 1400, to: 300, vol: 0.3 }); tone(110, t, 0.12, { to: 60, vol: 0.12 }); },
    win: t => arp(t, [72, 76, 79, 84], 0.08, { type: 'triangle', vol: 0.2, dur: 0.2 }),
    revive: t => { thump(t, 0.22); arp(t, [67, 72, 76, 79, 84, 88], 0.07, { type: 'triangle', vol: 0.18, dur: 0.3 }); chord(t + 0.45, [72, 79, 84, 88], 0.02, 1.1, 0.07 * SL); for (let i = 0; i < 6; i++) bell([91, 96, 100][i % 3], t + 0.5 + i * 0.08, 0.3, 0.03 * SL); },   // 復活：かけ上がる明るいファンファーレ＋ひびく和音＋きらきら
    lose: t => { tone(mtof(64), t, 0.22, { vol: 0.12 }); tone(mtof(60), t + 0.22, 0.4, { vol: 0.12, to: mtof(55) }); },
    over: t => arp(t, [72, 67, 64, 60], 0.17, { type: 'triangle', vol: 0.18, dur: 0.3 }),
    whoosh: t => noise(t, 0.7, { f: 300, to: 3000, q: 1.5, vol: 0.18, at: 0.2 }),
    fish: t => { tone(880, t, 0.06, { type: 'sine', vol: 0.15 }); tone(1320, t + 0.06, 0.12, { type: 'sine', vol: 0.15 }); },
    ui: t => tone(700, t, 0.05, { type: 'sine', vol: 0.12 }),
  };
  function play(name, arg) {
    log[name] = (log[name] || 0) + 1;   // 確認用の回数
    if (!ac || muted || ac.state !== 'running' || !SFX[name]) return;
    try { SFX[name](ac.currentTime + 0.005, arg); } catch (e) { /* 鳴らせないときは何もしない */ }
  }

  // ───── BGM（オリジナルの曲。C–Am–F–G などのよくある和音の流れに、このゲーム用に作ったメロディー。16小節をくり返す） ─────
  // メロディー：1小節に8分音符8つ。数字は MIDI の音の高さ、-1 はのばす、0 は休み
  const MEL = [
    72, -1, 76, 79, 76, -1, 74, 72, 69, -1, 72, 76, 74, -1, 72, -1, 69, 72, 77, -1, 76, 74, 72, -1, 74, -1, 79, -1, 77, 76, 74, -1,
    76, -1, 79, 84, 83, -1, 79, 76, 76, -1, 74, 71, 72, -1, 74, -1, 72, -1, 69, 72, 77, -1, 76, 74, 74, -1, -1, -1, 0, 0, 79, 77,
    77, -1, 76, 72, 69, -1, 72, -1, 74, -1, 71, 74, 79, -1, 77, -1, 76, -1, 79, -1, 76, 74, 71, -1, 72, -1, 76, -1, 81, -1, 79, 76,
    77, -1, 81, -1, 79, 77, 76, -1, 74, -1, 76, 77, 79, -1, -1, 0, 84, -1, 79, 76, 74, -1, 76, -1, 72, -1, -1, -1, 0, 0, 0, 0];
  const ROOT = [48, 45, 41, 43, 48, 40, 41, 43, 41, 43, 40, 45, 41, 43, 48, 48];   // 各小節のベースの音（C Am F G C Em F G / F G Em Am F G C C）
  const SONGS = { merge: { bpm: 112, mel: 'square', vol: 1, hat: true }, village: { bpm: 84, mel: 'triangle', vol: 0.7, hat: false } };
  let tempo = 1;   // BGM の速さの倍率（ラッシュのあいだ上がる）
  const setTempo = k => { tempo = k; };
  function noteLen(i) { let n = 1; while (MEL[(i + n) % MEL.length] === -1) n++; return n; }
  function schedule() {
    if (!ac || !cur) return;
    const S = SONGS[cur], e8 = 60 / (S.bpm * tempo) / 2;
    while (nextT < ac.currentTime + 0.25) {
      const i = step % MEL.length, bar = (i / 8) | 0, b8 = i % 8, m = MEL[i];
      if (m > 0) tone(mtof(m), nextT, e8 * noteLen(i) * 0.92, { type: S.mel, vol: 0.18 * S.vol, lp: 2400, bus: bgmBus, at: 0.01 });
      if (b8 % 2 === 0) { const r = ROOT[bar], bm = [r, r + 7, r + 12, r + 7][b8 / 2]; tone(mtof(bm), nextT, e8 * 1.8, { type: 'triangle', vol: 0.3 * S.vol, bus: bgmBus, at: 0.01 }); }
      if (S.hat && b8 % 2 === 1) noise(nextT, 0.03, { f: 7000, q: 1, vol: 0.05, bus: bgmBus });
      nextT += e8; step++;
    }
  }
  function bgm(name, force) {
    if (name === want && !force && (cur === name || !ac)) return;
    want = name;
    if (!ac) return;
    cur = name || null; clearInterval(timer);
    if (!cur) return;
    step = 0; nextT = ac.currentTime + 0.08; timer = setInterval(schedule, 60); schedule();
  }

  // ───── ミュート ─────
  function setMuted(v) {
    muted = !!v; try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch (e) { /* 無視 */ }
    if (master) master.gain.setTargetAtTime(muted ? 0 : MASTER, ac.currentTime, 0.02);
    subs.forEach(f => f(muted));
  }
  const toggle = () => setMuted(!muted);
  addEventListener('keydown', e => {
    if (e.key.toLowerCase() !== 'm' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    toggle();
  }, true);
  // ボタン（上の帯・냥이의 놀이터の上）：押すと切り替え。中身は ♪（消音のときは斜線）と M キー
  function bindBtn(b) {
    const draw = m => { b.innerHTML = `<span class="note${m ? ' off' : ''}" aria-hidden="true">♪</span><kbd>M</kbd>`; b.setAttribute('aria-label', (m ? 'Sound off' : 'Sound on') + ' (M)'); b.setAttribute('aria-pressed', m ? 'true' : 'false'); };
    draw(muted); subs.add(draw);
    b.addEventListener('click', e => { e.currentTarget.blur(); toggle(); });
  }
  // ふつうのボタンを押したときの小さな音
  document.addEventListener('click', e => { if (e.target.closest('button') && !e.target.closest('.mute, #muteBtn')) play('ui'); }, true);

  window.Sfx = { play, bgm, tempo: setTempo, toggle, bindBtn, get muted() { return muted; }, get state() { return ac ? ac.state : 'none'; }, log };
})();
