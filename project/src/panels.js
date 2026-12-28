// 备料时的预告板，和结算那一屏（过关选卡、通关、打烊）。只负责画和给出点按区域。
import { COLORS, button, key, paper, ribbon, seal, shadow, surface, title } from './skin.js';
import { money, panel } from './art.js';
import { itemIcon } from './bench.js';
import { INK, at, backOut, box, clamp, easeInOut, easeOut, ell, line, paw, shape, star, text, wave } from './draw.js';
import { boneIcon, glyph } from './glyphs.js';
import { RARE } from './menu.js';
import { CARDS, COMBOS, combosOf } from './rogue.js';
import { ROUNDS } from './rules.js';
import { drawTail } from './tail.js';

export const endRects = { next: { x: -262, y: 1090, w: 330, h: 108 }, menu: { x: 82, y: 1090, w: 180, h: 108 } };
export const rerollRect = { x: 162, y: 344, w: 100, h: 100 };
// 顶栏左边的局数牌，点按区比画出来的大一圈。
export const homeRect = { x: -274, y: 0, w: 120, h: 98 };
export const cardRects = (offer) => offer.map((key, i) => ({ key, x: -262, y: 490 + i * 186, w: 524, h: 168 }));

// wait：开场字还在的时候先不出来。
export function drawForecast(ctx, g, day, t, wait) {
  const s = day.started ? 1 : backOut(clamp((day.t - wait) * 4));
  if (s <= 0) return;
  const kinds = day.plan.menu;
  const cups = day.orders.flatMap((order) => order.items);
  const wide = 104 * kinds.length + 44;
  at(ctx, 0, (g.sill + g.counter) / 2 + 14, s, s, 0, () => {
    if (!panel(ctx, 'board', -wide / 2, -92, wide, 184, 34, 0.9)) {
      box(ctx, -wide / 2, -92, wide, 184, 26, '#4a332b', INK, 7);
      surface(ctx, -wide / 2 + 12, -80, wide - 24, 160, 18, { top: COLORS.darkTop, bottom: COLORS.darkBottom, shadow: false, shine: false });
    }
    kinds.forEach((kind, i) => {
      const x = (i - (kinds.length - 1) / 2) * 104;
      const top = kind === day.forecast.fav;
      itemIcon(ctx, { kind }, x, -18, (top ? 1.36 : 1.16) + wave(t, 4, i) * 0.03);
      text(ctx, `×${cups.filter((item) => item.kind === kind).length}`, x, 50, 36, top ? '#ffe37a' : '#fff6e2');
    });
  });
}

function veil(ctx, g, a) {
  ctx.fillStyle = `rgba(46,20,14,${a.toFixed(3)})`;
  ctx.fillRect(g.left - 20, g.top - 20, g.right - g.left + 40, g.bottom - g.top + 40);
}

// 稀有的有蓝边，传说的有金边和一道扫过的光。
const GLOW = [null, '#5fb4e6', '#ffb52e'];

