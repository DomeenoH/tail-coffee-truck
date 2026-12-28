// 详情页顶部一行：第几局、倒计时或客人进度、收入；下面一排爱心是还能气跑几位。以及热度条。
import { icon, money } from './art.js';
import { INK, at, box, clamp, ell, heart, line, medal, star, text, wave } from './draw.js';
import { glyph } from './glyphs.js';
import { ROUNDS } from './rules.js';

const SIDE = 118;

function drawCountdown(ctx, w, day, t) {
  const ratio = clamp(day.left / day.stats.prep);
  const hot = day.left <= 3;
  box(ctx, -w / 2, 6, w, 40, 20, '#4a332b', INK, 5);
  if (ratio > 0) box(ctx, -w / 2 + 5, 11, Math.max(30, (w - 10) * ratio), 30, 15, hot && wave(t, 20) > 0 ? '#ff5a36' : '#ffcf3f');
  const beat = hot && day.started ? 1 + (day.left % 1) * 0.35 : 1;
  at(ctx, 0, 27, beat, beat, 0, () => text(ctx, String(Math.ceil(day.left)), 0, 0, 34, '#fffdf6', { outline: INK, width: 8 }));
}

function drawGuests(ctx, w, day, t) {
  const n = day.orders.length;
  const step = Math.min(34, w / n);
  day.orders.forEach((order, i) => {
    const x = (i - (n - 1) / 2) * step;
    const result = day.results[i];
    const r = Math.min(13, step / 2 - 2);
    if (order.boss && result === undefined) { medal(ctx, x, 26, r + 6 + wave(t, 7) * 2, '#ff6a4a', INK, 4); return; }
    ell(ctx, x, 26, r, r, result === undefined ? '#e2d3c0' : result ? '#6cbf63' : '#ee4f3f', INK, 4);
    if (result === true) line(ctx, [[x - 4, 26], [x - 1, 30], [x + 5, 21]], '#fffdf6', 3.5);
  });
}

function drawLives(ctx, day, t) {
  const n = day.allow + 1;
  const left = n - day.lost;
  for (let i = 0; i < n; i++) {
    const last = left === 1 && i === 0;
    const s = 11 * (last ? 1 + Math.abs(wave(t, 7)) * 0.25 : 1);
    heart(ctx, (i - (n - 1) / 2) * 34, 72, s, i < left ? '#ff5f52' : '#7a5a4c', INK, 4);
  }
}

export function drawHud(ctx, g, day, t, shown, bump) {
  const half = g.w / 2;
  box(ctx, -half, 4, SIDE - 24, 44, 22, '#fff6e2', INK, 5);
  const home = day.phase === 'prep' && !day.started;
  if (home) line(ctx, [[-half + 21, 18], [-half + 13, 26], [-half + 21, 34]], '#d9502f', 5);
  text(ctx, `${day.n}/${ROUNDS}`, -half + (SIDE - 24) / 2 + (home ? 7 : 0), 27, 30, INK);
  // 这局的天气一直挂着，忘了也能看见。
  if (day.event) glyph(ctx, day.event, -half + 28, 82, 52);
  for (let i = 0; i < day.hard; i++) glyph(ctx, 'hard', half - 16 - i * 24, 74, 28);
  at(ctx, half - SIDE / 2, 26, 1 + bump * 0.18, 1 + bump * 0.18, 0, () => {
    box(ctx, -SIDE / 2, -22, SIDE, 44, 22, '#fff6e2', INK, 5);
    money(ctx, -SIDE / 2 + 24, 0, 15, bump * 5);
    text(ctx, String(shown), 16, 1, 30, INK, { max: 70 });
  });
  const w = g.w - SIDE * 2 - 24;
  if (day.phase === 'prep') drawCountdown(ctx, w, day, t);
  else drawGuests(ctx, w, day, t);
  drawLives(ctx, day, t);
}

export function drawHeat(ctx, g, day, t) {
  const on = day.fever > 0;
  const ratio = on ? day.fever / day.stats.fever : day.heat;
  const x = -g.w / 2;
  const y = day.phase === 'prep' ? g.trayY : g.heatY;
  box(ctx, x + 14, y, g.w - 14, 18, 9, '#4a332b', INK, 5);
  if (ratio > 0.01) box(ctx, x + 17, y + 3, Math.max(24, (g.w - 20) * ratio), 12, 6, on ? (wave(t, 24) > 0 ? '#ffe37a' : '#ff7a3c') : ratio > 0.7 ? '#ff5a36' : '#ff9d42');
  const s = 44 * (1 + (on || ratio > 0.7 ? Math.abs(wave(t, 12)) * 0.2 : 0));
  if (!icon(ctx, 'card/blaze', x + 16, y + 5, s)) star(ctx, x + 16, y + 9, s / 2, '#ff7a3c');
}
