// 工作台：咖啡机、杯子、奶泡壶，以及六个操作按钮。
import { INK, TAU, at, backOut, bone, box, clamp, easeInOut, ell, heart, lerp, line, paw, shape, text, wave } from './draw.js';
import { ACT, ACTS, amount } from './rules.js';

const LIQUID = { coffee: '#7b4a2e', crema: '#c98d53', latte: '#d9ab7c', strong: '#b98253', cocoa: '#9b5f42', milk: '#fff7ea' };
const CUP_H = 118;

function machine(ctx, busy, t) {
  const buzz = busy ? wave(t, 60) * 1.4 : 0;
  at(ctx, buzz, 0, 1, 1, 0, () => {
    box(ctx, -78, -194, 156, 60, 20, '#e2796a', INK, 6);
    box(ctx, -66, -184, 132, 14, 7, '#f3a090');
    ell(ctx, -46, -156, 11, 11, '#fff6e0', INK, 4);
    line(ctx, [[-46, -156], [-46 + Math.cos(busy ? t * 9 : -2) * 7, -156 + Math.sin(busy ? t * 9 : -2) * 7]], '#d4482a', 3);
    ell(ctx, 48, -156, 8, 8, busy && Math.sin(t * 20) > 0 ? '#fff2a0' : '#8fd0a4', INK, 4);
    box(ctx, -25, -138, 50, 17, 7, '#6d5751', INK, 5);
    box(ctx, -10, -124, 20, 12, 4, '#8a716a', INK, 4);
  });
}

function machineLegs(ctx) {
  box(ctx, -78, -150, 24, 156, 8, '#c9604f', INK, 6);
  box(ctx, 54, -150, 24, 156, 8, '#c9604f', INK, 6);
  box(ctx, -86, 0, 172, 20, 10, '#6d5751', INK, 6);
}

// 杯壁在高度 h（0 底 1 顶）处的半宽
const wall = (h) => lerp(33, 45, h);

function cupBack(ctx) {
  shape(ctx, [[-33, 0], [-45, -CUP_H], [45, -CUP_H], [33, 0], [0, 10, -33, 0]], 'rgba(255,253,246,.78)');
}

function liquid(ctx, from, to, color, t, slosh) {
  if (to - from < 0.01) return;
  const y0 = -4 - from * (CUP_H - 12);
  const y1 = -4 - to * (CUP_H - 12);
  const a = wall(from) - 5;
  const b = wall(to) - 5;
  const tilt = slosh * 7 + wave(t, 7) * 1.2;
  shape(ctx, [[-a, y0], [-b, y1 + tilt], [-b * 0.3, y1 - 4 + tilt * 0.4, 0, y1], [b * 0.3, y1 + 4 - tilt * 0.4, b, y1 - tilt], [a, y0], [0, y0 + (from ? 3 : 9), -a, y0]], color);
}

function drink(ctx, order, t, slosh) {
  const { drink: kind } = order;
  const brew = amount(order, 'brew');
  const pour = amount(order, 'pour');
  const coffee = kind === 'americano' ? brew * 0.82 : kind === 'strong' ? brew * 0.24 : brew * 0.36;
  if (kind === 'cocoa') {
    liquid(ctx, 0, pour * 0.68, LIQUID.cocoa, t, slosh);
    liquid(ctx, pour * 0.68, pour * 0.88, LIQUID.milk, t, slosh);
    return 0.88 * pour;
  }
  const top = coffee + pour * (0.7 - coffee);
  const mixed = kind === 'strong' ? LIQUID.strong : LIQUID.latte;
  liquid(ctx, 0, coffee, LIQUID.coffee, t, slosh);
  if (brew > 0) liquid(ctx, Math.max(0, coffee - 0.06), coffee, LIQUID.crema, t, slosh);
  if (pour > 0) {
    liquid(ctx, coffee * 0.72 * (1 - pour * 0.4), top, mixed, t, slosh);
    liquid(ctx, top, top + pour * 0.18, LIQUID.milk, t, slosh);
  }
  return top + pour * 0.18;
}

