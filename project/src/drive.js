// 换局转场：咖啡色幕布先合上，尾巴的小车开过去把它推走。发动机一直在抖。
import { sprite } from './art.js';
import { INK, box, clamp, easeInOut, ell, lerp, line, paw, shape, wave } from './draw.js';

const TALL = 236;
const WAVES = 9;

function curtain(ctx, g, from, to, edge) {
  const top = g.top - 30;
  const step = (g.bottom - g.top + 60) / WAVES;
  const x = edge === 'left' ? from : to;
  const far = edge === 'left' ? to : from;
  const out = edge === 'left' ? -34 : 34;
  const line = [[far, top], [x, top]];
  for (let i = 0; i < WAVES; i++) line.push([x + out * (i % 2 ? 0.3 : 1.7), top + step * (i + 0.5), x, top + step * (i + 1)]);
  line.push([far, top + step * WAVES]);
  shape(ctx, line, '#6f3d20', '#fff0d2', 14);
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 4; col++) {
      const px = g.left + ((col + (row % 2 ? 0.75 : 0.25)) * (g.right - g.left)) / 4;
      if (px > from + 40 && px < to - 40) paw(ctx, px, g.top + (row + 0.5) * ((g.bottom - g.top) / 7), 20, 'rgba(255,240,210,.16)');
    }
  }
}

// 图没到时用这个。
function plainVan(ctx, x, y) {
  box(ctx, x - 190, y - 190, 290, 150, 26, '#7a4526', INK, 7);
  box(ctx, x + 60, y - 130, 130, 90, 24, '#fff0d2', INK, 7);
  box(ctx, x - 190, y - 84, 380, 50, 14, '#fff0d2', INK, 7);
  for (const w of [-112, 112]) { ell(ctx, x + w, y - 32, 32, 32, '#4a332b', INK, 6); ell(ctx, x + w, y - 32, 14, 14, '#c9d0d3'); }
}

// k 从 0 到 1：幕布从左边合上。
export function drawClose(ctx, g, k) {
  curtain(ctx, g, g.left - 80, lerp(g.left - 80, g.right + 80, easeInOut(k)), 'right');
}

// k 从 0 到 1：小车从左开到右。
export function drawDrive(ctx, g, k, t) {
  if (k >= 1) return;
  const x = lerp(g.left - 190, g.right + 330, clamp(k));
  const y = g.front + 40;
  if (x < g.right + 60) curtain(ctx, g, x + 60, g.right + 90, 'left');
  for (let i = 0; i < 4; i++) {
    const p = (t * 3 + i / 4) % 1;
    ell(ctx, x - 215 - p * 90, y - 26 - p * 34, 10 + p * 22, 10 + p * 22, `rgba(255,250,240,${(0.8 * (1 - p)).toFixed(3)})`);
  }
  ell(ctx, x, y - 2, 200, 13, 'rgba(60,34,22,.3)');
  const hop = Math.sin(k * Math.PI) ** 2;
  for (let i = 0; i < 3; i++) {
    const sx = x - 200 - ((k * 3 + i * 0.46) % 1) * 64;
    const sy = y - 52 - i * 31;
    line(ctx, [[sx - hop * (54 + i * 13), sy], [sx, sy]], 'rgba(255,241,204,.8)', 5);
  }
  const shake = wave(t, 74) * 3.2 - hop * 10;
  if (!sprite(ctx, 'side', x, y + shake, TALL, { rot: wave(t, 61) * 0.006 })) plainVan(ctx, x, y + shake);
}
