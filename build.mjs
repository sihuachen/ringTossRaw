// 构建脚本：把样式、内嵌字体、关卡数据、矢量图标、游戏逻辑内联成单文件 index.html
// 用法：node build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const template = read('src/index.html');
const style = read('src/style.css');
const scripts = ['src/levels.js', 'src/art.js', 'src/portal.js', 'src/game.js'].map(read).join('\n\n');

function fontFace(family, file, weight) {
  const p = path.join(root, 'assets/fonts', file);
  if (!fs.existsSync(p)) return '';
  const b64 = fs.readFileSync(p).toString('base64');
  return `@font-face {
  font-family: '${family}';
  font-style: normal;
  font-weight: ${weight};
  font-display: swap;
  src: url(data:font/woff2;base64,${b64}) format('woff2');
}`;
}
const fonts = [
  fontFace('NightMarket', 'baloo2.woff2', '400 800'),
  fontFace('NightMarketDisplay', 'lilita-one.woff2', '400'),
].filter(Boolean).join('\n');

const out = template
  .replace('/*__FONTS__*/', () => fonts)
  .replace('/*__STYLE__*/', () => style)
  .replace('/*__SCRIPTS__*/', () => scripts);

fs.writeFileSync(path.join(root, 'index.html'), out);
const kb = (Buffer.byteLength(out) / 1024).toFixed(1);
console.log(`构建完成：index.html（${kb} KB，内嵌字体 ${fonts ? '已包含' : '缺失'}）`);
