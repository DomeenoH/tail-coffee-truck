// 详情页顶部：第几局、三段进度、收入；第二行备料时是倒计时，出餐时是客人进度。以及热度条。
import { money } from './art.js';
import { INK, at, box, clamp, ell, line, medal, text, wave } from './draw.js';
import { ROUNDS } from './rules.js';

const STEPS = ['备料', '出餐', '结算'];

function drawSteps(ctx, now, t) {
  box(ctx, -136, 2, 272, 48, 24, '#fff6e2', INK, 5);
  STEPS.forEach((name, i) => {
    const x = (i - 1) * 88;
    if (i === now) box(ctx, x - 41, 7, 82, 38, 19, wave(t, 6) > 0 ? '#ff6a4a' : '#ff7d56');
    text(ctx, name, x, 27, 29, i === now ? '#fffdf6' : i < now ? '#c9602f' : '#b5a08f');
  });
}

function drawCountdown(ctx, g, day, t) {
  const ratio = clamp(day.left / day.stats.prep);
  const hot = day.left <= 3;
  box(ctx, -g.w / 2, 64, g.w, 36, 18, '#4a332b', INK, 5);
  if (ratio > 0) box(ctx, -g.w / 2 + 4, 68, Math.max(28, (g.w - 8) * ratio), 28, 14, hot ? (wave(t, 20) > 0 ? '#ff5a36' : '#ffcf3f') : '#ffcf3f');
  text(ctx, day.started ? `${Math.ceil(day.left)} 秒后开门` : '搓第一下才开始计时', 0, 83, 27, '#fffdf6', { outline: INK, width: 7 });
}

function drawGuests(ctx, g, day, t) {
  const n = day.orders.length;
  const w = g.w - 138;
  const step = Math.min(38, w / n);
  day.orders.forEach((order, i) => {
    const x = -g.w / 2 + step * (i + 0.5);
    const result = day.results[i];
    const r = Math.min(15, step / 2 - 2);
    if (order.boss && result === undefined) { medal(ctx, x, 82, r + 5 + wave(t, 7) * 2, '#ff6a4a', INK, 4); return; }
    ell(ctx, x, 82, r, r, result === undefined ? '#e2d3c0' : result ? '#6cbf63' : '#ee4f3f', INK, 4);
    if (result === true) line(ctx, [[x - 6, 82], [x - 1, 87], [x + 7, 76]], '#fffdf6', 4);
    if (result === false) { line(ctx, [[x - 5, 77], [x + 5, 87]], '#fffdf6', 4); line(ctx, [[x + 5, 77], [x - 5, 87]], '#fffdf6', 4); }
  });
  const left = Math.max(0, day.allow - day.lost);
  box(ctx, g.w / 2 - 132, 64, 132, 36, 18, left ? '#fff6e2' : wave(t, 12) > 0 ? '#ff9c8a' : '#ffd5cc', INK, 5);
  text(ctx, left ? `还能跑 ${left}` : '不能再跑', g.w / 2 - 66, 83, 25, INK, { max: 116 });
}

export function drawHud(ctx, g, day, t, shown, bump) {
  const half = g.w / 2;
  box(ctx, -half, 2, 130, 48, 24, '#fff6e2', INK, 5);
  text(ctx, `${day.n}/${ROUNDS} 局`, -half + 65, 27, 30, INK, { max: 112 });
  drawSteps(ctx, day.over ? 2 : day.phase === 'prep' ? 0 : 1, t);
  at(ctx, half - 65, 26, 1 + bump * 0.18, 1 + bump * 0.18, 0, () => {
    box(ctx, -65, -24, 130, 48, 24, '#fff6e2', INK, 5);
    money(ctx, -42, 0, 15, bump * 5);
    text(ctx, String(shown), 15, 1, 30, INK, { max: 80 });
  });
  if (day.phase === 'prep') drawCountdown(ctx, g, day, t);
  else drawGuests(ctx, g, day, t);
}

export function drawHeat(ctx, g, day, t) {
  const on = day.fever > 0;
  const ratio = on ? day.fever / day.stats.fever : day.heat;
  const x = -g.w / 2;
  const y = day.phase === 'prep' ? g.trayY : g.heatY;
  box(ctx, x, y - 2, g.w, 22, 11, '#4a332b', INK, 5);
  if (ratio > 0.01) box(ctx, x + 3, y + 1, Math.max(16, (g.w - 6) * ratio), 16, 8, on ? (wave(t, 24) > 0 ? '#ffe37a' : '#ff7a3c') : ratio > 0.7 ? '#ff5a36' : '#ff9d42');
  text(ctx, on ? '爆单！一下顶两下' : '狂搓攒爆单', 0, y + 9, 21, '#fffdf6', { outline: INK, width: 6 });
}
