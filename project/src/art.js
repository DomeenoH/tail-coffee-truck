// 图片素材。由 tools/build_art.py 生成；路径写成完整字面量，打包工具才认得出来。
// 画图的函数都返回画没画成：没加载好就返回 false，由调用方改用代码画。
import { at, coin } from './draw.js';
import { FRAMES } from './frames.js';

// 首屏只等这四张。
const CORE = {
  calm: 'assets/art/calm.png',
  truck: 'assets/art/truck.png',
  'bg-park': 'assets/art/bg-park.jpg',
  counter: 'assets/art/counter.jpg',
};
// 首屏上报之后按顺序加载：先是 Feed 里也看得到的，再是详情用的。
const LATER = [
  {
    drinks: 'assets/art/drinks.png',
    panels: 'assets/art/panels.png',
    boards: 'assets/art/boards.png',
    'guest-cat': 'assets/art/guest-cat.png',
    'guest-cat-cow': 'assets/art/guest-cat-cow.png',
    'guest-cat-blue': 'assets/art/guest-cat-blue.png',
    'guest-dog-shiba': 'assets/art/guest-dog-shiba.png',
    'guest-dog-collie': 'assets/art/guest-dog-collie.png',
    'guest-dog-corgi': 'assets/art/guest-dog-corgi.png',
    'guest-dragon-teal': 'assets/art/guest-dragon-teal.png',
    'guest-dragon-red': 'assets/art/guest-dragon-red.png',
    'guest-dragon-cream': 'assets/art/guest-dragon-cream.png',
    fx: 'assets/art/fx.png',
    happy: 'assets/art/happy.png',
  },
  {
    'machine-coffee': 'assets/art/machine-coffee.png',
    'machine-milk': 'assets/art/machine-milk.png',
    icons: 'assets/art/icons.png',
    panic: 'assets/art/panic.png',
    angry: 'assets/art/angry.png',
    cheer: 'assets/art/cheer.png',
    walk: 'assets/art/walk.png',
    van: 'assets/art/van.png',
  },
];
// 特殊客人只在要来的那一局才加载。
const NPC_ART = {
  'npc-shixian': 'assets/art/npc-shixian.png',
  'npc-xingsui': 'assets/art/npc-xingsui.png',
  'npc-xuebicheng': 'assets/art/npc-xuebicheng.png',
  'npc-ruilin': 'assets/art/npc-ruilin.png',
};
const images = {};

function load(name, src) {
  return new Promise((done) => {
    const image = new Image();
    image.onload = () => { images[name] = image; done(); };
    image.onerror = () => { console.warn('图片没加载上，先用代码画', name); done(); };
    image.src = src;
  });
}

const loadGroup = (group) => Promise.all(Object.entries(group).map(([name, src]) => load(name, src)));
export const loadCore = () => loadGroup(CORE);
export async function loadLater() { for (const group of LATER) await loadGroup(group); }

export function loadNpc(id) {
  const name = `npc-${id}`;
  if (!images[name]) load(name, NPC_ART[name]);
}

function find(name) {
  const f = FRAMES[name];
  const image = images[f ? f[0] : name];
  if (!image) return null;
  return f ? { image, x: f[1], y: f[2], w: f[3], h: f[4] } : { image, x: 0, y: 0, w: image.width, h: image.height };
}

export const hasArt = (name) => Boolean(images[name]);
export const sizeOf = (name) => find(name);

// 金币有图用图，没图用代码画。
export function money(ctx, x, y, r, spin = 0) {
  if (!icon(ctx, 'coin', x, y, r * 2.1, Math.max(0.18, Math.abs(Math.cos(spin))))) coin(ctx, x, y, r, spin);
}

// 取图里 [u0,v0]–[u1,v1] 这一块（0 到 1），铺满目标矩形。
export function blit(ctx, name, x, y, w, h, [u0, v0, u1, v1] = [0, 0, 1, 1]) {
  const f = find(name);
  if (!f) return false;
  ctx.drawImage(f.image, f.x + u0 * f.w, f.y + v0 * f.h, (u1 - u0) * f.w, (v1 - v0) * f.h, x, y, w, h);
  return true;
}

// 以底边中点为锚，按高度等比画。
export function sprite(ctx, name, x, y, h, { sx = 1, sy = 1, rot = 0 } = {}) {
  const f = find(name);
  if (!f) return false;
  const w = (f.w * h) / f.h;
  at(ctx, x, y, sx, sy, rot, () => blit(ctx, name, -w / 2, -h, w, h));
  return true;
}

// 以中心为锚，画进边长 size 的方框。
export function icon(ctx, name, x, y, size, sx = 1, rot = 0) {
  const f = find(name);
  if (!f) return false;
  const k = size / Math.max(f.w, f.h);
  at(ctx, x, y, sx, 1, rot, () => blit(ctx, name, (-f.w * k) / 2, (-f.h * k) / 2, f.w * k, f.h * k));
  return true;
}

function slices(ctx, f, cols, rows, x, y) {
  let sy = f.y;
  let dy = y;
  for (const [sh, dh] of rows) {
    let sx = f.x;
    let dx = x;
    for (const [sw, dw] of cols) {
      // 每块往右下多画一点点，拼缝才不会透光。
      ctx.drawImage(f.image, sx, sy, sw, sh, dx, dy, dw + 0.4, dh + 0.4);
      sx += sw;
      dx += dw;
    }
    sy += sh;
    dy += dh;
  }
}

// 九宫格：四角按 k 等比，不变形，只拉伸中间。edge 是四角在图里的边长。
export function panel(ctx, name, x, y, w, h, edge, k) {
  const f = find(name);
  if (!f) return false;
  const e = Math.min(edge * k, w / 2, h / 2);
  slices(ctx, f, [[edge, e], [f.w - edge * 2, w - e * 2], [edge, e]], [[edge, e], [f.h - edge * 2, h - e * 2], [edge, e]], x, y);
  return true;
}

// 点单气泡：两头和中间的尖角等比，只拉伸它们之间的部分。h 含尖角。
export function balloon(ctx, name, x, y, w, h) {
  const f = find(name);
  if (!f) return false;
  const k = h / f.h;
  const side = f.w * 0.36;
  const tip = f.w * 0.16;
  const gap = (f.w - side * 2 - tip) / 2;
  const wide = (w - (side * 2 + tip) * k) / 2;
  slices(ctx, f, [[side, side * k], [gap, wide], [tip, tip * k], [gap, wide], [side, side * k]], [[f.h, h]], x, y);
  return true;
}
