// Sprout Lands の画像（js/sprout-data.js の data URI）を読み込み終えてから、残りのスクリプトを順番に読み込む。
// 地図や建物は読み込み時に画像から組み立てるため、先に画像をそろえておく必要がある。
(function () {
  const NEXT = ['js/sound.js', 'js/cat.js', 'js/icons.js', 'js/art.js', 'js/world.js', 'js/leaderboard.js', 'js/games.js', 'js/ui.js', 'js/game.js'];
  if (location.protocol === 'file:' && new URLSearchParams(location.search).has('admin')) NEXT.splice(NEXT.indexOf('js/games.js'), 0, 'js/admin.js');   // 自分の PC で開いた管理者モードのときだけ（公開した場所では何も起きない）
  const src = window.SPROUT_SRC, img = {};
  const loads = Object.keys(src).map(k => new Promise((ok, ng) => {
    const i = new Image(); i.onload = () => ok(); i.onerror = () => ng(new Error('image ' + k)); i.src = src[k]; img[k] = i;
  }));
  window.Sprout = img;
  Promise.all(loads).then(() => {
    for (const f of NEXT) { const s = document.createElement('script'); s.src = f; s.async = false; document.body.appendChild(s); }
  }, e => console.error(e));
})();
