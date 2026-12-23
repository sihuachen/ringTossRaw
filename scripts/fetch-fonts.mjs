// 下载英文界面字体子集（ASCII + 游戏内用到的符号）并保存到 assets/fonts。
// 用法：node scripts/fetch-fonts.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const symbols = '★·→←›•—’“”…×';
let chars = '';
for (let c = 0x20; c <= 0x7e; c++) chars += String.fromCharCode(c);
for (const ch of symbols) if (!chars.includes(ch)) chars += ch;

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const fonts = [
  { file: 'baloo2.woff2', family: 'Baloo+2:wght@400..800', label: 'Baloo 2 (UI)' },
  { file: 'lilita-one.woff2', family: 'Lilita+One', label: 'Lilita One (Display)' },
];

fs.mkdirSync(path.join(root, 'assets/fonts'), { recursive: true });
for (const f of fonts) {
  const url = `https://fonts.googleapis.com/css2?family=${f.family}&display=swap&text=${encodeURIComponent(chars)}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`获取字体 CSS 失败(${f.file})：${res.status}`);
  const css = await res.text();
  const urls = [...css.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]);
  if (!urls.length) throw new Error(`未解析到字体地址(${f.file})`);
  const fr = await fetch(urls[0], { headers: { 'User-Agent': UA } });
  if (!fr.ok) throw new Error(`下载字体失败(${f.file})：${fr.status}`);
  const buf = Buffer.from(await fr.arrayBuffer());
  fs.writeFileSync(path.join(root, 'assets/fonts', f.file), buf);
  console.log(`${f.label}: ${(buf.length / 1024).toFixed(1)} KB（${urls.length} 个地址，取第一个）`);
}