function extras(ctx, order, level, t) {
  if (level < 0.3) return;
  const y = -4 - level * (CUP_H - 12);
  if (order.note === 'foam' && amount(order, 'pour') > 0) for (const x of [-20, 0, 19]) ell(ctx, x, y - 3 + wave(t, 5, x), 13, 10, LIQUID.milk);
  if (order.drink !== 'americano' || order.note === 'noice') return;
  for (const [x, dy, r] of [[-15, 16, 0.3], [14, 30, -0.4]]) {
    at(ctx, x, y + dy + wave(t, 3, x) * 2, 1, 1, r, () => box(ctx, -10, -10, 20, 20, 5, 'rgba(235,248,255,.62)', 'rgba(255,255,255,.9)', 2.5));
  }
}

function cupFront(ctx) {
  shape(ctx, [[-33, 0], [-45, -CUP_H], [45, -CUP_H], [33, 0], [0, 10, -33, 0]], null, INK, 5.5);
  ell(ctx, 0, -CUP_H, 45, 8, null, INK, 5);
  line(ctx, [[-34, -CUP_H + 26], [-27, -26]], 'rgba(255,255,255,.75)', 6);
}

function lid(ctx, order) {
  const p = amount(order, 'lid');
  if (p <= 0) return;
  const y = -CUP_H - (1 - backOut(clamp(p * 1.25))) * 90;
  shape(ctx, [[-50, y + 6], [-50, y - 8], [-38, y - 10], [-34, y - 25], [34, y - 25], [38, y - 10], [50, y - 8], [50, y + 6], [0, y + 15, -50, y + 6]], '#fff8ea', INK, 5.5);
  line(ctx, [[-37, y - 8], [37, y - 8]], '#e8d2b4', 4);
  ell(ctx, 14, y - 25, 8, 3, '#8a5a45');
}

function sleeve(ctx, order) {
  const p = amount(order, 'paw');
  if (p <= 0) return;
  const s = lerp(1.9, 1, backOut(clamp(p * 1.3)));
  const a = clamp(p * 3);
  ctx.globalAlpha = a;
  at(ctx, 0, -52, s, s, -0.12 * (1 - p), () => {
    ell(ctx, 0, 0, 26, 26, '#ffd98a', INK, 4.5);
    paw(ctx, 0, 1, 17, '#d9705f');
  });
  ctx.globalAlpha = 1;
}

export function drawCup(ctx, order, t, slosh = 0) {
  cupBack(ctx);
  const level = drink(ctx, order, t, slosh);
  extras(ctx, order, level, t);
  cupFront(ctx);
  lid(ctx, order);
  sleeve(ctx, order);
  if (order.note === 'bone' && amount(order, 'paw') >= 1) bone(ctx, 48, -22, 0.8, -0.9);
}

function jug(ctx, t, frothing, fill, tilt) {
  at(ctx, 0, 0, 1, 1, tilt, () => {
    line(ctx, [[36, -66], [66, -66, 62, -28], [58, -14, 34, -16]], INK, 15);
    line(ctx, [[36, -66], [66, -66, 62, -28], [58, -14, 34, -16]], '#c9d3d6', 7);
    shape(ctx, [[-34, -86], [-50, -92, -54, -80], [-40, -66, -40, -56], [-46, -20, -44, 0], [44, 0], [46, -20, 38, -56], [36, -86], [-34, -86]], '#dfe7e8', INK, 5.5);
    line(ctx, [[-28, -60], [-34, -30, -33, -14]], '#ffffff', 7);
    if (fill > 0) {
      ell(ctx, 0, -86, 34, 9, LIQUID.milk, INK, 4);
      for (let i = 0; i < 6; i++) {
        const a = (frothing ? t * 11 : 0) + (i / 6) * TAU;
        const r = 8 + 8 * fill;
        ell(ctx, Math.cos(a) * 20, -90 - fill * 10 + Math.sin(a) * 5, r, r * 0.8, i % 2 ? '#fffdf6' : '#fdeed8');
      }
      ell(ctx, 0, -96 - fill * 9, 14 * fill + 4, 10 * fill + 3, '#ffffff');
    } else {
      ell(ctx, 0, -86, 34, 8, '#a9b7bb', INK, 4);
    }
  });
}

