// assets/sprout/*.png（Sprout Lands）と assets/whitecat/*.png（白ねこ）を js/sprout-data.js（data URI）にまとめる。
// assets/ui/（Sprout Lands UI Pack）のカーソル・枠・ピクセルフォントは ui-assets.css（data URI）にまとめる。
// file:// で開いても canvas が汚れない（getImageData が使える）ように、画像は data URI で読み込む。
// 使い方: node tools/build-sprout.js   （PNG を差し替えたら実行し直す）
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = {};
for (const sub of ['sprout', 'whitecat']) {
  const dir = path.join(root, 'assets', sub);
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.png')).sort()) out[f.replace(/\.png$/, '')] = 'data:image/png;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64');
}
fs.writeFileSync(path.join(root, 'js', 'sprout-data.js'),
  '// 自動生成（tools/build-sprout.js）。編集しないこと。\n// Assets - From: Sprout Lands / Sprout Lands Sorry Pack - By: Cup Nooble（https://cupnooble.itch.io/）\n// White cat（catIdle / catRun / catRush）: ikoiku — CC BY-ND 4.0（https://ikoiku.itch.io/16-x-16-pixel-art-character-cat）。PNG は原本のまま（変形禁止）\nwindow.SPROUT_SRC = ' + JSON.stringify(out, null, 1) + ';\n');

const ui = f => fs.readFileSync(path.join(root, 'assets', 'ui', f)).toString('base64');
const png = f => `url("data:image/png;base64,${ui(f)}")`;
fs.writeFileSync(path.join(root, 'ui-assets.css'), `/* 自動生成（tools/build-sprout.js）。編集しないこと。
   Sprout Lands UI Pack - By: Cup Nooble（カーソル・枠・ピクセルフォント） */
@font-face { font-family: "SproutPx"; src: url("data:font/ttf;base64,${ui('pixelFont.ttf')}") format("truetype"); unicode-range: U+0020-007E; }
:root {
  --cur: ${png('paw2.png')} 2 2, auto;
  --cur-pt: ${png('pawPoint2.png')} 8 2, pointer;
  --ui-panel: ${png('panel.png')};
  --ui-bar: ${png('bar.png')};
}
`);
console.log(Object.keys(out).join(', '));
