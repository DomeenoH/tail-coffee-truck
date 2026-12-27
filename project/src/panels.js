// 收摊结算和买设备两张面板。只负责画和给出点按区域，流程在 scenes/detail.js。
import { INK, at, backOut, box, clamp, coin, ell, line, medal, text, wave } from './draw.js';
import { UPGRADES } from './rules.js';
import { costOf, session } from './session.js';
import { drawTail } from './tail.js';

const TINT = { 机器: '#ff9d5c', 食材: '#8fc765', 店面: '#6fb3d6' };
export const nextRect = { x: -190, y: 1120, w: 380, h: 104 };

export function cardRects() {
  return Object.keys(UPGRADES).map((key, i) => ({ key, x: -268 + (i % 2) * 272, y: 190 + Math.floor(i / 2) * 226, w: 264, h: 214 }));
}

function veil(ctx, g, a) {
  ctx.fillStyle = `rgba(46,20,14,${a.toFixed(3)})`;
  ctx.fillRect(g.left - 20, g.top - 20, g.right - g.left + 40, g.bottom - g.top + 40);
}

export function drawNext(ctx, label, t, pressed) {
  const r = nextRect;
  const s = 1 + wave(t, 8) * 0.03;
  at(ctx, r.x + r.w / 2, r.y + r.h / 2, s, s, 0, () => {
    box(ctx, -r.w / 2, -r.h / 2 + 8, r.w, r.h - 8, 36, '#a93c31', INK, 6);
    box(ctx, -r.w / 2, -r.h / 2 + pressed * 7, r.w, r.h - 11, 36, '#ff6a4a', INK, 6);
    text(ctx, label, 0, pressed * 7 - 1, 46, '#fffdf6', { outline: INK, width: 10, max: r.w - 40 });
  });
}

export function drawResult(ctx, g, day, stars, age, t) {
  veil(ctx, g, clamp(age * 2) * 0.6);
  at(ctx, 0, (1 - backOut(age * 2)) * -700, 1, 1, 0, () => {
    box(ctx, -250, 210, 500, 850, 40, '#fff6e2', INK, 8);
    text(ctx, `第 ${day.n} 天收摊`, 0, 268, 50, INK);
    for (let i = 0; i < 3; i++) {
      const got = i < stars;
      const k = clamp((age - 0.8 - i * 0.35) * 4);
      const size = got ? 74 * (2 - backOut(k)) : 56;
      medal(ctx, (i - 1) * 142, 384, 56, '#e2d3c0', '#c5b5a4', 5);
      if (got && k > 0) medal(ctx, (i - 1) * 142, 384, size, '#ffcf3f', INK, 7);
    }
    const lines = [['收入', String(Math.round(day.income * clamp((age - 0.3) * 1.6)))], ['出单', `${day.orders} 单`], ['气跑', `${day.lost} 位`], ['最高连击', String(day.bestCombo)], ['狂点', `${day.taps} 下`]];
    lines.forEach(([name, value], i) => {
      const y = 492 + i * 54;
      text(ctx, name, -200, y, 34, '#8a6350', { align: 'left' });
      text(ctx, value, 200, y, i ? 36 : 48, i ? INK : '#d9502f', { align: 'right' });
    });
    const next = day.plan.goals[stars];
    const tip = stars === 0 ? `差 ${next - day.income} 就过关！钱照拿` : next ? `再赚 ${next - day.income} 就 ${stars + 1} 星！` : '满星！传奇手速！';
    text(ctx, tip, 0, 782, 38, '#d9502f', { max: 460 });
    drawTail(ctx, 0, 1056, 236, { t, mood: stars === 3 ? 'cheer' : stars ? 'happy' : 'panic' });
  });
}

export function drawUpgrades(ctx, g, t, flash) {
  const { save } = session;
  veil(ctx, g, 0.86);
  text(ctx, '收摊买设备', -262, 118, 52, '#fffdf6', { align: 'left', outline: INK, width: 10 });
  box(ctx, 66, 90, 204, 58, 29, '#fff6e2', INK, 5);
  coin(ctx, 98, 119, 21, t * 2);
  text(ctx, String(save.coins), 188, 120, 38, INK, { max: 126 });
  for (const r of cardRects()) {
    const u = UPGRADES[r.key];
    const lv = save.up[r.key] || 0;
    const cost = costOf(r.key);
    const locked = (u.from || 1) > save.day;
    const max = cost === undefined;
    const rich = !locked && !max && cost <= save.coins;
    const s = 1 + (flash[r.key] || 0) * 0.08 + (rich ? wave(t, 5, r.y) * 0.008 : 0);
    at(ctx, r.x + r.w / 2, r.y + r.h / 2, s, s, 0, () => {
      const x = -r.w / 2;
      const y = -r.h / 2;
      box(ctx, x, y, r.w, r.h, 24, locked ? '#b3a59a' : '#fff6e2', rich ? '#ffcf3f' : INK, rich ? 9 : 5);
      box(ctx, x + 12, y + 12, 64, 32, 12, TINT[u.kind]);
      text(ctx, u.kind, x + 44, y + 29, 22, '#fffdf6');
      text(ctx, u.name, x + 88, y + 30, 33, INK, { align: 'left', max: r.w - 100 });
      u.costs.forEach((_, i) => ell(ctx, x + 26 + i * 28, y + 66, 10, 10, i < lv ? '#ff6a4a' : '#dccbb8', INK, 3.5));
      text(ctx, u.effect[lv], 0, y + 98, 25, '#8a6350', { max: r.w - 24 });
      if (!max) {
        line(ctx, [[-9, y + 113], [0, y + 121], [9, y + 113]], '#d9502f', 5);
        text(ctx, u.effect[lv + 1], 0, y + 139, 27, '#d9502f', { max: r.w - 24 });
      }
      box(ctx, x + 14, y + r.h - 56, r.w - 28, 44, 16, rich ? '#6cbf63' : '#a4968b', INK, 4);
      const label = locked ? `第 ${u.from} 天解锁` : max ? '满级' : rich ? `买！ ${cost}` : `${cost}`;
      text(ctx, label, 0, y + r.h - 33, 29, '#fffdf6', { outline: INK, width: 7 });
    });
  }
}