// 返回杯子当前位置，特效从那里冒出来。
export function benchScene(ctx, g, order, t, slosh, targetX) {
  const base = g.base;
  const cx = -g.w * 0.21;
  const jx = g.w * 0.26;
  const act = order && order.busy ? order.busy.act : null;
  const p = order && order.busy ? clamp(order.busy.t / order.busy.dur) : 0;
  const cup = { x: cx, y: base - 2, s: 1 };
  if (act === 'serve') {
    const k = easeInOut(p);
    cup.x = lerp(cx, targetX, k);
    cup.y = lerp(base - 2, g.counter - 6, k) - Math.sin(k * Math.PI) * 60;
    cup.s = lerp(1, 0.72, k);
  }
  ell(ctx, cx, base + 14, 104, 14, 'rgba(120,68,42,.22)');
  at(ctx, cx, base, 1, 1, 0, () => machineLegs(ctx));

  // 奶泡壶
  const froth = order ? amount(order, 'froth') : 0;
  const pour = order ? amount(order, 'pour') : 0;
  const usesMilk = !order || order.steps.includes('froth');
  const tipping = act === 'pour' ? Math.sin(clamp(p * 1.15) * Math.PI) ** 0.5 : 0;
  const drawJug = () => at(ctx, lerp(jx, cx + 86, tipping), lerp(base + 8, base - 112, tipping), usesMilk ? 1 : 0.92, usesMilk ? 1 : 0.92, 0, () => {
    if (!tipping) ell(ctx, 4, 4, 58, 11, 'rgba(120,68,42,.22)');
    jug(ctx, t, act === 'froth', pour >= 1 ? 0 : froth * (1 - pour), -tipping * 0.95);
    if (act === 'froth') {
      box(ctx, 8, -176 + wave(t, 30) * 2, 11, 92, 5, '#b7c2c5', INK, 4);
      for (let i = 0; i < 3; i++) {
        const u = (t * 1.3 + i / 3) % 1;
        ell(ctx, wave(t, 4, i * 2) * 20, -112 - u * 74, 9 + u * 10, 9 + u * 10, `rgba(255,255,255,${(0.6 * (1 - u)).toFixed(3)})`);
      }
    }
  });
  if (!tipping) drawJug();

  if (act === 'brew') {
    const sway = wave(t, 34) * 1.6;
    for (const x of [-7, 7]) line(ctx, [[cx + x, base - 114], [cx + x + sway, base - 60], [cx + x, base - 12]], LIQUID.coffee, 6);
  }
  if (act === 'pour') line(ctx, [[cx + 38, base - 176], [cx + 6, base - 160, cx + 4, base - 24]], LIQUID.milk, 12);
  if (order) {
    const wob = act === 'brew' ? wave(t, 50) * 0.012 : slosh * 0.09;
    at(ctx, cup.x, cup.y, cup.s, cup.s, wob, () => drawCup(ctx, order, t, slosh));
  }
  if (act !== 'serve') {
    at(ctx, cx, base, 1, 1, 0, () => machine(ctx, act === 'brew', t));
  } else {
    // 递出时杯子要从机器前面滑过去
    at(ctx, cx, base, 1, 1, 0, () => machine(ctx, false, t));
    at(ctx, cup.x, cup.y, cup.s, cup.s, slosh * 0.09, () => drawCup(ctx, order, t, slosh));
  }
  if (tipping) drawJug();
  if (act === 'brew') {
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.9 + i / 4) % 1;
      ell(ctx, cx + (i % 2 ? 1 : -1) * (30 + u * 16), base - 200 - u * 60, 9 + u * 13, 9 + u * 13, `rgba(255,255,255,${(0.6 * (1 - u)).toFixed(3)})`);
    }
  }
  return { x: cup.x, y: cup.y - 60, jugX: jx, top: base - 200 };
}

const STYLE = {
  brew: ['#c98a5b', '#a5693f', '#ffe9cf'],
  froth: ['#8cc6e0', '#5f9dba', '#f2fbff'],
  pour: ['#f6d9a8', '#cfa568', '#fffaf0'],
  lid: ['#f3b08a', '#cd7f58', '#fff3e6'],
  paw: ['#f59a8b', '#cf6a5b', '#fff0ea'],
  serve: ['#7fc28d', '#549565', '#f3fff0'],
};

