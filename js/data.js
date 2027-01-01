// 文言データ（韓国語 / 日本語）。ゲームの各場所と「履歴書をすぐ見る」画面の両方で使う。
// n = 案内の番号（時系列の順）。0 は番号なしの寄り道スポット。
// x, y, w, h はタイル単位（1タイル = 16px）。spot は話しかける位置。game があると乗り物・ミニゲームが始まる。
// 操作方法：キーボードのキーの形（keycap）で見せる。タイトルと①の家の説明で使う
// brief：タイトル用（走る・ダッシュ・Q/F/R は要らないので、移動・決める・閉じる・言語だけ）
function PF_CTL(l, brief) {
  // 文言は、もう一方の言語を見えないまま重ねて、広いほうの幅にしておく（言語を変えてもキーの位置が動かない）
  const JA = ['移動', '走る', brief ? '決める' : '調べる・ダッシュ', '閉じる', '言語', '自動で見てまわる', 'プロフィール', '履歴書', '地図'];
  const KO = ['이동', '달리기', brief ? '정하기' : '살펴보기·대시', '닫기', '언어', '자동으로 둘러보기', '프로필', '이력서', '지도'];
  const [A, B] = l === 'ja' ? [JA, KO] : [KO, JA], L = A.map((t, i) => `<span class="dual"><span>${t}</span><span aria-hidden="true">${B[i]}</span></span>`);
  const k = s => `<kbd>${s}</kbd>`, ci = (key, txt) => `<span class="ci">${key}<b>${txt}</b></span>`;
  return `<span class="ctl"><span class="ci"><span class="kwasd">${['W', 'A', 'S', 'D'].map(k).join('')}</span><span class="kor">/</span><span class="kwasd">${['↑', '←', '↓', '→'].map(k).join('')}</span><b>${L[0]}</b></span>` +
    (brief ? '' : ci(k('Shift'), L[1])) + ci('<kbd class="space">Space</kbd>', L[2]) + ci(k('Esc'), L[3]) + ci(k('E'), L[4]) +
    (brief ? '' : ci(k('Q'), L[5]) + ci(k('F'), L[6]) + ci(k('R'), L[7]) + ci(k('Tab'), L[8])) + `</span>`;
}