function drawCard(ctx, r, { cards, age, i, t, picked }) {
  const chosen = picked === r.key;
  // 三张卡按顺序从背面翻开，最后一张也在防误触期结束前落定。
  const elapsed = age - 0.26 - i * 0.14;
  if (elapsed <= 0) return;
  const turn = easeInOut((elapsed - 0.1) / 0.32);
  const width = Math.max(0.018, Math.abs(Math.cos(turn * Math.PI)));
  const s = backOut(elapsed / 0.25) * (chosen ? 1.06 : picked ? 0.94 : 1);
  const card = CARDS[r.key];
  const tilt = card.rare === 2 ? wave(t, 2.6, i) * 0.008 : 0;
  ctx.globalAlpha = picked && !chosen ? 0.45 : 1;
  at(ctx, 0, r.y + r.h / 2, s * width, s, tilt, () => {
    const x = -r.w / 2;
    const y = -r.h / 2;
    shadow(ctx, x, y, r.w, r.h, 30);
    if (turn < 0.5) {
      paper(ctx, x, y, r.w, r.h, 30, { top: COLORS.tealTop, bottom: COLORS.tealBottom, shadow: false });
      box(ctx, x + 14, y + 14, r.w - 28, r.h - 28, 20, null, '#fff0c7', 4);
      paw(ctx, 0, 0, 56, '#fff0c7');
      for (const d of [-1, 1]) star(ctx, d * 132, 0, 19, '#ffe37a');
      return;
    }
    if (card.rare) box(ctx, x - 7, y - 7, r.w + 14, r.h + 14, 34, GLOW[card.rare]);
    if (!panel(ctx, chosen || card.rare === 2 ? 'card-gold' : 'card', x, y, r.w, r.h, 44, 0.8)) paper(ctx, x, y, r.w, r.h, 30, { top: RARE[card.rare], bottom: GLOW[card.rare] || COLORS.paperBottom, shadow: false });
    if (card.rare === 2) {
      const k = (t * 0.55 + i * 0.3) % 1.6;
      const sx = x + 24 + k * (r.w - 110);
      if (k < 1) shape(ctx, [[sx + 34, y + 14], [sx + 66, y + 14], [sx + 32, -y - 14], [sx, -y - 14]], `rgba(255,255,255,${(Math.sin(k * Math.PI) * 0.5).toFixed(2)})`);
    }
    glyph(ctx, r.key, x + 92, wave(t, 3, i) * 3, 112);
    text(ctx, card.name, x + 164, -28, 44, INK, { align: 'left', max: 200 });
    text(ctx, card.text, x + 164, 26, 29, '#8a4a2c', { align: 'left', max: 322 });
    // 拿了就能凑成组合，直接写出来。
    const had = combosOf(cards);
    const fresh = combosOf([...cards, r.key]).find((key) => !had.includes(key));
    if (fresh) {
      const beat = 1 + Math.abs(wave(t, 5)) * 0.06;
      at(ctx, r.w / 2 - 84, y + 30, beat, beat, 0.06, () => {
        button(ctx, -72, -22, 144, 44, 22);
        text(ctx, COMBOS[fresh].name, 0, 1, 28, '#fffdf6', { max: 124 });
      });
    }
  });
  ctx.globalAlpha = 1;
}

function drawButton(ctx, r, label, t, pressed, skin = 'button') {
  const s = 1 + (skin === 'button' ? wave(t, 8) * 0.02 : 0);
  at(ctx, r.x + r.w / 2, r.y + r.h / 2, s, s, 0, () => {
    if (!panel(ctx, skin, -r.w / 2, -r.h / 2 + pressed * 5, r.w, r.h, 40, 0.8)) {
      const face = skin === 'button' ? button : key;
      face(ctx, -r.w / 2, -r.h / 2, r.w, r.h - 7, 36, pressed);
    }
    text(ctx, label, 0, pressed * 7 - 2, 46, '#fffdf6', { outline: INK, width: 10, max: r.w - 36 });
  });
}

function earned(ctx, x, y, size, coins, bones) {
  money(ctx, x, y, size * 0.5);
  text(ctx, `+${coins}`, x + size * 0.7, y + 2, size, '#ffe37a', { align: 'left', outline: INK, width: 10, max: 130 });
  boneIcon(ctx, x + 190, y, size * 1.1);
  text(ctx, `+${bones}`, x + 190 + size * 0.75, y + 2, size, '#fffdf6', { align: 'left', outline: INK, width: 10 });
}