function icon(ctx, act, ink) {
  if (act === 'brew') {
    shape(ctx, [[0, -30], [24, 0, 17, 14], [0, 34, -17, 14], [-24, 0, 0, -30]], '#7b4a2e', INK, 4.5);
    line(ctx, [[-8, 10], [-6, 17, 2, 18]], '#d9a878', 4.5);
  } else if (act === 'froth') {
    for (const [x, y, r] of [[-17, 9, 14], [17, 9, 14], [0, -5, 18]]) ell(ctx, x, y, r, r, '#ffffff', INK, 4.5);
    ell(ctx, 0, 8, 19, 12, '#ffffff');
  } else if (act === 'pour') {
    at(ctx, 5, -3, 0.42, 0.42, -0.5, () => {
      line(ctx, [[36, 14], [72, 14, 62, 56], [56, 70, 34, 66]], INK, 13);
      shape(ctx, [[-34, -30], [-56, -36, -54, -22], [-40, -8, -40, 4], [-46, 40, -44, 58], [44, 58], [46, 40, 36, -30]], '#ffffff', INK, 11);
    });
    line(ctx, [[-25, 2], [-29, 20, -27, 28]], '#ffffff', 7);
  } else if (act === 'lid') {
    shape(ctx, [[-31, 14], [-31, 3], [-22, 1], [-18, -15], [18, -15], [22, 1], [31, 3], [31, 14]], '#fffaf0', INK, 4.5);
    line(ctx, [[-19, 2], [19, 2]], '#dcbf9c', 3.5);
  } else if (act === 'paw') {
    paw(ctx, 0, 2, 27, ink);
  } else {
    at(ctx, 0, 0, 1, 1, 0, () => {
      shape(ctx, [[-13, 24], [-19, -12], [19, -12], [13, 24]], '#fffaf0', INK, 4.5);
      shape(ctx, [[-22, -10], [-18, -22], [18, -22], [22, -10]], '#ffd98a', INK, 4.5);
      heart(ctx, 0, 5, 7, '#ee6f62');
    });
  }
}

export function buttonRects(g) {
  const gap = 12;
  const w = (g.w - gap * 2) / 3;
  const h = 124;
  return ACTS.map((act, i) => ({ act, x: -g.w / 2 + (i % 3) * (w + gap), y: g.buttons + Math.floor(i / 3) * (h + gap), w, h }));
}

// fx: { press: {act: 0..1}, shake: {act: 0..1} }，queued 表示已经预存的下一步
export function drawButtons(ctx, g, rects, order, want, t, fx) {
  for (const r of rects) {
    const [face, side, light] = STYLE[r.act];
    const hot = r.act === want;
    const busy = order && order.busy && order.busy.act === r.act;
    const press = fx.press[r.act] || 0;
    const shake = fx.shake[r.act] ? wave(t, 60) * 7 * fx.shake[r.act] : 0;
    const pulse = hot && !press ? 1 + wave(t, 7) * 0.022 : 1;
    const drop = press * 8;
    ctx.globalAlpha = !order || (want && !hot && !busy && !press) ? 0.62 : 1;
    at(ctx, r.x + r.w / 2 + shake, r.y + r.h / 2, pulse, pulse, 0, () => {
      const x = -r.w / 2;
      const y = -r.h / 2;
      if (hot) box(ctx, x - 7, y - 7, r.w + 14, r.h + 14, 34, `rgba(255,236,150,${(0.6 + wave(t, 7) * 0.25).toFixed(3)})`);
      box(ctx, x, y + 8, r.w, r.h - 8, 28, side, INK, 5);
      box(ctx, x, y + drop, r.w, r.h - 10, 28, face, INK, 5);
      box(ctx, x + 14, y + drop + 8, r.w - 28, 9, 5, 'rgba(255,255,255,.4)');
      const k = r.h > 100 ? 1 : 0.74;
      at(ctx, 0, y + drop + r.h * 0.37, k, k, hot ? wave(t, 7) * 0.05 : 0, () => icon(ctx, r.act, light));
      text(ctx, ACT[r.act].name, 0, y + drop + r.h * 0.75, r.h > 100 ? 31 : 26, '#fffdf6', { outline: INK, width: 7, max: r.w - 16 });
      if (busy) {
        const p = clamp(order.busy.t / order.busy.dur);
        box(ctx, x + 12, y + r.h - 16, r.w - 24, 9, 5, 'rgba(90,58,46,.35)');
        box(ctx, x + 12, y + r.h - 16, Math.max(9, (r.w - 24) * p), 9, 5, '#fff3b0');
      }
    });
    ctx.globalAlpha = 1;
  }
}

