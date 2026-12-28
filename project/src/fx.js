// 粒子、飘字、金币。数量有硬上限，长时间玩也不会涨。
import { itemIcon } from './bench.js';
import { icon, money } from './art.js';
import { at, backOut, clamp, easeInOut, ell, heart, lerp, star, text } from './draw.js';

const MAX = 90;

export function createFx() {
  let items = [];
  // 彩带和烟雾给递杯、收款和连击字留出位置。
  const add = (item) => {
    const limit = item.drink || item.onLand || item.type === 'text' ? MAX : MAX - 10;
    if (items.length < limit) items.push({ t: 0, ...item });
  };
  const spread = (n, make) => { for (let i = 0; i < n; i++) add(make(i, Math.random(), Math.random())); };

  return {
    clear() { items = []; },
    hearts(x, y) {
      spread(7, (i, a, b) => ({ type: 'heart', x: x + (i % 2 ? 1 : -1) * (62 + a * 22), y: y + 60 + b * 40, vx: (i % 2 ? 1 : -1) * (10 + a * 30), vy: -50 - b * 60, size: 7 + b * 6, dur: 0.9 + a * 0.5, delay: i * 0.05 }));
    },
    sparks(x, y, color = '#ffe28a', n = 8) {
      spread(n, (i, a, b) => {
        const ang = (i / n) * Math.PI * 2 + a;
        return { type: 'star', x, y, vx: Math.cos(ang) * (90 + b * 90), vy: Math.sin(ang) * (90 + b * 90), size: 8 + a * 8, dur: 0.45 + b * 0.25, color };
      });
    },
    puff(x, y, color = 'rgba(255,255,255,.85)', n = 7) {
      spread(n, (i, a, b) => ({ type: 'dot', x, y, vx: (a - 0.5) * 220, vy: (b - 0.7) * 170, size: 10 + a * 12, dur: 0.4 + b * 0.25, color }));
    },
    // 机器出料、收钱时闪一下；图没到就不溅，还有烟雾顶着。
    splash(name, x, y, size) { add({ type: 'splash', name, x, y, size, dur: 0.32, turn: name === 'coins' ? 0 : Math.random() * 6 }); },
    coins(x, y, tx, ty, n, onLand) {
      for (let i = 0; i < n; i++) add({ type: 'coin', x: x + (Math.random() - 0.5) * 70, y, tx, ty, size: 19, dur: 0.62, delay: i * 0.035, lift: 60 + Math.random() * 80, onLand: i === n - 1 ? onLand : null });
    },
    // 从一处抛到另一处：递杯、出料。
    toss(name, x, y, tx, ty, size, { dur = 0.34, lift = 90, onLand = null, drink = false } = {}) { add({ type: 'toss', name, drink, x, y, tx, ty, size, dur, lift, onLand }); },
    say(str, x, y, { size = 38, color = '#fffdf6', outline = '#5a3a2e', dur = 1.1, rise = 56, max = 0 } = {}) {
      add({ type: 'text', str, x, y, size, color, outline, dur, rise, max });
    },
    ring(x, y) { add({ type: 'ring', x, y, size: 40, dur: 0.26 }); },
    confetti(g) {
      const colors = ['#f08d79', '#ffd98a', '#7cc0ae', '#8cc6e0', '#f7bcd0'];
      spread(40, (i, a, b) => ({ type: 'chip', x: g.left + a * (g.right - g.left), y: g.top - 20 - b * 260, vx: (b - 0.5) * 60, vy: 240 + a * 160, size: 9 + b * 7, dur: 3.4, color: colors[i % 5], delay: b * 0.5 }));
    },
    tick(dt) {
      for (let i = items.length - 1; i >= 0; i--) {
        const p = items[i];
        if (p.delay > 0) { p.delay -= dt; continue; }
        p.t += dt;
        if (p.t < p.dur) continue;
        items.splice(i, 1);
        if (p.onLand) p.onLand();
      }
    },
    draw(ctx) {
      for (const p of items) {
        if (p.delay > 0) continue;
        const k = clamp(p.t / p.dur);
        const fade = clamp((1 - k) * 2.5);
        const x = p.x + (p.vx || 0) * p.t;
        const y = p.y + (p.vy || 0) * p.t + (p.g || 0) * p.t * p.t * 0.5;
        ctx.globalAlpha = p.type === 'coin' || p.type === 'toss' ? 1 : fade;
        if (p.type === 'heart') {
          const hx = x + Math.sin(p.t * 7 + p.size) * 8;
          const size = p.size * backOut(k * 4);
          if (!icon(ctx, 'heart', hx, y, size * 2.4)) heart(ctx, hx, y, size, '#f4776c', '#ffffff', 3);
        }
        else if (p.type === 'star') { if (!icon(ctx, 'star', x, y, p.size * (2.8 - k), 1, p.t * 3)) star(ctx, x, y, p.size * (1 - k * 0.5), p.color, p.t * 5); }
        else if (p.type === 'splash') icon(ctx, p.name, x, y, p.size * (0.5 + backOut(k * 3) * 0.5), 1, p.turn);
        else if (p.type === 'dot') ell(ctx, x, y, p.size * (0.6 + k * 0.7), p.size * (0.6 + k * 0.7), p.color);
        else if (p.type === 'ring') ell(ctx, p.x, p.y, p.size * k + 12, p.size * k + 12, null, '#fff6d8', 7 * (1 - k) + 1);
        else if (p.type === 'chip') at(ctx, x + Math.sin(p.t * 4 + p.size) * 18, y, 1, Math.cos(p.t * 9 + p.size), p.t * 3, () => { ctx.fillStyle = p.color; ctx.fillRect(-p.size, -p.size / 2, p.size * 2, p.size); });
        else if (p.type === 'toss') {
          const e = easeInOut(k);
          const arc = 4 * k * (1 - k);
          const tx = lerp(p.x, p.tx, e);
          const ty = lerp(p.y, p.ty, e) - arc * p.lift;
          const rot = Math.sin(k * Math.PI * 2) * (p.drink ? 0.16 : 0.35);
          if (p.drink) {
            const s = p.size / 64 * (1 + arc * 0.14 - k * 0.18);
            ell(ctx, tx, lerp(p.y, p.ty, e) + 30, 26 - 10 * arc, 6, 'rgba(81,38,13,.2)');
            at(ctx, tx, ty, s, s, rot, () => itemIcon(ctx, { kind: p.name }, 0, 0, 1));
          } else icon(ctx, p.name, tx, ty, p.size * (1 + arc * 0.35), 1, rot);
        } else if (p.type === 'coin') {
          const e = easeInOut(k);
          money(ctx, lerp(p.x, p.tx, e), lerp(p.y, p.ty, e) - Math.sin(k * Math.PI) * p.lift, p.size * (1 - 0.4 * e), p.t * 14);
        } else if (p.type === 'text') {
          const s = backOut(clamp(k * 5));
          at(ctx, p.x, p.y - p.rise * k, s, s, 0, () => text(ctx, p.str, 0, 0, p.size, p.color, { outline: p.outline, width: 9, max: p.max }));
        }
      }
      ctx.globalAlpha = 1;
    },
  };
}