// 냥이의 놀이터のルーレット：ゲージがたまると、盤が画面のまん中に大きく出て回り、上の矢印（固定）の下で止まる（効果は盤が戻ってから）。w は重み（扇形の大きさ＝確率）。c は盤の色。spicy は罰ゲーム（灰色で表示）
// icon は js/icons.js のキー（UI Pack のドット絵）、emo は説明の文の中でその絵に置き換わる絵文字。sko/sja は短い名前
const PF_ROULETTE = [
  { id: 'double', w: 1, icon: 'coin', emo: '🪙', c: '#ffd25e', ko: '점수 5배 10회', ja: 'スコア5倍 10回', sko: '점수 5배', sja: 'スコア5倍' },
  { id: 'wipe', w: 1, icon: 'catX', emo: '😵', c: '#9fd0f5', ko: '캐릭터 지우기', ja: 'キャラクター消し', sko: '캐릭터 지우기', sja: 'キャラ消し' },
  { id: 'stone', w: 1, icon: 'rock', emo: '🪨', c: '#cfc6b8', ko: '돌멩이', ja: '石ころ', sko: '돌멩이', sja: '石ころ', spicy: true },
  { id: 'quake', w: 1, icon: 'catEx', emo: '🙀', c: '#f59a8c', ko: '흔들림', ja: 'ゆさゆさ', sko: '흔들림', sja: 'ゆさゆさ', spicy: true },
  { id: 'shuffle', w: 1, icon: 'catQ', emo: '🙈', c: '#b9a6ea', ko: '상자 속 랜덤 변신', ja: '箱の中のランダム変身', sko: '랜덤 변신', sja: 'ランダム変身', spicy: true },
  { id: 'slot', w: 0.25, icon: 'chest', emo: '🎰', c: '#f7c17a', ko: '스페셜 슬롯', ja: 'スペシャルスロット', sko: '스페셜 슬롯', sja: 'スペシャルスロット' },   // ほかの 1/4（第41回 1/2 → 第43回 1/4。まだ強すぎた）
];
// スロット：合体 15回ごとに1回自動で回る（ルーレットとは別）
const PF_SLOT_EVERY = 15;
// スロットの1つのリールに出る生きものの重み（꿀벌 → 거미 → 생쥐 → 개구리 → 박쥐 → 흰 고양이 → 닭 → 소。合計100。小さいほど多く、소はとてもまれ）
const PF_REEL = [31, 23.5, 19, 12, 7, 4, 2.5, 1];   // 大きい段（白ねこ・ニワトリ・ウシ）は少なめ（箱がいっぱいのときに出ると、すぐゲームオーバーになるので）
// 光る段（白ねこ・ニワトリ・ウシ）：この段より上。1回のスロットで光る種類は1つだけ（あとのリールで別の光る段が出たら、光らない段から選び直す）
const PF_GLOW = 5;
function PF_SLOT_SPIN(pick, pickLow) {
  const r = []; let gk = -1;
  for (let i = 0; i < 3; i++) { let t = pick(); if (t >= PF_GLOW) { if (gk >= 0 && t !== gk) t = pickLow(); else gk = t; } r.push(t); }
  return r;
}
// スペシャルスロット（ルーレットの「스페셜 슬롯」）：リールには ごほうびの絵（動物は落ちてこない）。3種類どれも同じ確率（1/3）。3つともちがうと、そろうまで何回でも回り直す（回るたびに そろったときの点数がふえる）
const PF_SPECIAL = [
  { id: 'rush', ko: '러시 타임', ja: 'ラッシュタイム' },
  { id: 'fever', ko: '피버 타임', ja: 'フィーバータイム' },
  { id: 'gold', ko: '황금 변신', ja: '黄金化' },
];
// 上の決まりでの、ちょうどの確率（3つともちがう・2つ同じ・3つ同じ）。1つ目と2つ目が同じで3つ目がちがうときは、3つ目だけもう1回（리스핀）
function PF_SLOT_ODDS() {
  const S = PF_REEL.reduce((a, b) => a + b, 0), p = PF_REEL.map(w => w / S), SL = PF_REEL.slice(0, PF_GLOW).reduce((a, b) => a + b, 0), q = PF_REEL.map((w, i) => i < PF_GLOW ? w / SL : 0);
  const out = { diff: 0, pair: 0, same: 0 };
  const go = (reels, gk, pr) => {
    if (reels.length === 3) { const [a, b, c] = reels; if (a === b && c !== a) { out.same += pr * p[a]; out.pair += pr * (1 - p[a]); return; } out[a === b && b === c ? 'same' : a === b || a === c || b === c ? 'pair' : 'diff'] += pr; return; }
    p.forEach((pt, t) => { if (!pt) return; if (t >= PF_GLOW && gk >= 0 && t !== gk) q.forEach((qt, u) => qt && go(reels.concat(u), gk, pr * pt * qt)); else go(reels.concat(t), t >= PF_GLOW ? t : gk, pr * pt); });
  };
  go([], -1, 1);
  return out;
}
// 동물 크기 게이지（도파민のルーレット）：合体するたびに、合体した生きものの段（ミツバチ1 … ニワトリ7・ウシ8）がたまり、この数でルーレット1回
const PF_ROUL_GAUGE = 11, PF_ROUL_GROW = 0.5;    // PF_ROUL_GROW：ルーレット1回ごとに目標がふえる量
// 復活チャンス（ルーレット）：1ゲームに1回、かならず復活（第47回）。盤は箱の中にいる種類だけで、扇形の大きさ＝当たりやすさ（ミツバチ〜ウシの重み。小さいほど当たりやすい）
const PF_REVIVE = [25, 20, 17, 14, 11, 7, 4, 2];
// 냥이의 놀이터の「ランキング・確率」：順位表と確率だけ（ルーレット・スロット・スペシャルスロット・復活チャンス）。遊び方やつくり方は書かない。確率は上の表から計算する
function PF_ODDS(l) {
  const ja = l === 'ja', pc = v => (Math.round(v * 1000) / 10) + '%';
  // スペシャルスロット：3つともちがうと そろうまで回り直す → 最後は「3つ同じ」か「2つ同じ」（spDiff は1回まわったときの確率）
  const nS = PF_SPECIAL.length, spSame = 1 / nS / nS + (1 / nS) * (1 - 1 / nS) / nS, spDiff = (nS - 1) * (nS - 2) / nS / nS, spPair = 1 - spSame - spDiff;
  const names = ja ? ['ミツバチ', 'クモ', 'ネズミ', 'カエル', 'コウモリ', '白ねこ', 'ニワトリ', 'ウシ'] : ['꿀벌', '거미', '생쥐', '개구리', '박쥐', '흰 고양이', '닭', '소'];
  const { same, pair, diff } = PF_SLOT_ODDS();
  // 表：head の列の数だけ（2列 o2・3列 o3）。sp：赤っぽい行（ルーレットのいじわるなマス）
  const tbl = (head, rows, cls = 'o2') => `<table class="odds ${cls}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr${r.sp ? ' class="sp"' : ''}>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const sp1 = (row, on) => (on && (row.sp = true), row);
  const sec = (h, ...parts) => `<section class="hs"><h4>${h}</h4>${parts.join('')}</section>`;
  const H = ja ? ['結果', '確率'] : ['결과', '확률'];
  const rw = PF_ROULETTE.reduce((a, r) => a + (r.w ?? 1), 0);
  const roul = tbl(H, PF_ROULETTE.map(r => sp1([`<i style="background:${r.c}"></i>${r.emo} ${ja ? r.ja : r.ko}`, pc((r.w ?? 1) / rw)], r.spicy)));
  const chips = ps => `<div class="chips">${names.map((nm, i) => `<span data-an="${i}" title="${nm}" aria-label="${nm} ${ps[i]}%"><b>${ps[i]}%</b></span>`).join('')}</div>`;
  const eff = (id, txt) => { const r = PF_ROULETTE.find(q => q.id === id); return [`<i style="background:${r.c}"></i>${r.emo} ${ja ? r.sja : r.sko}`, txt.map((t, i) => `<b>×${i + 1}</b> ${t}`).join('<br>')]; };
  const sameP = pc(spSame / (1 - spDiff)), pairP = pc(spPair / (1 - spDiff));
  if (ja) return [
    sec('🎡 ルーレット', roul),
    sec('🎡 まとめて回したとき', '<p class="hsub">同じ結果が重なったときの効果</p>', tbl(['結果', '効果'], [
      eff('double', ['点数5倍（カエルができる合体から10回）', '10倍', '15倍', '20倍', '25倍']),
      eff('wipe', ['1種類', '2種類', '3種類・点数2倍', '4種類・5倍', '5種類・10倍']),
      eff('stone', ['2個', '5個', '金の石5個', '金の石7個', '石ころが金になってはじける＋金の石1列']),
      eff('quake', ['ゆれる', '半分ふっとぶ・点数2倍', 'ぜんぶふっとぶ・2倍', 'ぜんぶ・5倍', 'ぜんぶ・10倍']),
      eff('shuffle', ['変身', '＋金色', '＋石ころも', 'ぜんぶ1つに集まる', '1つに集まる・点数5倍']),
      eff('slot', ['1回', '2回', '3回＋ルーレット3回', '4回＋ルーレット3回', '5回＋ルーレット5回（5回目はフィーバー確定）']),
    ], 'ow')),
    sec('🔥 連続ルーレット', '<p class="hsub">5秒以内に次が回ると連続。その回数で必ずもらえる</p>', tbl(['連続', 'ごほうび（100%）'], [['3回', '次の動物が金色'], ['5回', 'ラッシュ 3秒'], ['10回', '箱の中ぜんぶ金色'], ['15回', 'フィーバー 9秒 <b>×7</b>'], ['20回', 'メガフィーバー 13秒 <b>×10</b>'], ['25回', 'スペシャルスロット'], ['30回〜', '5回からと同じ順でくり返し']], 'ow')),
    sec('🎰 スロット', tbl(H, [
      ['3つともちがう', pc(diff)],
      ['2つ同じ', pc(pair)],
      ['3つ同じ（ジャックポット）', pc(same)],
    ]), '<p class="hsub">1つのリールの確率（0点のとき）</p>', chips(PF_REEL)),
    sec('⭐ スペシャルスロット', tbl(H, [
      ['3つ同じ（大きい ごほうび）', sameP],
      ['2つ同じ（ふつうの ごほうび）', pairP],
      ['3つともちがう（もう1回）', pc(spDiff) + '<small>/1回</small>'],
    ]), '<p class="hsub">3つ同じ：ラッシュ 10秒／フィーバー 15秒 ×10／ぜんぶ金色</p>'),
    sec('🍀 復活チャンス', '<p class="hsub">箱にいる種類だけで回る</p>', chips(PF_REVIVE)),
  ].join('');
  return [
    sec('🎡 룰렛', roul),
    sec('🎡 한꺼번에 돌 때', '<p class="hsub">같은 결과가 겹쳤을 때 효과</p>', tbl(['결과', '효과'], [
      eff('double', ['점수 5배 (개구리가 생기는 합체부터 10번)', '10배', '15배', '20배', '25배']),
      eff('wipe', ['1종류', '2종류', '3종류 · 점수 2배', '4종류 · 5배', '5종류 · 10배']),
      eff('stone', ['2개', '5개', '금 돌멩이 5개', '금 돌멩이 7개', '돌멩이가 금으로 터짐 + 금 돌멩이 한 줄']),
      eff('quake', ['흔들림', '절반 날아감 · 점수 2배', '전부 날아감 · 2배', '전부 · 5배', '전부 · 10배']),
      eff('shuffle', ['변신', '+ 황금', '+ 돌멩이도', '전부 하나로 모임', '하나로 모임 · 점수 5배']),
      eff('slot', ['1번', '2번', '3번 + 룰렛 3번', '4번 + 룰렛 3번', '5번 + 룰렛 5번 (5번째는 피버 확정)']),
    ], 'ow')),
    sec('🔥 연속 룰렛', '<p class="hsub">5초 안에 다음이 돌면 연속. 그 횟수가 되면 반드시 받아요</p>', tbl(['연속', '보상 (100%)'], [['3번', '다음 동물 황금'], ['5번', '러시 3초'], ['10번', '상자 전부 황금'], ['15번', '피버 9초 <b>×7</b>'], ['20번', '메가 피버 13초 <b>×10</b>'], ['25번', '스페셜 슬롯'], ['30번~', '5번부터 같은 순서로 반복']], 'ow')),
    sec('🎰 슬롯', tbl(H, [
      ['셋 다 다름', pc(diff)],
      ['2개 같음', pc(pair)],
      ['3개 같음 (잭팟)', pc(same)],
    ]), '<p class="hsub">한 칸 확률 (0점일 때)</p>', chips(PF_REEL)),
    sec('⭐ 스페셜 슬롯', tbl(H, [
      ['3개 같음 (큰 보상)', sameP],
      ['2개 같음 (보통 보상)', pairP],
      ['셋 다 다름 (한 번 더)', pc(spDiff) + '<small>/1회</small>'],
    ]), '<p class="hsub">3개 같음: 러시 10초 / 피버 15초 ×10 / 전부 황금</p>'),
    sec('🍀 부활 찬스', '<p class="hsub">상자에 있는 종류로만 돌아요</p>', chips(PF_REVIVE)),
  ].join('');
}

window.PF = {
  controls: PF_CTL,
  roulette: PF_ROULETTE,
  reel: PF_REEL,
  odds: PF_ODDS,
  slotEvery: PF_SLOT_EVERY,
  roulGauge: PF_ROUL_GAUGE,
  roulGrow: PF_ROUL_GROW,
  revive: PF_REVIVE,
  glow: PF_GLOW,
  slotSpin: PF_SLOT_SPIN,
  special: PF_SPECIAL,
  discord: 'nyang030',
  email: "geonuk0806@naver.com",

  ui: {
    ko: {
      htmlLang: "ko",
      brand: "🐱 KO GEONUK",
      visited: "방문",
      allVisited: "여정 완료!",
      resumeBtn: "이력서 바로 보기",
      resumeShort: "이력서",
      backToGame: "← 게임으로 돌아가기",
      print: "인쇄 / PDF 저장",
      close: "닫기",
      title: "KO GEONUK's Portfolio",
      subtitle: "AI(Claude Code)를 활용해 서비스를 만드는 개발자",
      // タイトルの要点3行（[UI Pack のアイコン, 文]）
      keys: [["work", "일본 IT 실무 3년 이상 · 일본어로 업무 가능(JLPT N2)"], ["ai", "요구사항·설계는 직접, 구현은 AI(Claude Code)와 함께"], ["cat", "이 포트폴리오도 AI와 함께 만들었어요"]],
      tagline: "🐾 고양이와 마을을 걸으며 보는 이력서 — 건물 하나하나가 경력의 한 시기예요",
      start: "▶ Space: 이 언어로 선택",
      startT: "▶ 이 언어로 선택", start2T: "▶ 고르기", langPickT: "깃발을 눌러 언어를 골라 주세요 (言語を選べます)",
      start2: "▶ Space: 고르기 · ↑ 언어 다시 고르기",
      hint: "머리 위 화살표를 따라가 보세요",
      langPick: "← → 로 언어를 고르고, Space로 정해요 (言語を選べます)",
      langSign: "언어 변경",
      langToast: "한국어로 바꿨어요",
      allToast: "🎉 모든 장소를 둘러봤어요! 미니맵을 누르거나 Tab 키로 지도를 열면, 원하는 곳으로 순간이동할 수 있어요",
      homeAgain: "귀국",
      fishToast: "🐟 물고기를 찾았어요!",
      fishAll: "🐟 물고기 7마리를 모두 모았어요! 프로필이 열렸어요",
      secretBtn: "🐱 프로필",
      secretTitle: "프로필",
      nextShort: "다음",
      mapNoWay: "아직 걸어서 갈 수 없는 곳이에요. ③ 공항에서 비행기를 타 보세요",
      mapTitleLocked: "마을 지도",
      mapHintLocked: "건물을 누르면 걸어서 가요 (①~⑥을 모두 둘러보면 순간이동) · Esc 닫기",
      mapTitle: "어디로 갈까요?",
      mapHint: "건물을 누르거나 ←→ 로 고르고 Space · Esc 닫기",
      fishLabel: "숨은 물고기 - 마을 곳곳에 숨어 있어요. 모두 모으면 프로필이 열려요",
      secretWay: "🐾 비밀 통로를 찾았어요!",
      board: "✈️ 탑승하기",
      play: "🕹️ 게임하기",
      see: "살펴보기",
      skip: "건너뛰기",
      details: "랭킹·확률",
      mergeNew: "새로 하기",
      mergeNewAsk: "지금 판을 버리고 새로 시작할까요?",
      mergeNewSub: "최고 점수와 순위표 기록은 그대로 남아요",
      ok: "확인",
      cancel: "취소",
      roulNext: "다음 룰렛",
      // タイトルの2段目の看板（はじめる・自動で見てまわる・にゃんの遊び場）と、その説明
      opt: { start: "시작하기", auto: "자동으로 둘러보기", play: "냥이의 놀이터" },
      titleSecret: "마을 어딘가에 놀이터로 가는 비밀 통로가 있어요",
      fishThanks: "숨은 물고기를 모두 찾아 주셔서 감사합니다!",
      magnet: "마법 낚싯대",
      magnetToast: "숨은 물고기가 모두 날아왔어요!",
      reviveTitle: "부활 찬스!",
      reviveYes: "부활!",
      reviveNo: "끝",
      dcCopied: "디스코드 아이디 {id} 복사됨",
      dcFail: "디스코드 아이디 {id}",
      optDesc: { start: "고양이를 직접 움직이며 마을을 둘러봐요", auto: "고양이가 순서대로 안내해요. 설명 창을 닫으면 다음 장소로 가요", play: "미니게임 「냥이의 놀이터」를 바로 시작해요" },
      profLocked: "🐟 숨은 물고기 7마리를 모두 모으면 프로필이 열려요",
      slotLeft: "슬롯까지",
      fever: "피버 타임",
      rush: "러시 타임",
      rushTag: "⚡러시",
      modeCalm: "일반",
      modeDopa: "도파민",
      modeAsk: "모드를 바꿀까요?",
      modeSub: "지금 판은 이 모드에 그대로 저장돼요. 다시 바꾸면 이어서 할 수 있어요",
      calmRank: "일반 랭킹",
      dopaRank: "도파민 랭킹",
      chain: "연속",
      slotSp: "스페셜",
      goldUp: "황금 변신",
      leaveAsk: "놀이터를 나갈까요?",
      leaveSub: "지금 판은 그대로 저장돼요. 다시 들어오면 이어서 할 수 있어요",
      leaveGo: "나가기",
      leaveStay: "계속하기",
      mega: "메가 피버!",
      reviveSub: "고른 동물과 그보다 작은 동물 · 돌멩이가 모두 터져요",
      rank1: "🏆 1등!",
      rankTop3: "🎉 {n}등!",
      spAgain: "한 번 더!",
      jackpot: "잭팟",
      respin: "리스핀!",
      combo: "콤보",
      langBtn: "언어 바꾸기 / 言語を切り替える",
      endAgain: "🎉 엔딩 다시 보기",
      endHome: "🏠 시작 집 설명 보기",
      again: "↻ 다시 하기",
      score: "점수",
      best: "최고",
      flyEnd: "🛬 일본에 도착했어요! ④ 일본 직장 생활부터 둘러보세요",
      bridgeLowerToast: "🌉 강에 다리가 생겼어요! 이제 걸어서 한국과 일본을 오갈 수 있어요",
      bridgeToast: "🌉 위쪽 길에도 다리가 생겼어요! 다리를 건너 한국의 집으로 돌아가 보세요",
      langLocked: "🌉 다리가 생기면 언어를 바꿀 수 있어요",
      flySkip: "Space / 클릭: 건너뛰기",
      mergeName: "냥이의 놀이터",
      lbTitle: "🏆 기록 TOP 10",
      lbTest: "시험용 옵션을 쓴 판은 순위표에 올라가지 않아요",
      lbNote: "※ 기록은 모든 방문자와 함께 보는 순위표에 저장돼요. 연결이 안 될 때는 이 기기에만 저장돼요.",
      lbName: "닉네임 (10자 이내)",
      lbSave: "기록 남기기",
      lbSaved: "기록했어요! 🎉",
      lbEmpty: "아직 기록이 없어요. 첫 기록의 주인공이 되어 주세요!",
      lbRank: "위",
      langHint: "Space: 언어 변경 / 言語切替",
      autoStart: "🤖 자동으로 둘러보기",
      autoBar: "🤖 자동 모드 · 끄기",
      autoStop: "🤖 자동 모드 끄기",
      autoHint: "🤖 자동으로 둘러보는 중 — 키를 누르면 직접 조작으로 바뀌어요",
      autoManual: "직접 조작으로 바꿨어요",
      autoBoard: "✈️ 곧 비행기에 탑승해요",
      autoDone: "🤖 자동 둘러보기를 마쳤어요",
      hardNow: "돌멩이 주의!",
      mergeHelp: "← → / A D: 좌우 이동 · Space: 떨어뜨리기 · 같은 것끼리 합쳐져요 · 합칠수록 룰렛 게이지가 차요 · 15번 합치면 슬롯 · H: 일반/도파민 · M: 소리",
      mergeHelpCalm: "← → / A D: 좌우 이동 · Space: 떨어뜨리기 · 같은 것끼리 합쳐져요 · 1000점마다 · 흰 고양이를 만들 때마다 고양이가 늘어나요 · H: 일반/도파민 · M: 소리",
      mergeOver: "게임 오버",
      mergeNext: "다음",
      gameCenter: "🕹️ 냥이의 놀이터",
      endTitle: "🏠 다시, 한국으로",
      endResume: "이력서 보기",
      endStay: "계속 둘러보기",
    },
    ja: {
      htmlLang: "ja",
      brand: "🐱 KO GEONUK",
      visited: "訪問",
      allVisited: "旅が完了！",
      resumeBtn: "履歴書をすぐ見る",
      resumeShort: "履歴書",
      backToGame: "← ゲームに戻る",
      print: "印刷 / PDF保存",
      close: "閉じる",
      title: "KO GEONUK's Portfolio",
      subtitle: "AI (Claude Code) を活用してサービスをつくる開発者",
      keys: [["work", "日本でIT実務3年以上・日本語で業務可能 (JLPT N2)"], ["ai", "要件整理・設計は自分で、実装はAI (Claude Code) と"], ["cat", "このポートフォリオもAIと一緒に作りました"]],
      tagline: "🐾 ねこと町を歩いて見る履歴書 — 建物のひとつひとつが、経歴の一つの時期です",
      start: "▶ Space：この言語に決める",
      startT: "▶ この言語に決める", start2T: "▶ 選ぶ", langPickT: "旗を押して言語を選んでください（언어 선택）",
      start2: "▶ Space：選ぶ ・ ↑ 言語を選び直す",
      hint: "頭の上の矢印についていきましょう",
      langPick: "← → で言語を選んで、Space で決めます（언어 선택）",
      langSign: "言語を変更",
      langToast: "日本語に切り替えました",
      allToast: "🎉 すべての場所を回りました！ミニマップか Tab キーで地図を開くと、好きな場所へワープできます",
      homeAgain: "帰国",
      fishToast: "🐟 さかなを見つけました！",
      fishAll: "🐟 さかなを7匹すべて集めました！プロフィールが開きました",
      secretBtn: "🐱 プロフィール",
      secretTitle: "プロフィール",
      nextShort: "次",
      mapNoWay: "まだ歩いて行けない場所です。③ 空港から飛行機に乗ってみましょう",
      mapTitleLocked: "町の地図",
      mapHintLocked: "建物を押すと歩いて行きます（①〜⑥を全部見てまわるとワープ） ・ Esc で閉じる",
      mapTitle: "どこへ行きますか？",
      mapHint: "建物を押すか ←→ で選んで Space ・ Esc で閉じる",
      fishLabel: "隠れたさかな - 町のあちこちに隠れています。ぜんぶ集めるとプロフィールが開きます",
      secretWay: "🐾 ひみつの抜け道を見つけました！",
      board: "✈️ 搭乗する",
      play: "🕹️ 遊ぶ",
      see: "調べる",
      skip: "スキップ",
      details: "ランキング・確率",
      mergeNew: "最初から",
      mergeNewAsk: "今の盤面をすてて、最初から始めますか？",
      mergeNewSub: "ベストスコアと順位表の記録は、そのまま残ります",
      ok: "はい",
      cancel: "キャンセル",
      roulNext: "つぎのルーレット",
      opt: { start: "はじめる", auto: "自動で見てまわる", play: "にゃんの遊び場" },
      titleSecret: "町のどこかに、遊び場へつながるひみつの抜け道があります",
      fishThanks: "隠れたさかなを全部見つけてくださり、ありがとうございます！",
      magnet: "まほうの釣りざお",
      magnetToast: "隠れたさかなが全部飛んできました！",
      reviveTitle: "復活チャンス！",
      reviveYes: "復活！",
      reviveNo: "おしまい",
      dcCopied: "Discord ID {id} コピー済み",
      dcFail: "Discord ID {id}",
      optDesc: { start: "ねこを自分で動かして、町を回ります", auto: "ねこが順番に案内します。説明の窓を閉じると、次の場所へ進みます", play: "ミニゲーム「にゃんの遊び場」をすぐ始めます" },
      profLocked: "🐟 隠れたさかなを7匹すべて集めると、プロフィールが開きます",
      slotLeft: "スロットまで",
      fever: "フィーバータイム",
      rush: "ラッシュタイム",
      rushTag: "⚡ラッシュ",
      modeCalm: "ふつう",
      modeDopa: "ドーパミン",
      modeAsk: "モードを切り替えますか？",
      modeSub: "今の盤面は、このモードにそのまま保存されます。もう一度切り替えると、つづきから遊べます",
      calmRank: "ふつうランキング",
      dopaRank: "ドーパミンランキング",
      chain: "連続",
      slotSp: "スペシャル",
      goldUp: "黄金化",
      leaveAsk: "にゃんの遊び場を出ますか？",
      leaveSub: "今の盤面はそのまま保存されます。また入ると続きから遊べます",
      leaveGo: "出る",
      leaveStay: "つづける",
      mega: "メガフィーバー！",
      reviveSub: "当たった生きもの・それより小さい生きもの・石ころがぜんぶ消える",
      rank1: "🏆 1位！",
      rankTop3: "🎉 {n}位！",
      spAgain: "もう1回！",
      jackpot: "ジャックポット",
      respin: "リスピン！",
      combo: "コンボ",
      langBtn: "言語を切り替える / 언어 바꾸기",
      endAgain: "🎉 エンディングをもう一度",
      endHome: "🏠 はじめの家の説明を見る",
      again: "↻ もう一度",
      score: "スコア",
      best: "ベスト",
      flyEnd: "🛬 日本に到着しました！まずは ④ 日本での仕事 へ",
      bridgeLowerToast: "🌉 川に橋がかかりました！歩いて韓国と日本を行き来できます",
      bridgeToast: "🌉 上の道にも橋がかかりました！橋を渡って韓国の家へ帰りましょう",
      langLocked: "🌉 橋がかかると言語を切り替えられます",
      flySkip: "Space / クリック：スキップ",
      mergeName: "にゃんの遊び場",
      lbTitle: "🏆 記録 TOP 10",
      lbTest: "確認用のオプションを使った回は、順位表に載りません",
      lbNote: "※ 記録はみんなで見られる順位表に保存されます。つながらないときは、この端末にだけ保存されます。",
      lbName: "ニックネーム（10文字以内）",
      lbSave: "記録を残す",
      lbSaved: "記録しました！🎉",
      lbEmpty: "まだ記録がありません。最初の記録を残してみませんか？",
      lbRank: "位",
      langHint: "Space: 언어 변경 / 言語切替",
      autoStart: "🤖 自動で見てまわる",
      autoBar: "🤖 自動モード中 ・ 止める",
      autoStop: "🤖 自動モードをやめる",
      autoHint: "🤖 自動で案内中 — キーを押すと手動に切り替わります",
      autoManual: "手動操作に切り替えました",
      autoBoard: "✈️ まもなく飛行機に搭乗します",
      autoDone: "🤖 自動での案内が終わりました",
      hardNow: "石ころ注意！",
      mergeHelp: "← → / A D：左右に移動 ・ Space：落とす ・ 同じもの同士がくっつくと進化 ・ 合体するとルーレットのゲージがたまる ・ 15回合体でスロット ・ H：ふつう/ドーパミン ・ M：音",
      mergeHelpCalm: "← → / A D：左右に移動 ・ Space：落とす ・ 同じもの同士がくっつくと進化 ・ 1000点ごと・白ねこを作るたびにねこがふえる ・ H：ふつう/ドーパミン ・ M：音",
      mergeOver: "ゲームオーバー",
      mergeNext: "つぎ",
      gameCenter: "🕹️ にゃんの遊び場",
      endTitle: "🏠 ふたたび、韓国へ",
      endResume: "履歴書を見る",
      endStay: "もう少し歩く",
    },
  },

  locations: [
    {
      id: 'home', n: 1, kind: 'home', x: 14, y: 7, w: 5, h: 4, spot: [16,11], scene: 'home',
      name: {ko: "시작 집", ja: "はじめの家"}, period: {ko: "소개", ja: "自己紹介"},
      body: {
        ko: `<p class="lead">안녕하세요! 고건욱입니다.</p>
<p><b>AI(Claude Code)를 활용해 서비스를 만드는 개발자</b>입니다. 일본에서 3년 이상 개발 실무를 했고, 최근 1년 3개월은 AI를 개발에 적극 활용해 왔습니다.</p>
<ul><li>요구사항 정리와 설계 판단은 제가 하고, 구현은 AI와 함께 진행합니다</li>
<li>AI가 만든 결과는 직접 실행하고 테스트해, 동작을 확인한 뒤 반영합니다</li>
<li>한국어는 모국어, 일본어는 비즈니스 레벨입니다</li></ul>
<h4>시간에 맞춰 골라 보세요</h4>
<ul class="ways"><li><b>🐾 천천히 보고 싶다면</b>고양이를 직접 움직이며 마을을 둘러보세요</li>
<li><b>🤖 시간이 없다면</b><kbd>Q</kbd> 키를 누르거나, 이 창을 닫고 왼쪽 아래 「자동으로 둘러보기」 버튼을 누르면 고양이가 순서대로 안내해요. 설명 창을 닫으면 다음 장소로 가요</li>
<li><b>가장 빠르게 보고 싶다면</b><kbd>R</kbd> 키나 오른쪽 위 「이력서 바로 보기」를 누르세요</li></ul>
<h4>둘러보는 방법</h4>
<ul><li>이 마을은 <b>걸으며 보는 이력서</b>예요. 건물 하나하나가 경력의 한 시기이고, 건물 위에 이름과 기간이 적혀 있어요</li>
<li>건물 이름표의 <b>번호(①~⑥)</b>와 고양이 머리 위의 <b>화살표</b>를 따라가면 경력 순서대로 볼 수 있어요</li>
<li>한국: ① 집 → ② 첫 직장 → ③ 공항에서 비행기를 타고 일본으로</li>
<li>일본: ④ 일본 직장 생활 → ⑤ AI 연구소 → ⑥ 프리랜서 (같은 시기에 참여한 두 서비스)</li>
<li>비행기로 일본에 건너가면 강에 다리가 생겨, 걸어서 오갈 수 있어요. ④⑤⑥을 모두 둘러보면 위쪽 길에도 다리가 생기고, 이 집으로 돌아오면 이야기의 끝이 기다려요</li>
<li>언어는 처음 화면에서 고르고, 그 뒤에도 <kbd>E</kbd> 키나 위쪽 바의 「한/日」 버튼으로 언제든 바꿀 수 있어요</li>
<li>숨은 물고기 7마리를 모으면 <b>프로필</b>이 열려요 (<kbd>F</kbd> 키). 마을 구석 어딘가에는 직접 만든 미니게임도 숨어 있어요</li></ul>
<h4>조작 방법</h4>
${PF_CTL('ko')}
<ul><li>마우스: 건물을 누르면 걸어가서 살펴보고, 땅을 누르면 그곳으로 걸어가요</li>
<li>휴대폰: 화면을 누르고 끌어서 이동 (끝까지 밀면 달리기), 건물 앞에서 터치: 살펴보기, ⚡: 대시</li></ul>`,
        ja: `<p class="lead">はじめまして！高 建旭（コ・ゴヌク）です。</p>
<p><b>AI（Claude Code）を活用してサービスをつくる開発者</b>です。日本で3年以上開発の実務に携わり、直近の1年3か月は、AIを開発に積極的に活用してきました。</p>
<ul><li>要件の整理と設計の判断は自分で行い、実装はAIと一緒に進めます</li>
<li>AIがつくったものは自分で動かしてテストし、動作を確かめてから反映します</li>
<li>韓国語はネイティブ、日本語はビジネスレベルです</li></ul>
<h4>時間に合わせて選んでください</h4>
<ul class="ways"><li><b>🐾 ゆっくり見たい方は</b>ねこを自分で動かして、町を回ってみてください</li>
<li><b>🤖 時間がない方は</b><kbd>Q</kbd> キーを押すか、この窓を閉じて左下の「自動で見てまわる」ボタンを押すと、ねこが順番に案内します。説明の窓を閉じると、次の場所へ進みます</li>
<li><b>いちばん早く見たい方は</b><kbd>R</kbd> キーか右上の「履歴書をすぐ見る」を押してください</li></ul>
<h4>回り方</h4>
<ul><li>この町は<b>歩いて見る履歴書</b>です。建物のひとつひとつが経歴の一つの時期で、建物の上に名前と期間が書いてあります</li>
<li>建物の名札の<b>番号（①〜⑥）</b>と、ねこの頭の上の<b>矢印</b>についていくと、経歴を順番にたどれます</li>
<li>韓国：① 家 → ② はじめての職場 → ③ 空港から飛行機で日本へ</li>
<li>日本：④ 日本での仕事 → ⑤ AIラボ → ⑥ フリーランス（同じ時期に参画した2つのサービス）</li>
<li>飛行機で日本へ渡ると川に橋がかかり、歩いて行き来できます。④⑤⑥をすべて回ると上の道にも橋がかかり、この家へ戻ると物語の結末が待っています</li>
<li>言語は最初の画面で選び、そのあとも <kbd>E</kbd> キーか上のバーの「한/日」ボタンでいつでも切り替えられます</li>
<li>隠れたさかなを7匹集めると<b>プロフィール</b>が開きます（<kbd>F</kbd> キー）。町のすみには、手づくりのミニゲームも隠れています</li></ul>
<h4>操作方法</h4>
${PF_CTL('ja')}
<ul><li>マウス：建物を押すと歩いて行って調べ、地面を押すとそこへ歩きます</li>
<li>スマートフォン：画面を押したままドラッグで移動（最後まで倒すと走る）、建物の前でタップ：調べる、⚡：ダッシュ</li></ul>`,
      },
    },
    {
      id: 'factory', n: 2, kind: 'factory', x: 2, y: 7, w: 7, h: 4, spot: [5,11], scene: 'factory',
      name: {ko: "첫 직장", ja: "はじめての職場"}, period: {ko: "2019.10–2020.12", ja: "2019.10–2020.12"},
      body: {
        ko: `<p class="lead">설비 모니터링 화면을 만드는 그래픽 엔지니어로 첫 커리어를 시작했습니다.</p>
<p class="meta">2019.10 ~ 2020.12 · 그래픽 엔지니어 (정규직, 한국) · DCS(설비 제어 시스템) 모니터링 화면</p>
<h4>담당 업무</h4>
<ul><li>DCS(설비 제어 시스템)의 모니터링 화면 제작 담당</li>
<li>복잡한 설비 설계도를 알기 쉽게 정리해, 현장 작업자가 한 화면에서 설비 상태와 이상을 파악할 수 있는 화면을 제작</li>
<li>필요할 때는 고객 현장을 직접 방문해, 담당자와 소통하며 요구를 화면에 반영</li>
<li>작업 중 HTML·CSS를 접하고 화면을 직접 고쳐 보면서, 코드에 관심을 갖게 됨</li></ul>
<div class="go"><h4>배운 점</h4>
<p>고객과 직접 소통하며, 요구를 정확히 듣고 확인하는 커뮤니케이션의 중요성을 배웠습니다. 또 직접 고친 코드가 바로 화면에 반영되는 재미를 알게 되어, 개발자의 길을 걷기로 결심했습니다.</p></div>`,
        ja: `<p class="lead">設備の監視画面をつくるグラフィックエンジニアとして、最初のキャリアを始めました。</p>
<p class="meta">2019.10〜2020.12 ・ グラフィックエンジニア（正社員、韓国）・ DCS（設備の制御システム）の監視画面</p>
<h4>担当業務</h4>
<ul><li>DCS（設備の制御システム）の監視画面の作成を担当</li>
<li>複雑な設備の設計図を分かりやすく整理し、現場の方が一つの画面で設備の状態や異常を把握できる画面を作成</li>
<li>必要に応じてお客様の現場を訪問し、ご担当者とやり取りしながら、ご要望を画面に反映</li>
<li>作業の中でHTML・CSSに触れ、画面を自分で直してみるうちに、コードに興味を持つきっかけに</li></ul>
<div class="go"><h4>学んだこと</h4>
<p>お客様と直接やり取りする中で、ご要望を正確に聞き取り、確かめるコミュニケーションの大切さを学びました。また、自分で直したコードがすぐ画面に反映される面白さを知り、開発者の道を歩むと決めました。</p></div>`,
      },
    },
    {
      id: 'airport', n: 3, kind: 'airport', x: 13, y: 20, w: 7, h: 4, spot: [16,24], scene: 'plane', fly: true,
      name: {ko: "공항", ja: "空港"}, period: {ko: "2023.05 출국", ja: "2023.05 来日"},
      body: {
        ko: `<p class="lead go">일본에서 개발자로 일하기 위해 바다를 건넜습니다.</p>
<p class="meta go">2022.01 ~ 2023.05 · 진로 전환과 일본 취업 준비</p>
<ul><li>일본 IT 취업 연수를 받고 2023.05 일본으로 이주</li>
<li class="go">2023.08　일본에서 개발자로 일을 시작</li></ul>
<p class="go">아래 「탑승하기」나 Space를 누르면 비행기를 타고 일본으로 건너가요.</p>`,
        ja: `<p class="lead go">日本で開発者として働くため、海を渡りました。</p>
<p class="meta go">2022.01〜2023.05 ・ 進路の転換と日本就職の準備</p>
<ul><li>日本でのIT就職に向けた研修を受け、2023.05に来日</li>
<li class="go">2023.08　日本で開発者として働き始める</li></ul>
<p class="go">下の「搭乗する」か Space を押すと、飛行機で日本へ渡ります。</p>`,
      },
    },
    {
      id: 'tokyo', n: 4, kind: 'shops', x: 26, y: 20, w: 7, h: 4, spot: [29,24], scene: 'tokyo',
      name: {ko: "일본 직장 생활", ja: "日本での仕事"}, period: {ko: "2023.08 ~ 2026.09", ja: "2023.08〜2026.09"},
      body: {
        ko: `<p class="lead">일본에서 두 곳의 회사를 거치며, 여러 프로젝트에서 개발 실무 경험을 쌓았습니다.</p>
<p class="meta">2023.08 ~ 10, 2024.01 ~ 2026.09 · 개발·테스트·일부 설계 · Java, Spring, Vue.js, Ruby on Rails, Excel VBA, Python, TypeScript, Databricks (조사)</p>
<h4>업무위탁 계약 · 외주 (2023.08 ~ 10)</h4>
<ul><li><b>건설업 웹 시스템 개발</b> (Ruby on Rails, MySQL)　일본에서의 첫 프로젝트로, 웹 시스템의 기능 개발을 담당</li></ul>
<h4>IT 기업 정규직 · SES: 고객사 프로젝트에 참여하는 형태 (2024.01 ~ 2026.09)</h4>
<ul class="timeline">
<li><b>2024.02 ~ 07</b>　자사 판매관리 시스템 구축 (Java, Spring Boot, Vue.js, MySQL)</li>
<li><b>2024.08 ~ 2025.03</b>　데이터 작성 툴 개발 (Excel VBA·Python, MySQL)과 데이터 플랫폼 조사 (Databricks)</li>
<li><b>2025.04 ~ 09</b>　제약 업계의 기존 시스템을 Java로 전환하는 프로젝트에서 Spring Batch 배치 처리 개발 (SQL Server, 15명 팀)</li>
<li><b>2025.10 ~ 2026.09</b>　대형 종합상사 그룹의 사내 AI 챗봇에서 기능 추가와 유지보수를 담당 (상세 설계부터 운영까지, 7명 팀, Python·TypeScript)</li>
</ul>
<h4>AI를 쓰기 시작한 프로젝트</h4>
<ul><li>AI 챗봇 프로젝트에서 개발에 Claude·GitHub Copilot을 쓰기 시작했고, 이때부터 AI를 개발에 적극 활용하게 되었습니다<span class="go"> → ⑤ AI 연구소</span></li>
<li>챗봇 도입 후 헬프데스크 문의가 줄었다는 현장의 의견이 있었습니다</li></ul>
<div class="go"><h4>배운 점</h4>
<p>언어와 도구가 다른 여러 현장을 거치며, 새 기술을 빨리 익혀 팀의 일정 안에서 맡은 일을 끝내는 방법을 배웠습니다. 이후 2026.10부터 12월까지는 프리랜서로 서비스를 개발했습니다 → ⑥ 프리랜서</p></div>`,
        ja: `<p class="lead">日本で2つの会社を経験し、いくつものプロジェクトで開発の実務経験を積みました。</p>
<p class="meta">2023.08〜10、2024.01〜2026.09 ・ 開発・テスト・一部設計 ・ Java、Spring、Vue.js、Ruby on Rails、Excel VBA、Python、TypeScript、Databricks（調査）</p>
<h4>業務委託（2023.08〜10）</h4>
<ul><li><b>建設業向けWebシステムの開発</b>（Ruby on Rails、MySQL）　日本で最初のプロジェクトとして、Webシステムの機能開発を担当</li></ul>
<h4>IT企業の正社員・SES（2024.01〜2026.09）</h4>
<ul class="timeline">
<li><b>2024.02〜07</b>　自社販売管理システムの構築（Java、Spring Boot、Vue.js、MySQL）</li>
<li><b>2024.08〜2025.03</b>　データ作成ツールの開発（Excel VBA・Python、MySQL）と、データ基盤の調査（Databricks）</li>
<li><b>2025.04〜09</b>　製薬業界の既存システムをJavaへ移行するプロジェクトで、Spring Batchのバッチ処理を開発（SQL Server、15名のチーム）</li>
<li><b>2025.10〜2026.09</b>　大手総合商社グループの社内AIチャットボットで、機能追加と保守を担当（詳細設計から運用まで、7名のチーム、Python・TypeScript）</li>
</ul>
<h4>AIを使い始めたプロジェクト</h4>
<ul><li>AIチャットボットのプロジェクトで、開発にClaude・GitHub Copilotを使い始め、ここからAIを開発に積極的に活用するようになりました<span class="go"> → ⑤ AIラボ</span></li>
<li>チャットボットの導入後、ヘルプデスクへの問い合わせが減ったという声が現場からありました</li></ul>
<div class="go"><h4>学んだこと</h4>
<p>言語やツールの違う現場をいくつも経験し、新しい技術を素早く身につけて、チームの日程の中で担当を終わらせる進め方を学びました。その後、2026.10から12月まではフリーランスとしてサービスを開発しました → ⑥ フリーランス</p></div>`,
      },
    },
    {
      id: 'ai', n: 5, kind: 'lab', x: 43, y: 20, w: 5, h: 4, spot: [45,24], scene: 'ai',
      name: {ko: "AI 연구소", ja: "AIラボ"}, period: {ko: "AI 활용 2025.10~", ja: "AI活用 2025.10〜"},
      body: {
        ko: `<p class="lead">제 가장 큰 강점은 <b>AI를 활용해, 실제로 동작하는 서비스를 끝까지 만들어 내는 것</b>입니다.</p>
<p class="meta">2025.10 ~ 현재 · AI를 활용한 개발 · Claude Code, Claude, GitHub Copilot</p>
<div class="go"><h4>AI를 활용하게 된 계기</h4>
<ul><li><b>2025.10 사내 AI 챗봇 프로젝트</b>: AI 챗봇의 기능을 개발하면서, 개발 도구로도 Claude·GitHub Copilot을 쓰기 시작했습니다</li>
<li>요구사항만 분명하면 AI와 함께 훨씬 빠르게 만들 수 있다는 것을 체감했습니다</li>
<li>2026.10부터는 프리랜서로 일하며, Claude Code를 중심으로 웹·백엔드 개발을 진행했습니다</li></ul></div>
<h4>AI와 일하는 방식</h4>
<ol><li><b>요구사항 정리</b>: 무엇을 만들지, 완료 조건이 무엇인지 먼저 정합니다</li>
<li><b>설계 판단</b>: 구조와 기술 선택은 제가 판단하고, AI에게 구체적으로 지시합니다</li>
<li><b>확인·검증</b>: AI가 만든 결과를 직접 실행하고 테스트해서 동작을 확인합니다</li>
<li><b>리뷰 대응</b>: PR을 작성하고 리뷰 지적 사항을 반영합니다</li></ol>
<div class="go"><h4>또 하나의 강점 - 소통</h4>
<p>AI 시대의 개발은 <b>무엇을 만들지 정확하게 정의하는 일</b>에서 시작된다고 생각합니다. 그래서 기술만큼이나 소통을 중요하게 여깁니다.</p>
<ul><li>모호한 요구는 질문으로 구체화해, 모두가 같은 결과물을 떠올릴 수 있도록 요구사항을 정리합니다</li>
<li>AI에게도 사람에게도 목적·범위·완료 조건을 분명하게 전달합니다</li>
<li>관계자와 우선순위를 맞추고, 판단의 근거를 알기 쉽게 설명합니다</li>
<li>한국어와 일본어로 양쪽의 의도를 정확히 전달하고 조율할 수 있습니다</li></ul>
<h4>이 포트폴리오를 만든 과정</h4>
<p>이 게임도 Claude Code와 함께 만들었습니다. <b>AI가 만든 것을 그대로 쓰지 않고, 직접 판단하고 다듬어 완성했습니다.</b></p>
<ol><li><b>요구사항 정리</b>: 「걸으며 보는 이력서」처럼 하고 싶은 것을 말로 정리했습니다</li>
<li><b>AI에 지시해 구현</b>: 범위와 완료 조건을 정해 Claude Code에 구현을 맡겼습니다</li>
<li><b>화면으로 확인·피드백</b>: 직접 플레이하며 그림체·크기·조작감 등을 여러 차례 고쳤습니다</li>
<li><b>라이선스 확인</b>: 무료 에셋의 이용 조건을 확인하고 출처를 표기했습니다</li>
<li><b>테스트·공개</b>: 자동 스크린샷으로 화면을 확인한 뒤 공개했습니다</li></ol>
<h4>새로운 환경에서도</h4>
<p>일본에서 언어와 도구가 다른 여러 프로젝트를 거쳤고, AI를 활용해 짧은 기간에 웹과 백엔드 기능을 완성해 왔습니다. 새로운 기술도 AI와 함께 빠르게 익혀 결과로 연결합니다.</p></div>
<h4>개인적인 관심사</h4>
<p>일은 웹·AI 개발을 중심으로 이어 가고 싶습니다. 개인적으로는 드론에 관심이 많아, 언젠가 나만의 드론을 직접 만들어 보는 것이 목표입니다.</p>`,
        ja: `<p class="lead">一番の強みは、<b>AIを活用して、実際に動くサービスを最後までつくり切ること</b>です。</p>
<p class="meta">2025.10〜現在 ・ AIを活用した開発 ・ Claude Code、Claude、GitHub Copilot</p>
<div class="go"><h4>AIを活用するようになったきっかけ</h4>
<ul><li><b>2025.10 社内AIチャットボットのプロジェクト</b>：AIチャットボットの機能を開発しながら、開発の道具としてもClaude・GitHub Copilotを使い始めました</li>
<li>要件さえはっきりしていれば、AIと一緒にずっと速くつくれることを実感しました</li>
<li>2026.10からのフリーランスの開発では、Claude Codeを中心に、Web・バックエンドの開発を進めました</li></ul></div>
<h4>AIとの開発の進め方</h4>
<ol><li><b>要件整理</b>：何をつくるか、完了条件は何かを先に決めます</li>
<li><b>設計判断</b>：構成や技術選定は自分で判断し、AIに具体的に指示します</li>
<li><b>確認・検証</b>：AIがつくったものを自分で動かし、テストして動作を確かめます</li>
<li><b>レビュー対応</b>：PRを作成し、レビューの指摘を反映します</li></ol>
<div class="go"><h4>もう一つの強み - コミュニケーション</h4>
<p>AIの時代の開発は、<b>「何をつくるのか」を正確に定義すること</b>から始まると考えています。そのため、技術と同じくらいコミュニケーションを大切にしています。</p>
<ul><li>曖昧なご要望は質問を重ねて具体化し、関係者全員が同じ完成像を描ける要件に整理します</li>
<li>AIに対しても人に対しても、目的・範囲・完了条件を明確に伝えます</li>
<li>関係者と優先順位をすり合わせ、判断の根拠を分かりやすくご説明します</li>
<li>韓国語と日本語の両方で、双方の意図を正確につなぐ調整ができます</li></ul>
<h4>このポートフォリオをつくった過程</h4>
<p>このゲームもClaude Codeと一緒につくりました。<b>AIがつくったものをそのまま使わず、自分で判断して磨き上げ、完成させました。</b></p>
<ol><li><b>要件整理</b>：「歩いて見る履歴書」のように、やりたいことを言葉で整理しました</li>
<li><b>AIに指示して実装</b>：範囲と完了条件を決めて、Claude Codeに実装を任せました</li>
<li><b>画面で確認・フィードバック</b>：自分で遊びながら、絵柄・大きさ・操作感などを何度も直しました</li>
<li><b>ライセンス確認</b>：無料素材の利用条件を確かめ、出典を明記しました</li>
<li><b>テスト・公開</b>：自動スクリーンショットで画面を確認してから公開しました</li></ol>
<h4>新しい環境でも</h4>
<p>日本で言語やツールの違うプロジェクトをいくつも経験し、AIを活用して短期間でWebとバックエンドの機能を仕上げてきました。新しい技術もAIと一緒に素早く身につけ、成果につなげます。</p></div>
<h4>個人的に興味のあること</h4>
<p>仕事では、これからもWeb・AIの開発を中心に続けていきたいと考えています。個人的にはドローンに興味があり、いつか自分だけのドローンをつくるのが目標です。</p>`,
      },
    },
    {
      id: 'travel', n: 6, kind: 'office', x: 38, y: 7, w: 8, h: 4, spot: [42,11], scene: 'travel',
      sub: {ko: "AI를 활용해 두 서비스에 참여", ja: "AIを活用して2つのサービスに参画"},
      name: {ko: "프리랜서", ja: "フリーランス"}, period: {ko: "2026.10–12", ja: "2026.10–12"},
      body: {
        ko: `<p class="lead">프리랜서로, AI(Claude Code)를 활용해 여행 예약 플랫폼의 개발과 관리 시스템의 유지보수에 참여했습니다.</p>
<p class="meta">2026.10 ~ 2026.12 · 프리랜서(업무위탁), 소규모 팀에서 기능 단위 담당 · Claude Code</p>
<h4>여행 예약 플랫폼 (화면·API)</h4>
<p class="meta">Next.js(React), TypeScript, Tailwind CSS, Python(FastAPI), PostgreSQL, Docker</p>
<p>이미 있던 플랫폼에 새 기능을 더하고, 기존 기능을 넓히고, 속도를 개선했습니다.</p>
<ul><li><b>속도 개선</b>: 상품 수가 많은 환경에서 느린 구간을 측정해 하나씩 개선. 검색이 겹칠 때의 목록 대기 시간과 지도 화면의 표시 시간을 크게 단축</li>
<li><b>다국어와 AI 번역</b>: 한국어·중국어 번체를 더해 지원 언어를 확장 (next-intl). 상품 설명·리뷰·문의를 생성 AI(Amazon Bedrock)로 번역하고, 사람이 수정한 문장은 덮어쓰지 않고 유지</li>
<li><b>파트너용 포털</b>: 사업자가 상품을 직접 등록하고 예약·월별 정산까지 관리하는 기능과, 외부 액티비티 예약 시스템 연동</li>
<li><b>예약 가능한 플랜만 표시</b>: 실제로 예약할 수 있는지 먼저 확인해, 누른 뒤에 「예약 불가」가 나오는 일을 줄임</li>
<li><b>예약 이후 처리</b>: 예약 전 질문 입력, 결제 후 자동 확정, 고객·관리자 취소와 환불, 예약 문의</li>
<li><b>재방문 기능 확장</b>: 기존 가챠·포인트 기능을 개편하고 출석·매일 룰렛·쿠폰·배지를 추가</li>
<li><b>탐색 화면</b>: 검색 결과 화면 개편, 지도 검색, 영상으로 숙소 찾기, 본 숙소에 맞춘 홈 추천</li></ul>
<h4>카트 체험 관리 시스템 (유지보수)</h4>
<p class="meta">Next.js(React), TypeScript, Tailwind CSS</p>
<ul><li>이미 있던 관리 시스템의 유지보수에 참여해, 예약·투어·재고·설정 화면을 수정하고 쓰기 편하게 개선</li></ul>
<div class="go"><h4>배운 점</h4>
<p>두 서비스를 오가며, AI에게 맡길 부분과 직접 판단할 부분을 나누고, 결과는 직접 실행·테스트해 확인하면서 짧은 기간 안에 기능을 끝까지 완성하는 흐름을 익혔습니다.</p>
<div class="tags"><span>Next.js</span><span>TypeScript</span><span>Python (FastAPI)</span><span>PostgreSQL</span><span>Docker</span><span>Amazon Bedrock</span><span>Claude Code</span></div></div>`,
        ja: `<p class="lead">フリーランスとして、AI（Claude Code）を活用し、旅行予約プラットフォームの開発と、管理システムの保守に参画しました。</p>
<p class="meta">2026.10〜2026.12 ・ フリーランス（業務委託）、小規模なチームで機能単位を担当 ・ Claude Code</p>
<h4>旅行予約プラットフォーム（画面・API）</h4>
<p class="meta">Next.js（React）、TypeScript、Tailwind CSS、Python（FastAPI）、PostgreSQL、Docker</p>
<p>すでにあったプラットフォームに新しい機能を加え、既存の機能を広げ、速度を改善しました。</p>
<ul><li><b>速度の改善</b>：商品数の多い環境で、遅い区間を測って一つずつ改善。検索が重なったときの一覧の待ち時間と、地図画面の表示時間を大きく短縮</li>
<li><b>多言語対応とAI翻訳</b>：韓国語・中国語（繁体字）を加えて対応言語を拡張（next-intl）。商品説明・レビュー・問い合わせを生成AI（Amazon Bedrock）で翻訳し、人が直した文章は上書きせずに保持</li>
<li><b>パートナー向けポータル</b>：事業者が商品を自分で登録し、予約・月ごとの精算まで管理できる機能と、外部のアクティビティ予約システムとの連携</li>
<li><b>予約できるプランだけを表示</b>：実際に予約できるかを先に確かめ、押したあとに「予約不可」になるケースを削減</li>
<li><b>予約後の処理</b>：予約前の質問の入力、決済後の自動確定、お客様・管理者による取消と返金、予約の問い合わせ</li>
<li><b>再訪の仕組みの拡張</b>：既存のガチャ・ポイント機能を作り直し、ログインボーナス・毎日のルーレット・クーポン・バッジを追加</li>
<li><b>検索・閲覧画面</b>：検索結果の画面の刷新、地図検索、動画で宿を探す機能、閲覧した宿に応じたホーム画面のおすすめ表示</li></ul>
<h4>カート走行体験の管理システム（保守）</h4>
<p class="meta">Next.js（React）、TypeScript、Tailwind CSS</p>
<ul><li>既存の管理システムの保守に参加し、予約・ツアー・在庫・設定の画面を修正して、使いやすく改善</li></ul>
<div class="go"><h4>学んだこと</h4>
<p>2つのサービスを行き来しながら、AIに任せる部分と自分で判断する部分を分け、結果は自分で動かしてテストして確かめ、短い期間で機能を最後まで仕上げる進め方を身につけました。</p>
<div class="tags"><span>Next.js</span><span>TypeScript</span><span>Python (FastAPI)</span><span>PostgreSQL</span><span>Docker</span><span>Amazon Bedrock</span><span>Claude Code</span></div></div>`,
      },
    },
    {
      id: 'arcade', n: 0, kind: 'arcade', x: 27, y: 3, w: 5, h: 4, spot: [29,7], scene: 'arcade', game: 'merge',
      name: {ko: "냥이의 놀이터", ja: "にゃんの遊び場"},
      body: { ko: PF_ODDS('ko'), ja: PF_ODDS('ja') },
    },
    {
      id: 'calendar', n: 0, kind: 'calendar', x: 33, y: 3, w: 4, h: 4, spot: [35,7], scene: 'calendar',
      link: 'https://kr-jp-calendar.pages.dev', linkLabel: {ko: "달력 열기", ja: "カレンダーを開く"},
      name: {ko: "한일 달력", ja: "日韓カレンダー"}, period: {ko: "직접 만든 무료 웹앱", ja: "自作の無料Webアプリ"},
      body: {
        ko: `<p class="lead">한국과 일본의 쉬는 날을 한눈에 보는 달력을 만들었습니다.</p>
<p class="meta">2026.10 ~ · 개인 프로젝트 · HTML, CSS, JavaScript</p>
<ul><li>제가 쓰려고 만든 달력을 누구나 쓸 수 있게 고쳐 무료로 공개</li>
<li>두 나라의 날씨와 환율도 함께 표시, 한국어·일본어 지원</li>
<li>공휴일 자료를 매주 자동으로 확인하고, 사용자 의견을 받으며 운영</li></ul>`,
        ja: `<p class="lead">韓国と日本の休みがひと目でわかるカレンダーをつくりました。</p>
<p class="meta">2026.10〜 ・ 個人プロジェクト ・ HTML、CSS、JavaScript</p>
<ul><li>自分用につくったカレンダーを、誰でも使えるように直して無料で公開</li>
<li>両国の天気と為替も表示、韓国語・日本語に対応</li>
<li>祝日のデータを毎週自動で確認し、利用者のご意見を受けながら運営</li></ul>`,
      },
    },
    {
      id: 'skills', n: 0, kind: 'board', x: 31, y: 9, w: 3, h: 2, spot: [32,11], scene: 'skills',
      name: {ko: "기술 게시판", ja: "スキル掲示板"},
      body: {
        ko: `<div class="skill"><b>AI</b><div class="tags hot"><span>Claude Code</span><span>Claude</span><span>GitHub Copilot</span><span>Amazon Bedrock</span></div></div>
<div class="skill"><b>프론트엔드</b><div class="tags"><span>Next.js</span><span>React</span><span>TypeScript</span><span>Vue.js</span><span>JavaScript</span><span>HTML·CSS</span><span>Tailwind CSS</span><span>next-intl</span></div></div>
<div class="skill"><b>백엔드</b><div class="tags"><span>Python (FastAPI)</span><span>Java (Spring Boot·Batch)</span><span>Ruby on Rails</span><span>Excel VBA</span></div></div>
<div class="skill"><b>DB·인프라</b><div class="tags"><span>PostgreSQL</span><span>MySQL</span><span>SQL Server</span><span>Docker</span><span>Git·GitHub</span><span>Databricks (조사)</span></div></div>
<div class="skill"><b>언어</b><div class="tags"><span>한국어 (모국어)</span><span>일본어 (JLPT N2 · 일본 실무 3년 이상)</span></div></div>
<div class="skill"><b>전공</b><div class="tags"><span>메카트로닉스공학</span></div></div>`,
        ja: `<div class="skill"><b>AI</b><div class="tags hot"><span>Claude Code</span><span>Claude</span><span>GitHub Copilot</span><span>Amazon Bedrock</span></div></div>
<div class="skill"><b>フロントエンド</b><div class="tags"><span>Next.js</span><span>React</span><span>TypeScript</span><span>Vue.js</span><span>JavaScript</span><span>HTML・CSS</span><span>Tailwind CSS</span><span>next-intl</span></div></div>
<div class="skill"><b>バックエンド</b><div class="tags"><span>Python (FastAPI)</span><span>Java (Spring Boot・Batch)</span><span>Ruby on Rails</span><span>Excel VBA</span></div></div>
<div class="skill"><b>DB・インフラ</b><div class="tags"><span>PostgreSQL</span><span>MySQL</span><span>SQL Server</span><span>Docker</span><span>Git・GitHub</span><span>Databricks（調査）</span></div></div>
<div class="skill"><b>言語</b><div class="tags"><span>韓国語（ネイティブ）</span><span>日本語（JLPT N2・日本での実務3年以上）</span></div></div>
<div class="skill"><b>専攻</b><div class="tags"><span>メカトロニクス工学</span></div></div>`,
      },
    },
  ],

  // 隠れたさかな（タイル座標）。7匹そろうとプロフィールが開く。
  fish: [[1, 1], [12, 3], [19, 17], [48, 1], [1, 31], [38, 29], [48, 31]],

  // プロフィール（さかな7匹で開く）
  secret: {
    ko: `<p class="lead inset">숨은 물고기를 모두 찾아 주셔서 감사합니다!</p>
<ul class="facts">
<li><b>관심사</b><span>드론 - 나만의 드론을 직접 만드는 것이 목표예요</span></li>
<li><b>해 보고 싶은 것</b><span>드론 개발, 게임 개발</span></li>
<li><b>전공</b><span>메카트로닉스공학</span></li>
<li><b>일본 생활</b><span>2023.05 ~ 2026.12</span></li>
<li><b>고양이</b><span>이 포트폴리오의 주인공이에요</span></li>
<li><b>취미 ①</b><span>걷기 - 오래 걸으며 머리를 식혀요</span></li>
<li><b>취미 ②</b><span class="dcrow">게임 - Apex Legends <button type="button" class="dcbtn">같이하실 분!</button></span></li>
<li><b>좋아하는 음식</b><span>고기 - 저기압일 땐 고기 앞으로</span></li>
</ul>
<p class="motto">나의 원동력　<b>「맛있는 한 끼를 위해, 오늘도 열심히!」</b></p>`,
    ja: `<p class="lead inset">隠れたさかなを全部見つけてくださり、ありがとうございます！</p>
<ul class="facts">
<li><b>興味</b><span>ドローン - 自分だけのドローンをつくるのが目標です</span></li>
<li><b>挑戦してみたいこと</b><span>ドローン開発、ゲーム開発</span></li>
<li><b>専攻</b><span>メカトロニクス工学</span></li>
<li><b>日本での生活</b><span>2023.05〜2026.12</span></li>
<li><b>ねこ</b><span>このポートフォリオの主人公です</span></li>
<li><b>趣味①</b><span>散歩 - 長く歩いて頭をすっきりさせます</span></li>
<li><b>趣味②</b><span class="dcrow">ゲーム - Apex Legends <button type="button" class="dcbtn">一緒に遊びませんか？</button></span></li>
<li><b>好きな食べ物</b><span>お肉 - 「どこいく？」と聞かれたら「にく！」</span></li>
</ul>
<p class="motto">わたしの原動力　<b>「おいしいご飯のために、今日もがんばる！」</b></p>`,
  },

  // 帰国（エンディング）
  ending: {
    ko: `<p class="lead">2026년 12월, 일본에서의 3년 7개월을 마치고 한국으로 돌아왔습니다.</p>
<p>첫 직장에서 HTML·CSS를 만지며 코드의 재미를 알게 되었고, 바다를 건너 일본에서 개발자가 되었고, AI를 활용해 서비스를 끝까지 만들어 내는 힘을 길렀습니다.</p>
<p>이제 한국에서, 그 경험을 다음 팀과 함께 이어 가고 싶습니다.</p>
<p class="mail"><a href="mailto:geonuk0806@naver.com">geonuk0806@naver.com</a></p>
<p>끝까지 함께해 주셔서 감사합니다!</p>`,
    ja: `<p class="lead">2026年12月、日本での3年7か月を終えて韓国へ戻りました。</p>
<p>はじめての職場でHTML・CSSに触れてコードの面白さを知り、海を渡って日本で開発者になり、AIを活用してサービスを最後までつくり切る力を身につけました。</p>
<p>これからは韓国で、その経験を次のチームとともに活かしていきたいと考えています。</p>
<p class="mail"><a href="mailto:geonuk0806@naver.com">geonuk0806@naver.com</a></p>
<p>最後までお付き合いいただき、ありがとうございました！</p>`,
  },


  // 「履歴書をすぐ見る」画面。場所の本文をそのまま使い、本文の中の class="go"（ゲームの窓だけの文）は CSS で隠す
  github: 'https://github.com/KO-GEONUK',
  resumeIntro: {
    ko: '일본에서 3년 이상 개발 실무 경험을 쌓았고, 생성 AI(Claude Code)를 활용해 개발합니다. 요구사항 정리와 설계는 직접 하고, 구현은 AI와 함께 진행합니다. 한국어와 일본어로 업무가 가능합니다.',
    ja: '日本で3年以上の開発実務を経験し、生成AI（Claude Code）を活用して開発しています。要件の整理と設計は自分で行い、実装はAIと一緒に進めます。韓国語と日本語の両方で業務ができます。',
  },
  resume: [
    { loc: 'travel', h: { ko: '경력 ① 프리랜서 — 2026.10 ~ 2026.12', ja: '経歴① フリーランス — 2026.10〜2026.12' } },
    { loc: 'tokyo', h: { ko: '경력 ② 일본 직장 생활 — 2023.08 ~ 2026.09', ja: '経歴② 日本での仕事 — 2023.08〜2026.09' } },
    { loc: 'airport', h: { ko: '2022.01 ~ 2023.05 — 진로 전환과 일본 취업 준비', ja: '2022.01〜2023.05 — 進路の転換と日本就職の準備' } },
    { loc: 'factory', h: { ko: '경력 ③ 한국 — 첫 직장', ja: '経歴③ 韓国 — はじめての職場' } },
    { loc: 'calendar', h: { ko: '개인 프로젝트 — 한일 달력', ja: '個人プロジェクト — 日韓カレンダー' },
      add: { ko: '<ul><li>달력: <a href="https://kr-jp-calendar.pages.dev" target="_blank" rel="noopener">kr-jp-calendar.pages.dev</a></li><li>이 이력서가 들어 있는 게임 포트폴리오: <a href="https://ko-geonuk.github.io/portfolio/" target="_blank" rel="noopener">ko-geonuk.github.io/portfolio</a></li></ul>',
        ja: '<ul><li>カレンダー：<a href="https://kr-jp-calendar.pages.dev" target="_blank" rel="noopener">kr-jp-calendar.pages.dev</a></li><li>この履歴書が入っているゲーム形式のポートフォリオ：<a href="https://ko-geonuk.github.io/portfolio/" target="_blank" rel="noopener">ko-geonuk.github.io/portfolio</a></li></ul>' } },   // add：履歴書だけに出す文
    { loc: 'ai', h: { ko: '강점 — AI를 활용한 개발', ja: '強み — AIを活用した開発' } },
    { loc: 'skills', h: { ko: '기술·언어', ja: 'スキル・言語' } },
  ],
};