// Feed 的大按钮：永远显示下一步，点它或点工作台都行。
export function drawActionButton(ctx, r, order, act, t, press) {
  const [face, side, light] = STYLE[act || 'serve'];
  const pulse = act && !press ? 1 + wave(t, 6) * 0.025 : 1;
  ctx.globalAlpha = act ? 1 : 0.7;
  at(ctx, r.x + r.w / 2, r.y + r.h / 2, pulse, pulse, 0, () => {
    const x = -r.w / 2;
    const y = -r.h / 2;
    if (act) box(ctx, x - 8, y - 8, r.w + 16, r.h + 16, 48, `rgba(255,236,150,${(0.6 + wave(t, 6) * 0.3).toFixed(3)})`);
    box(ctx, x, y + 9, r.w, r.h - 9, 40, side, INK, 6);
    box(ctx, x, y + press * 8, r.w, r.h - 11, 40, face, INK, 6);
    box(ctx, x + 26, y + press * 8 + 9, r.w - 52, 9, 5, 'rgba(255,255,255,.4)');
    const mid = y + press * 8 + r.h / 2 - 3;
    if (act) at(ctx, x + 62, mid, 1, 1, wave(t, 6) * 0.08, () => icon(ctx, act, light));
    text(ctx, act ? '点一下' + ACT[act].name : '好喝！', act ? 34 : 0, mid + 1, 44, '#fffdf6', { outline: INK, width: 9, max: r.w - 130 });
  });
  ctx.globalAlpha = 1;
}

export function drawTrack(ctx, g, order, t) {
  if (!order) return;
  const n = order.steps.length;
  const gap = Math.min(66, (g.w - 40) / n);
  const x0 = -((n - 1) * gap) / 2;
  line(ctx, [[x0, g.track], [-x0, g.track]], 'rgba(90,58,46,.35)', 7);
  order.steps.forEach((act, i) => {
    const x = x0 + i * gap;
    const done = i < order.i;
    const now = i === order.i;
    const r = now ? 21 + wave(t, 7) * 1.5 : 16;
    ell(ctx, x, g.track, r, r, done ? '#7fc28d' : now ? '#ffe28a' : '#fff1da', INK, 4.5);
    if (done) line(ctx, [[x - 6, g.track], [x - 1, g.track + 6], [x + 7, g.track - 6]], '#ffffff', 5);
    else at(ctx, x, g.track, now ? 0.5 : 0.36, now ? 0.5 : 0.36, 0, () => icon(ctx, act, '#d9705f'));
  });
}

// 菜单小图标，给订单气泡用
export function drinkIcon(ctx, kind, x, y, s) {
  const color = { americano: LIQUID.coffee, latte: LIQUID.latte, strong: LIQUID.strong, cocoa: LIQUID.cocoa }[kind];
  at(ctx, x, y, s, s, 0, () => {
    shape(ctx, [[-13, 24], [-19, -16], [19, -16], [13, 24]], '#fffaf0');
    shape(ctx, [[-13, 23], [-17, -6], [17, -6], [13, 23]], color);
    if (kind !== 'americano') ell(ctx, 0, -8, 17, 6, LIQUID.milk);
    if (kind === 'strong') for (const dx of [-6, 6]) ell(ctx, dx, 10, 3.6, 5.6, '#5d3520', null, 0, 0.5);
    if (kind === 'cocoa') heart(ctx, 0, 9, 7, '#ffd9c7');
    if (kind === 'latte') heart(ctx, 0, 9, 6, '#fffaf0');
    if (kind === 'americano') box(ctx, -8, -2, 11, 11, 3, 'rgba(235,248,255,.7)');
    shape(ctx, [[-13, 24], [-19, -16], [19, -16], [13, 24]], null, INK, 4.5);
    box(ctx, -22, -23, 44, 9, 4, '#f3b08a', INK, 4);
  });
}
