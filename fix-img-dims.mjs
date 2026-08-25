// index.html の <img> の width/height 属性を、実ファイルの寸法に合わせる
// ★なんで要るか＝属性の値と実寸がズレるとレイアウトが一瞬跳ねる（CLS）。
//   生成画像は @google/genai の既知バグで --aspect が効かず全部 1408x768 で出てくるため、
//   HTML側に書いた「意図した比率」をそのまま残すとズレる。
// 実行: node D:/work/lp-sample2/fix-img-dims.mjs
import sharp from 'file:///D:/work/image-gen/node_modules/sharp/dist/index.mjs';
import fs from 'fs';

const HTML = 'D:/work/lp-sample2/index.html';
const DIR = 'D:/work/lp-sample2/assets/gen';

let html = fs.readFileSync(HTML, 'utf8');

const RE = /src="assets\/gen\/([0-9a-z-]+)\.webp"([^>]*?)width="(\d+)"([^>]*?)height="(\d+)"/g;

// 先に必要な寸法を全部読む（replace のコールバックは同期やから）
const names = [...new Set([...html.matchAll(RE)].map((m) => m[1]))];
const dims = {};
for (const n of names) {
  const meta = await sharp(`${DIR}/${n}.webp`).metadata();
  dims[n] = { w: meta.width, h: meta.height };
}

let changed = 0;
html = html.replace(RE, (full, name, a, w, b, h) => {
  const d = dims[name];
  if (!d) return full;
  if (String(d.w) === w && String(d.h) === h) return full;
  changed++;
  console.log(`${name}: ${w}x${h} -> ${d.w}x${d.h}`);
  return `src="assets/gen/${name}.webp"${a}width="${d.w}"${b}height="${d.h}"`;
});

fs.writeFileSync(HTML, html);
console.log(`置換 ${changed}件 / 対象 ${names.length}枚`);
