// 详情页顶部的时间、收入、排队和三星目标条，以及热度条。
import { INK, at, box, clamp, coin, medal, text, wave } from './draw.js';
import { DAY, HEAT, clockText } from './rules.js';

export function drawHud(ctx, g, day, t, shown, bump) {
  const half = g.w / 2;
  const left = Math.ceil(DAY.seconds - day.t);
  const late = day.sprint && !day.over;
  box(ctx, -half, 2, 156, 48, 24, late && wave(t, 12) > 0 ? '#ff9c8a' : '#fff6e2', INK, 5);
  text(ctx, late ? `${left} 秒` : clockText(day.t), -half + 78, 27, 32, INK);
  at(ctx, 0, 26, 1 + bump * 0.18, 1 + bump * 0.18, 0, () => {
    box(ctx, -86, -25, 172, 50, 25, '#fff6e2', INK, 5);
    coin(ctx, -58, 0, 18, bump * 5);
    text(ctx, String(shown), 14, 1, 35, INK, { max: 110 });
  });
  box(ctx, half - 156, 2, 156, 48, 24, day.queue > 2 ? '#ffb09f' : '#fff6e2', INK, 5);
  text(ctx, day.queue ? `排队 ${day.queue}` : `第 ${day.n} 天`, half - 78, 27, 30, INK, { max: 136 });

  const { goals } = day.plan;
  const x = -half + 6;
  const w = g.w - 30;
  box(ctx, x, 68, w, 22, 11, '#4a332b', INK, 5);
  const fill = clamp(shown / goals[2]);
  if (fill > 0) box(ctx, x + 3, 71, Math.max(16, (w - 6) * fill), 16, 8, '#ffcf3f');
  goals.forEach((goal) => {
    const sx = x + w * (goal / goals[2]);
    const got = shown >= goal;
    medal(ctx, sx, 80, got ? 23 + wave(t, 6) * 2 : 19, got ? '#ffcf3f' : '#b5a79c', INK, 5);
  });
}

export function drawHeat(ctx, g, day, t) {
  const on = day.fever > 0;
  const ratio = on ? day.fever / HEAT.fever : day.heat;
  const x = -g.w / 2;
  const y = g.heatY;
  box(ctx, x, y - 2, g.w, 22, 11, '#4a332b', INK, 5);
  if (ratio > 0.01) box(ctx, x + 3, y + 1, Math.max(16, (g.w - 6) * ratio), 16, 8, on ? (wave(t, 24) > 0 ? '#ffe37a' : '#ff7a3c') : ratio > 0.7 ? '#ff5a36' : '#ff9d42');
  text(ctx, on ? '爆单！一下顶两下' : '狂点攒爆单', 0, y + 9, 21, '#fffdf6', { outline: INK, width: 6 });
}
