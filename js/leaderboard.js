// ミニゲームの記録（Top 10）。保存先はこのアダプターの中だけで決める。
// 共有の保存先は Firebase（Firestore）の REST API。SDK は使わない。
// 書き込みの条件（名前1〜10文字・点数0〜100000000・項目は name/score/lang/createdAt だけ・更新と削除は不可）は
// Firebase 側の「規則」で決めている。ここの apiKey は公開前提の識別子で、守りは規則が受け持つ。
// 通信できないとき（オフラインなど）は、この端末の localStorage に保存する。
// 順位表は2つ：'merge'（도파민 → scores。以前の「ふつう」と同じ遊び方なので、その記録をそのまま使う）と 'merge_normal'（일반 → scores_normal）。どちらも同じ形の記録。
(function () {
  const MAX = 10, NAME_MAX = 10, SCORE_MAX = 100000000;
  const PROJECT = 'portfolio-cat-273f9', API_KEY = 'AIzaSyBWq0QNEPKI8UeY-wM52BNoWtQ0k1R4YAc';
  const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
  const COLL = { merge: 'scores', merge_normal: 'scores_normal' }, LKEY = { merge: 'pf3-lb-merge', merge_normal: 'pf3-lb-merge-normal' };
  const coll = game => COLL[game] || COLL.merge;

  // ニックネームの整形：制御文字・HTML に使う記号を取り除き、前後の空白を詰めて10文字まで
  function cleanName(raw) {
    const s = String(raw || '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, NAME_MAX).join('') || '???';
  }
  const cleanScore = v => Math.max(0, Math.min(SCORE_MAX, Math.floor(+v || 0)));
  const sortRows = rows => rows.map(r => ({ name: cleanName(r.name), score: cleanScore(r.score), at: +r.at || 0, id: r.id }))
    .sort((a, b) => b.score - a.score || a.at - b.at).slice(0, MAX);

  // ───── 共有の保存先（Firestore REST） ─────
  async function call(url, body) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000);
    try {
      const res = await fetch(`${url}?key=${API_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
      if (!res.ok) throw new Error(`firestore ${res.status}`);
      return await res.json();
    } finally { clearTimeout(t); }
  }
  const remote = game => ({
    async list() {
      const out = await call(`${BASE}:runQuery`, { structuredQuery: {
        from: [{ collectionId: coll(game) }], orderBy: [{ field: { fieldPath: 'score' }, direction: 'DESCENDING' }], limit: 30 } });
      return out.filter(x => x.document).map(({ document: { name: doc, fields: f } }) => ({
        id: doc.split('/').pop(), name: f.name && f.name.stringValue, score: f.score && +f.score.integerValue, at: f.createdAt ? Date.parse(f.createdAt.timestampValue) : 0 }));
    },
    async add(e) {
      await call(`${BASE}/${coll(game)}`, { fields: {
        name: { stringValue: e.name }, score: { integerValue: String(e.score) },
        lang: { stringValue: document.documentElement.lang || 'ko' }, createdAt: { timestampValue: new Date(e.at).toISOString() } } });
    },
  });

  // ───── 予備の保存先（この端末の localStorage） ─────
  const local = game => ({
    async list() { try { const a = JSON.parse(localStorage.getItem(LKEY[game] || LKEY.merge)); return Array.isArray(a) ? a : []; } catch (e) { return []; } },
    async add(e) { try { localStorage.setItem(LKEY[game] || LKEY.merge, JSON.stringify(sortRows((await local(game).list()).concat(e)))); } catch (x) { /* 保存できない環境では無視 */ } },
  });

  // 共有を先に試し、だめなら端末に切り替える（切り替えたらこの画面のあいだは端末のまま。順位表ごと。
  // 일반の scores_normal は、Firebase の規則で許可されるまでは 403 になるので、1回だけ試して端末に切り替える）
  const useLocal = {};
  async function via(game, fn) {
    if (!useLocal[game]) { try { return await fn(remote(game)); } catch (e) { useLocal[game] = true; } }
    return fn(local(game));
  }

  // 記録を追加して、追加後の Top 10 と自分の順位（圏外なら -1）を返す
  async function save(game, name, score) {
    const entry = { name: cleanName(name), score: cleanScore(score), at: Date.now() };
    await via(game, s => s.add(entry));
    const rows = await list(game);
    return { rows, rank: rows.findIndex(r => r.name === entry.name && r.score === entry.score && r.at === entry.at) };
  }
  async function list(game) { return sortRows(await via(game, s => s.list())); }
  // 最下位より高ければ Top 10 に入れる
  async function qualifies(game, score) {
    const rows = await list(game);
    return score > 0 && (rows.length < MAX || score > rows[rows.length - 1].score);
  }

  window.Leaderboard = { save, list, qualifies, cleanName, coll, NAME_MAX, MAX, shared: game => !useLocal[game || 'merge'] };
})();
