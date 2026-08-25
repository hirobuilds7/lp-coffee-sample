// 生成jpg → LP用webp（リサイズ＋圧縮）
// ★なんで要るか＝gemini生成物は1枚700〜800KBのjpg。18枚そのままやと約13MBで
//   Lighthouse の Perf が落ちる（旧版は webp で hero 95KB / beans 190KB やった）。
// 実行: node D:/work/lp-sample2/optimize-images.mjs
// ★sharp は image-gen 配下にしか入っとらん。bare import は解決できんので実体を直に指す
//   （エントリは package.json の exports が示す dist/index.mjs＝lib/index.js は存在せん）
import sharp from 'file:///D:/work/image-gen/node_modules/sharp/dist/index.mjs';
import fs from 'fs';
import path from 'path';

const SRC = 'D:/work/lp-sample2/assets/gen';
const DST = 'D:/work/lp-sample2/assets/gen';

// 用途ごとの最大幅（フルブリードは広く、正方形カットは小さく）
const WIDTH = {
  '01-hero': 1920, '06-band1': 1920, '14-band2': 1920,
  '10-voice': 1600, '17-closing': 1600,
  '02-intro': 1400, '15-detail1': 1400, '16-detail2': 1400, '18-detail3': 1400,
  '03-craft1': 1200, '04-craft2': 1200, '05-craft3': 1200,
  '07-step1': 900, '08-step2': 900, '09-step3': 900,
  '11-plan1': 900, '12-plan2': 900, '13-plan3': 900,
};

const rows = [];
for (const f of fs.readdirSync(SRC).filter(f => f.endsWith('.jpg'))) {
  const base = path.basename(f, '.jpg');
  const w = WIDTH[base];
  if (!w) { rows.push([base, 'SKIP', '幅の指定なし']); continue; }
  const src = path.join(SRC, f);
  const dst = path.join(DST, base + '.webp');
  const before = fs.statSync(src).size;
  const meta = await sharp(src).metadata();
  await sharp(src).resize({ width: w, withoutEnlargement: true }).webp({ quality: 72 }).toFile(dst);
  const after = fs.statSync(dst).size;
  const m2 = await sharp(dst).metadata();
  rows.push([base, `${meta.width}x${meta.height}`, `${m2.width}x${m2.height}`,
             `${(before/1024).toFixed(0)}KB`, `${(after/1024).toFixed(0)}KB`,
             `-${(100 - after/before*100).toFixed(0)}%`]);
}
console.log('name | 元 | 後 | 元KB | 後KB | 削減');
rows.forEach(r => console.log(r.join(' | ')));
const total = fs.readdirSync(DST).filter(f=>f.endsWith('.webp'))
  .reduce((s,f)=>s+fs.statSync(path.join(DST,f)).size,0);
console.log(`webp合計: ${(total/1024/1024).toFixed(2)}MB`);
