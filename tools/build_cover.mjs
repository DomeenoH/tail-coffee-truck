// 排封面：大拇指尾巴 + 侧面小车。抖音竖版 3:4，B 站横版 4:3，输出到 assets/cover/。
// 用法：npm i --no-save playwright-core && node tools/build_cover.mjs <ResourceHanRoundedCN-Bold.ttf>
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'assets/cover');
const data = (file, type) => `data:${type};base64,${fs.readFileSync(file).toString('base64')}`;
const art = (name) => data(path.join(root, `assets/art/gen/${name}.png`), 'image/png');
const font = data(path.resolve(process.argv[2]), 'font/ttf');

// 原图四周有透明边，尺寸按整张图算。
const COVERS = {
  douyin: { w: 1080, h: 1440, title: [540, 190, 176], shout: [540, 392, 150], tail: [500, 880, 1200], van: [560, 1140, 900], glow: [540, 860] },
  bili: { w: 1200, h: 900, title: [600, 128, 150], shout: [290, 350, 128], tail: [850, 560, 940], van: [350, 640, 780], glow: [800, 520] },
};

const page = (c) => {
  const [gx, gy] = c.glow;
  const label = ([x, y, size], str, color, turn) => `<div class="t" style="left:${x}px;top:${y}px;font-size:${size}px;color:${color};transform:translate(-50%,-50%) rotate(${turn}deg);-webkit-text-stroke:${size * 0.24}px #3f1d10">${str}</div>
    <div class="t" style="left:${x}px;top:${y}px;font-size:${size}px;color:${color};transform:translate(-50%,-50%) rotate(${turn}deg)">${str}</div>`;
  const pic = ([x, y, size], name, turn) => `<img src="${art(name)}" style="left:${x}px;top:${y}px;width:${size}px;transform:translate(-50%,-50%) rotate(${turn}deg)">`;
  return `<style>
    @font-face { font-family: R; src: url(${font}); }
    body { margin: 0; width: ${c.w}px; height: ${c.h}px; overflow: hidden; position: relative; font-family: R;
      background: radial-gradient(circle at ${gx}px ${gy}px, #fff3c4 0, rgba(255,243,196,0) 560px), repeating-conic-gradient(from 6deg at ${gx}px ${gy}px, #ffb347 0 12deg, #ff8f3f 12deg 24deg); }
    .t, img { position: absolute; white-space: nowrap; line-height: 1; }
    .t { -webkit-text-stroke-linejoin: round; paint-order: stroke fill; }
    img { filter: drop-shadow(0 14px 0 rgba(90,40,20,.28)); }
    .road { position: absolute; left: 0; right: 0; bottom: 0; height: ${c.h * 0.115}px; background: #6f3d20; border-top: 12px solid #fff0d2; }
  </style>
  <div class="road"></div>${pic(c.tail, 'tail-victory', 0)}${pic(c.van, 'tail-truck-side', -2)}
  ${label(c.title, '尾巴咖啡车', '#fff6e0', 0)}${label(c.shout, '快点呐！', '#ffe14d', -5)}`;
};

fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
for (const [name, c] of Object.entries(COVERS)) {
  const tab = await browser.newPage({ viewport: { width: c.w, height: c.h } });
  await tab.setContent(page(c));
  await tab.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });
  await tab.screenshot({ path: path.join(out, `${name}.png`) });
  console.log(name, `${c.w}x${c.h}`);
}
await browser.close();
