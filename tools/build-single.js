// 1つの HTML ファイルにまとめる：index.html の CSS（ui-assets.css・style.css）と JS（data.js・sprout-data.js・sprout.js が読み込む残り）をすべて中に入れて
// dist/portfolio-cat.html に書き出す。このファイルだけを開く・アップロードすれば動く。
// 使い方: node tools/build-single.js   （元のファイルを直したら実行し直す）
// ・admin.js（?admin のときだけ読む管理者用）は入れない。README・tools も入れない。
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8');
const html = rd('index.html');
// <script> の中に「</script」があると HTML がそこで切れるので、JS としては同じ意味の「<\/script」にする
const safe = js => js.replace(/<\/script/gi, '<\\/script');

// sprout.js が順番に読み込むファイルの一覧（sprout.js の NEXT をそのまま使う）
const loader = rd('js/sprout.js');
const m = loader.match(/const NEXT = (\[[^\]]*\]);/);
if (!m) throw new Error('sprout.js の NEXT が見つからない');
const NEXT = JSON.parse(m[1].replace(/'/g, '"'));

// 1) CSS：<link rel="stylesheet" href="..."> を <style> に置きかえる
let out = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, f) => `<style>/* ${f} */\n${rd(f)}\n</style>`);

// 2) JS：data.js・sprout-data.js はそのまま中に入れる。sprout.js の代わりに、画像を読み終えてから中に入れた残りのスクリプトを順に動かす
const later = NEXT.map((f, i) => `<script type="text/x-pf-later" data-n="${i}">/* ${f} */\n${safe(rd(f))}\n</script>`).join('\n');
const boot = `<script>
// 1つのファイル版の読み込み（js/sprout.js と同じ流れ）：画像（data URI）を読み終えてから、下に入れたスクリプトを順番に動かす
(function () {
  const src = window.SPROUT_SRC, img = {};
  const loads = Object.keys(src).map(k => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(); i.onerror = () => ng(new Error('image ' + k)); i.src = src[k]; img[k] = i; }));
  window.Sprout = img;
  Promise.all(loads).then(() => {
    for (const t of document.querySelectorAll('script[type="text/x-pf-later"]')) { const s = document.createElement('script'); s.textContent = t.textContent; document.body.appendChild(s); }
  }, e => console.error(e));
})();
</script>`;
out = out.replace(/<script src="([^"]+)"><\/script>/g, (_, f) => f === 'js/sprout.js' ? `${later}\n${boot}` : `<script>/* ${f} */\n${safe(rd(f))}\n</script>`);
if (/<script src=|<link rel="stylesheet" href=/.test(out)) throw new Error('外のファイルを読む行が残っている');

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const dst = path.join(root, 'dist', 'portfolio-cat.html');
fs.writeFileSync(dst, out);
console.log('dist/portfolio-cat.html', Math.round(out.length / 1024) + ' KB', '(' + ['ui-assets.css', 'style.css', 'js/data.js', 'js/sprout-data.js', ...NEXT].join(', ') + ')');
