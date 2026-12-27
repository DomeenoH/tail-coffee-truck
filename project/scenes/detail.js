// 详情：完整一天。开摊 → 95 秒出餐 → 收摊结算 → 再来一天。冷启动也能直接玩。
import { createDay } from '../src/day.js';
import { INK, at, backOut, box, clamp, coin, easeOut, ell, paw, star, text, wave } from '../src/draw.js';
import { session, takeFeedOrder } from '../src/session.js';
import { createShop } from '../src/shop.js';
import { play } from '../src/sound.js';

const WORDS = { S: '传说级咖啡师！', A: '客人都爱你！', B: '越来越顺手啦', C: '慢慢来，也很棒' };
const GRADE = { S: '#f7b53c', A: '#f08d79', B: '#76b9aa', C: '#8cc6e0' };
const OPENING = 1.5;

export function createScene(app) {
  const shop = createShop('detail');
  let opening = 0;
  let closing = 0;
  let record = false;
  let stamped = false;
  let pressed = 0;
  let t = 0;

  const panel = () => ({ w: shop.layout.w - 8, h: 790, y: (shop.layout.h - 790) / 2 });
  const again = () => { const r = panel(); return { x: -170, y: r.y + r.h - 138, w: 340, h: 100 }; };

  function newDay() {
    opening = OPENING;
    closing = 0;
    stamped = false;
    session.detailDay = createDay({
      first: takeFeedOrder(),
      emit(type, data) {
        if (type === 'over') finish();
        shop.emit(type, data);
      },
    });
    shop.open(session.detailDay);
    shop.say('开门营业，汪！', 2.2);
  }

  function finish() {
    const { income } = session.detailDay;
    record = income > session.best;
    if (record) { session.best = income; app.saveBest(); }
    play('done');
  }

  function drawOpening(ctx) {
    const g = shop.layout;
    const k = 1 - opening / OPENING;
    const s = backOut(clamp(k * 3)) * (k > 0.82 ? 1 - (k - 0.82) / 0.18 : 1);
    if (s <= 0) return;
    at(ctx, 0, g.counter + 104, s, s, wave(t, 6) * 0.02, () => {
      box(ctx, -190, -74, 380, 148, 40, '#fff6e2', INK, 7);
      text(ctx, '11:00 开摊啦！', 0, -20, 46, '#d9705f', { max: 330 });
      text(ctx, '看气泡做咖啡，先救着急的', 0, 34, 28, INK, { max: 340 });
    });
  }

  function row(ctx, label, value, y, k) {
    if (k <= 0) return;
    const half = panel().w / 2 - 42;
    ctx.globalAlpha = clamp(k * 2);
    box(ctx, -half, y - 32, half * 2, 64, 22, '#fdebcf');
    text(ctx, label, -half + 24, y + 1, 32, '#8a6350', { align: 'left' });
    text(ctx, value, half - 24, y + 1, 38, INK, { align: 'right' });
    ctx.globalAlpha = 1;
  }

  function drawResult(ctx) {
    const g = shop.layout;
    const day = session.detailDay;
    const r = panel();
    const fade = clamp(closing * 2.5);
    ctx.fillStyle = `rgba(70,46,52,${(0.46 * fade).toFixed(3)})`;
    ctx.fillRect(g.left, g.top, g.right - g.left, g.bottom - g.top);
    at(ctx, 0, (1 - backOut(clamp(closing * 1.8))) * 900, 1, 1, 0, () => {
      box(ctx, -r.w / 2, r.y + 10, r.w, r.h, 48, '#c9604f', INK, 7);
      box(ctx, -r.w / 2, r.y, r.w, r.h - 6, 48, '#fff8ea', INK, 7);
      box(ctx, -150, r.y - 38, 300, 76, 34, '#5fa796', INK, 6);
      text(ctx, '18:00 收摊', 0, r.y + 1, 38, '#fff6e0');
      const count = Math.round(day.income * easeOut((closing - 0.6) / 0.9));
      coin(ctx, -r.w / 2 + 82, r.y + 132, 36, closing * 5 * clamp(1.6 - closing));
      text(ctx, String(count), -r.w / 2 + 132, r.y + 134, 76, '#d9705f', { align: 'left', max: 170 });
      text(ctx, '今日收入', -r.w / 2 + 48, r.y + 206, 30, '#8a6350', { align: 'left' });
      row(ctx, '出杯', `${day.cups} 杯`, r.y + 286, closing - 1.0);
      row(ctx, '最高连击', `${day.bestCombo} 连`, r.y + 362, closing - 1.2);
      row(ctx, '没等到的客人', `${day.lost} 位`, r.y + 438, closing - 1.4);
      const grade = day.grade();
      const k = clamp((closing - 1.6) * 3);
      if (k > 0) {
        const s = 2.2 - 1.2 * backOut(k);
        ctx.globalAlpha = clamp(k * 3);
        at(ctx, r.w / 2 - 116, r.y + 144, s, s, -0.14, () => {
          ell(ctx, 0, 0, 84, 84, GRADE[grade], INK, 7);
          ell(ctx, 0, 0, 68, 68, null, 'rgba(255,255,255,.7)', 5);
          text(ctx, grade, 0, 5, 104, '#fffdf6', { outline: INK, width: 11 });
        });
        text(ctx, WORDS[grade], 0, r.y + 520, 42, INK, { max: r.w - 60 });
        const best = record ? '新纪录！' : `最好成绩 ${session.best}`;
        text(ctx, best, 0, r.y + 580, 32, record ? '#d9705f' : '#8a6350');
        if (record) for (const side of [-1, 1]) star(ctx, side * 96, r.y + 579, 15, '#f7bf4f', t * 2 * side);
        ctx.globalAlpha = 1;
      }
      if (closing > 1.9) {
        const b = again();
        const p = 1 + wave(t, 5) * 0.018;
        at(ctx, 0, b.y + b.h / 2, p, p, 0, () => {
          box(ctx, -b.w / 2, -b.h / 2 + 8, b.w, b.h - 8, 40, '#549565', INK, 6);
          box(ctx, -b.w / 2, -b.h / 2 + pressed * 7, b.w, b.h - 11, 40, '#7fc28d', INK, 6);
          paw(ctx, -112, -2 + pressed * 7, 20, '#f3fff0');
          text(ctx, '再来一天', 22, -1 + pressed * 7, 44, '#fffdf6', { outline: INK, width: 9 });
        });
      }
    });
  }

  return {
    shop,
    mount() { if (!session.detailDay || session.detailDay.over) newDay(); },
    unmount() {},
    tick(dt) {
      t += dt;
      pressed = Math.max(0, pressed - dt * 5);
      opening = Math.max(0, opening - dt);
      if (session.detailDay.over) {
        closing += dt;
        if (!stamped && closing > 1.9) {
          stamped = true;
          play('paw');
          if (session.detailDay.grade() !== 'C') shop.fx.confetti(shop.layout);
        }
      }
      shop.tick(dt);
    },
    draw(ctx) {
      shop.drawWorld(ctx);
      shop.drawWork(ctx);
      if (opening > 0) drawOpening(ctx);
      if (closing > 0) drawResult(ctx);
      shop.drawFx(ctx);
    },
    pointer(type, p, event) {
      if (type !== 'pointerdown' || !app.canTap(event)) return;
      if (!session.detailDay.over) { shop.tap(p); return; }
      const b = again();
      if (closing > 1.9 && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        play('tap');
        pressed = 1;
        newDay();
      }
    },
  };
}
