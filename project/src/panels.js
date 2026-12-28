// 备料时的预告板，和结算那一屏（过关选卡、通关、打烊）。只负责画和给出点按区域。
import { icon, panel } from './art.js';
import { itemIcon } from './bench.js';
import { INK, at, backOut, box, clamp, ell, text, wave } from './draw.js';
import { CARDS, MENU, ROUNDS } from './rules.js';
import { drawTail } from './tail.js';

const TINT = { 搓: '#ff8a3c', 客: '#6fb3d6', 赌: '#d9502f' };
export const nextRect = { x: -190, y: 1090, w: 380, h: 108 };
// 有排行榜的平台：打烊那一屏多一个按钮，备料没开始时招牌右边也有入口。
export const endRects = (board) => (board ? { next: { ...nextRect, x: -262, w: 316 }, board: { ...nextRect, x: 70, w: 192 } } : { next: nextRect });
export const boardRect = { x: 144, y: 108, w: 130, h: 60 };
export const cardRects = (offer) => offer.map((key, i) => ({ key, x: -262, y: 490 + i * 186, w: 524, h: 168 }));
const names = (cards) => cards.map((key) => CARDS[key].name).join('、');

export function drawForecast(ctx, g, day, t) {
  const s = day.started ? 1 : backOut(clamp((day.t - 1.3) * 4));
  if (s <= 0) return;
  const { guests, cups, fav } = day.forecast;
  at(ctx, 0, (g.bubble + g.counter) / 2, s, s, 0, () => {
    if (!panel(ctx, 'board', -240, -130, 480, 252, 34, 0.9)) {
      box(ctx, -236, -126, 472, 244, 26, '#4a332b', INK, 7);
      box(ctx, -224, -114, 448, 220, 18, '#3f5a4c');
    }
    text(ctx, `要来 ${guests} 位，点 ${cups} 杯`, 0, -76, 42, '#fff6e2', { max: 420 });
    itemIcon(ctx, { kind: fav }, -118, 4, 1.45 + wave(t, 5) * 0.05);
    text(ctx, `最爱 ${MENU[fav].name}`, 44, -14, 44, '#ffe37a', { max: 250 });
    text(ctx, day.orders.some((order) => order.boss) ? '最后还有大胃王！' : '搓多少，你来赌', 44, 34, 30, '#fff6e2', { max: 250 });
    text(ctx, day.cards.length ? `强化：${names(day.cards)}` : `最多气跑 ${day.allow} 位`, 0, 82, 26, '#b9d3c2', { max: 420 });
  });
}

function veil(ctx, g, a) {
  ctx.fillStyle = `rgba(46,20,14,${a.toFixed(3)})`;
  ctx.fillRect(g.left - 20, g.top - 20, g.right - g.left + 40, g.bottom - g.top + 40);
}

function drawCard(ctx, r, age, i, picked) {
  const s = backOut(clamp((age - 0.35 - i * 0.14) * 4)) * (1 + (picked === r.key ? 0.06 : 0));
  if (s <= 0) return;
  const card = CARDS[r.key];
  at(ctx, 0, r.y + r.h / 2, s, s, 0, () => {
    if (!panel(ctx, picked === r.key ? 'card-gold' : 'card', -r.w / 2, -r.h / 2, r.w, r.h, 44, 0.8)) {
      box(ctx, -r.w / 2, -r.h / 2 + 8, r.w, r.h - 8, 30, '#a5622f', INK, 6);
      box(ctx, -r.w / 2, -r.h / 2, r.w, r.h - 10, 30, picked === r.key ? '#ffe37a' : '#fff6e2', INK, 6);
    }
    const x = -r.w / 2 + 96;
    if (icon(ctx, `card/${r.key}`, x, 0, 112)) {
      ell(ctx, r.w / 2 - 58, -34, 25, 25, TINT[card.tag], INK, 5);
      text(ctx, card.tag, r.w / 2 - 58, -33, 28, '#fffdf6', { outline: INK, width: 6 });
    } else {
      ell(ctx, x, 0, 50, 50, TINT[card.tag], INK, 6);
      text(ctx, card.tag, x, 1, 54, '#fffdf6', { outline: INK, width: 9 });
    }
    text(ctx, card.name, -r.w / 2 + 164, -28, 44, INK, { align: 'left', max: 256 });
    text(ctx, card.text, -r.w / 2 + 164, 26, 29, '#8a4a2c', { align: 'left', max: 318 });
  });
}

