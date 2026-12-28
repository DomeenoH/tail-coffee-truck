// 特殊客人登场：斜切色带、速度线、大字报名字。只占餐车那一块，不盖顾客气泡和操作台。
import { sprite } from './art.js';
import { at, backOut, clamp, ell, lerp, shape, text, wave } from './draw.js';

export const ENTRANCE = 1.3;
const SNAP = 0.16;
const TILT = 0.1;
const MID = 275;
const HALF = 130;
const BLACK = '#17110f';
const LOOK = {
  shixian: { base: '#4a5160', hot: '#ffa02e', latin: 'SHI XIAN' },
  xingsui: { base: '#24457f', hot: '#ff8a2b', latin: 'XING SUI' },
  xuebicheng: { base: '#d3281d', hot: '#ffb52e', latin: 'XUE BI CHENG' },
  ruilin: { base: '#7a3bb5', hot: '#ffd23f', latin: 'RUI LIN' },
};

export const inEntrance = (p) => Math.abs(p.y + p.x * TILT - MID) < HALF;

function drawName(ctx, name, look, g, age) {
  const chars = [...name];
  const step = Math.min(126, (g.w / 2 + 20) / chars.length);
  chars.forEach((ch, i) => {
    const s = backOut(clamp((age - 0.1 - i * 0.06) * 7));
    if (s <= 0) return;
    const x = g.w * 0.23 + step * (i - (chars.length - 1) / 2);
    const h = step * 0.5;
    const dark = i % 2 === 0;
    at(ctx, x, MID - 2 - x * TILT + (dark ? -6 : 8), s, s, dark ? -0.12 : 0.07, () => {
      shape(ctx, [[-h + 6, -h - 4], [h + 2, -h + 4], [h - 6, h + 5], [-h, h - 3]], dark ? BLACK : '#ffffff', dark ? '#ffffff' : BLACK, 5);
      text(ctx, ch, 0, 2, step * 0.8, dark ? look.hot : BLACK);
    });
  });
}

export function drawEntrance(ctx, g, npc, age, t) {
  const look = LOOK[npc.id];
  const open = clamp(age / SNAP) * clamp((ENTRANCE - age) / SNAP);
  if (open <= 0) return;
  const left = g.left - 30;
  const right = g.right + 30;
  const y = (x, v) => MID + v * HALF * open - x * TILT;
  const strip = (a, b, c, d, color) => shape(ctx, [[left, y(left, a)], [right, y(right, b)], [right, y(right, c)], [left, y(left, d)]], color);
  strip(-1.02, -1.14, 1.1, 1.02, BLACK);
  strip(-0.92, -0.98, 0.94, 0.9, age < 0.07 ? '#ffffff' : look.base);
  // 速度线：从右往左刷，粗细长短不一。
  for (let i = 0; i < 12; i++) {
    const v = ((i * 7) % 12) / 6 - 0.92;
    const len = 150 + ((i * 53) % 170);
    const x = right - ((t * 1500 + i * 197) % (right - left + len));
    shape(ctx, [[x, y(x, v)], [x + len, y(x + len, v - 0.03)], [x + len, y(x + len, v + 0.03 + (i % 3) * 0.02)]], i % 3 ? 'rgba(255,255,255,.4)' : look.hot);
  }
  shape(ctx, [[left, y(left, 0.9)], [left, y(left, -0.5)], [-g.w * 0.02, y(0, 0.9)]], look.hot);
  for (let i = 0; i < 18; i++) {
    const x = g.w / 2 + 16 - (i % 6) * 22;
    ell(ctx, x, y(x, -0.8 + Math.floor(i / 6) * 0.16), Math.max(1, 8 - (i % 6) * 1.3) * open, Math.max(1, 8 - (i % 6) * 1.3) * open, 'rgba(23,17,15,.5)');
  }
  const slide = backOut(clamp((age - 0.04) * 5)) - clamp((age - ENTRANCE + SNAP) / SNAP) * 1.6;
  const px = lerp(left - 220, -g.w * 0.25, slide) + wave(t, 60) * (age < 0.4 ? 3 : 0);
  sprite(ctx, `npc-${npc.id}/${npc.warm ? 'happy' : 'calm'}`, px, MID + HALF * 0.86, 296, { rot: -0.05 });
  strip(0.66, 0.7, 1.06, 1.02, BLACK);
  if (open < 1) return;
  drawName(ctx, npc.name, look, g, age);
  at(ctx, g.w * 0.23, y(g.w * 0.23, -0.74), 1, 1, -TILT, () => text(ctx, look.latin, 0, 0, 30, '#ffffff', { outline: BLACK, width: 8 }));
  at(ctx, 0, y(0, 0.85), 1, 1, -TILT, () => {
    text(ctx, npc.tag || '特别来客', g.w * 0.23, 1, 34, look.hot);
    text(ctx, '登场！', -g.w * 0.25, 1, 34, '#ffffff');
  });
}