// 过关：上面是这局挣的，下面三张卡，点一张直接开下一局。
export function drawPick(ctx, g, { day, run, report, age, t, picked, first, pressed }) {
  veil(ctx, g, clamp(age * 4) * 0.9);
  const s = backOut(clamp(age * 4));
  // 店长趴在横幅后面，下半身让横幅挡住。
  drawTail(ctx, 0, 262 + (1 - s) * 120, 210, { t, mood: 'happy' });
  at(ctx, 0, 272, s, s, 0, () => {
    ribbon(ctx, -216, -44, 432, 88);
    title(ctx, `第 ${run.round} 局过关`, 0, 1, 56, { fill: COLORS.white, width: 13, max: 400 });
  });
  if (report && day.over) earned(ctx, run.rolls ? -230 : -150, 398, 46, day.income + report.interest, report.bones);
  if (run.rolls && !picked) {
    const r = rerollRect;
    at(ctx, r.x + r.w / 2, r.y + r.h / 2, 1 - pressed * 0.1, 1 - pressed * 0.1, 0, () => {
      seal(ctx, 0, 0, 44, '#ffedc9');
      glyph(ctx, 'shuffle', -2, 0, 58);
      ell(ctx, 32, 28, 18, 18, '#ff6a4a', INK, 4);
      text(ctx, String(run.rolls), 32, 29, 26, '#fffdf6');
    });
  }
  if (first && run.round === 1 && !picked) text(ctx, '选一张强化，直接开下一局', 0, 453, 30, '#fff6e2', { outline: INK, width: 6 });
  cardRects(run.offer).forEach((r, i) => drawCard(ctx, r, { cards: run.cards, age, i, t, picked }));
  const gap = Math.min(72, 500 / Math.max(1, run.cards.length));
  run.cards.forEach((key, i) => glyph(ctx, key, (i - (run.cards.length - 1) / 2) * gap, 1096, 58));
}

// 一轮结束：通关或打烊。店长从卡片上沿探出来。
export function drawEnd(ctx, g, { report, best, age, t, pressed, ready, board }) {
  const win = report.kind === 'win';
  veil(ctx, g, clamp(age * 4) * 0.8);
  at(ctx, 0, (1 - backOut(age * 2.2)) * -900, 1, 1, 0, () => {
    drawTail(ctx, 0, 330, 250, { t, mood: win || report.record ? 'happy' : 'sad' });
    paper(ctx, -256, 290, 512, board ? 760 : 690, 40, { lineWidth: 7 });
    title(ctx, win ? '六局全过' : '今天打烊了', 0, 366, 66, { fill: win ? '#ffe37a' : '#ff9c8a', width: 14, max: 470 });
    for (let i = 0; i < ROUNDS; i++) {
      const done = i < report.round - (win ? 0 : 1);
      ell(ctx, (i - (ROUNDS - 1) / 2) * 52, 444, 15, 15, done ? '#6cbf63' : i === report.round - 1 ? '#ee4f3f' : '#e2d3c0', INK, 5);
      if (done) line(ctx, [[(i - (ROUNDS - 1) / 2) * 52 - 6, 444], [(i - (ROUNDS - 1) / 2) * 52 - 1, 450], [(i - (ROUNDS - 1) / 2) * 52 + 7, 437]], '#fffdf6', 4);
    }
    // 收入从零滚上去。
    const shown = Math.round(report.score * easeOut(clamp((age - 0.4) / 1.1)));
    money(ctx, -120, 548, 40, age < 1.5 ? age * 9 : 0);
    text(ctx, String(shown), -62, 552, 88, '#d9502f', { align: 'left', max: 280 });
    const beat = 1 + Math.abs(wave(t, 6)) * 0.08;
    if (report.record) at(ctx, 0, 636, beat, beat, -0.04, () => text(ctx, '新纪录', 0, 0, 46, '#ffe37a', { outline: '#c9301f', width: 12 }));
    else text(ctx, `最好 ${best.score}`, 0, 636, 34, '#8a6350');
    boneIcon(ctx, -58, 724, 66);
    text(ctx, `+${report.bones}`, 0, 727, 60, INK, { align: 'left' });
    if (report.unlocked) {
      text(ctx, '解锁更难的一天', 26, 800, 34, '#d9502f');
      glyph(ctx, 'hard', -116, 796, 46);
    }
    const gap = Math.min(76, 440 / Math.max(1, report.cards.length));
    report.cards.forEach((key, i) => glyph(ctx, key, (i - (report.cards.length - 1) / 2) * gap, 890, 66));
    if (board) text(ctx, board.status(), 0, 996, 28, '#c9602f', { max: 460 });
  });
  if (!ready) return;
  drawButton(ctx, endRects.next, '再来一轮', t, pressed);
  drawButton(ctx, endRects.menu, '升级', t, 0, 'key');
}