function drawButton(ctx, r, label, t, pressed) {
  const s = 1 + wave(t, 8) * 0.03;
  at(ctx, r.x + r.w / 2, r.y + r.h / 2, s, s, 0, () => {
    if (!panel(ctx, 'button', -r.w / 2, -r.h / 2 + pressed * 5, r.w, r.h, 40, 0.8)) {
      box(ctx, -r.w / 2, -r.h / 2 + 8, r.w, r.h - 8, 36, '#a93c31', INK, 6);
      box(ctx, -r.w / 2, -r.h / 2 + pressed * 7, r.w, r.h - 11, 36, '#ff6a4a', INK, 6);
    }
    text(ctx, label, 0, pressed * 7 - 1, 46, '#fffdf6', { outline: INK, width: 10, max: r.w - 40 });
  });
}

export function drawBoardButton(ctx, r, size) {
  at(ctx, r.x + r.w / 2, r.y + r.h / 2, 1, 1, 0, () => {
    box(ctx, -r.w / 2, -r.h / 2 + 5, r.w, r.h - 5, 26, '#c98a1f', INK, 5);
    box(ctx, -r.w / 2, -r.h / 2, r.w, r.h - 8, 26, '#ffd34d', INK, 5);
    text(ctx, '排行榜', 0, -3, size, INK, { max: r.w - 20 });
  });
}

const title = (str, y, size, color) => (ctx) => text(ctx, str, 0, y, size, color, { outline: INK, width: 14, max: 530 });

// 过关：上面是这局成绩，下面三张卡，点一张直接开下一局。
export function drawPick(ctx, g, { day, run, age, t, picked }) {
  veil(ctx, g, clamp(age * 4) * 0.84);
  drawTail(ctx, 0, 262, 230, { t, mood: 'happy' });
  title(`第 ${run.round} 局过关！`, 310, 66, '#ffe37a')(ctx);
  if (day.over) text(ctx, `送走 ${day.served} 位　收入 ${day.income}　${day.bestCombo} 连击`, 0, 376, 32, '#fff6e2', { max: 530 });
  text(ctx, '挑一张，开下一局', 0, 440, 40, '#fffdf6', { outline: INK, width: 9 });
  cardRects(run.offer).forEach((r, i) => drawCard(ctx, r, age, i, picked));
  if (run.cards.length) text(ctx, `已有：${names(run.cards)}`, 0, 1080, 28, '#f3d9b8', { max: 530 });
}

// 一轮结束：通关或打烊。
export function drawEnd(ctx, g, { day, report, best, age, t, pressed, ready, board }) {
  const win = report.kind === 'win';
  veil(ctx, g, clamp(age * 4) * 0.8);
  at(ctx, 0, (1 - backOut(age * 2.2)) * -700, 1, 1, 0, () => {
    box(ctx, -256, 200, 512, 850, 40, '#fff6e2', INK, 8);
    drawTail(ctx, 0, 478, 256, { t, mood: win ? 'happy' : 'sad' });
    title(win ? '六局全过！' : '今天打烊了', 530, 66, win ? '#ffe37a' : '#ff9c8a')(ctx);
    const why = win ? '大胃王都吃饱了' : day.bossLost ? '大胃王气跑了' : `气跑 ${day.lost} 位，超了`;
    text(ctx, why, 0, 600, 34, '#8a6350', { max: 460 });
    const lines = [['打到', `第 ${report.round} / ${ROUNDS} 局`], ['总收入', String(report.score)], ['最好', String(best.score)], ['通关', `${best.wins} 次`]];
    lines.forEach(([name, value], i) => {
      text(ctx, name, -200, 672 + i * 58, 34, '#8a6350', { align: 'left' });
      text(ctx, value, 200, 672 + i * 58, 40, i === 1 ? '#d9502f' : INK, { align: 'right' });
    });
    if (report.record) text(ctx, '新纪录！', 0, 916, 44, '#d9502f');
    if (board) text(ctx, board.status(), 0, 1020, 26, '#c9602f', { max: 460 });
    text(ctx, report.cards.length ? names(report.cards) : '这轮还没拿到强化', 0, 980, 28, '#8a6350', { max: 460 });
  });
  if (!ready) return;
  const r = endRects(board);
  drawButton(ctx, r.next, '再来一轮！', t, pressed);
  if (r.board) drawBoardButton(ctx, r.board, 42);
}
