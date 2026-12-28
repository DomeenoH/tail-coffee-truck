// 台面：出餐格、饮品键、两台机器。备料时机器占满整个台面。点按区域和画面用同一份矩形。
import { gradient, key, progress, surface } from './skin.js';
import { blit, icon, panel, sizeOf } from './art.js';
import { INK, at, backOut, box, clamp, ell, heart, line, rebound, shape, star, text, wave } from './draw.js';
import { MENU } from './rules.js';

const LIQUID = { americano: '#6b3d26', latte: '#d9ab7c', cocoa: '#9b5040', strong: '#8a5430', milk: '#fff7ea' };
const row = (x, y, w, h, n, gap) => Array.from({ length: n }, (_, i) => {
  const each = (w - gap * (n - 1)) / n;
  return { x: x + i * (each + gap), y, w: each, h };
});

export function benchRects(g, day) {
  const left = -g.w / 2;
  const prep = day.phase === 'prep';
  const y = prep ? g.trayY + 36 : g.machY;
  const machines = row(left, y, g.w, g.machY + g.machH - y, 2, 12)
    .map((r, i) => ({ ...r, act: 'pump', station: i ? 'milk' : 'coffee' }));
  if (prep) return { tray: [], keys: [], machines };
  const n = day.stats.tray;
  const minWidth = g.scene === 'detail' ? n * g.minTap : 0;
  const trayW = Math.min(g.trayMaxW, Math.max(g.w, minWidth + 7 * (n - 1)));
  const gap = Math.max(0, Math.min(7, (trayW - minWidth) / (n - 1)));
  const tray = row(-trayW / 2, g.trayY, trayW, g.trayH, n, gap).map((r, i) => ({ ...r, act: 'serve', at: i }));
  if (g.scene === 'feed') return { tray, keys: [], machines };
  const keys = row(left, g.keyY, g.w, g.keyH, day.plan.menu.length, 8).map((r, i) => ({ ...r, act: 'make', kind: day.plan.menu[i] }));
  return { tray, keys, machines };
}

export function itemIcon(ctx, item, x, y, s) {
  if (icon(ctx, item.kind, x, y + 2 * s, 64 * s)) return;
  at(ctx, x, y, s, s, 0, () => {
    shape(ctx, [[-15, 28], [-21, -18], [21, -18], [15, 28]], '#fffaf0');
    shape(ctx, [[-14, 27], [-19, -9], [19, -9], [14, 27]], LIQUID[item.kind]);
    if (MENU[item.kind].milk) ell(ctx, 0, -10, 18, 6, LIQUID.milk);
    if (item.kind === 'latte') heart(ctx, 0, 10, 7, '#fffaf0');
    if (item.kind === 'cocoa') for (const dx of [-7, 6]) ell(ctx, dx, -11, 5, 4, '#f7b7b0');
    if (item.kind === 'strong') text(ctx, '×2', 0, 10, 20, '#ffe28a');
    shape(ctx, [[-15, 28], [-21, -18], [21, -18], [15, 28]], null, INK, 5);
    box(ctx, -24, -26, 48, 10, 4, '#f3b08a', INK, 4);
  });
}

// 杯口的收尾和成品图对应，不增加玩家操作。
function finishDrink(ctx, kind, k) {
  if (k <= 0) return;
  if (kind === 'latte') {
    const s = backOut(k);
    at(ctx, 0, -17, s, s * 0.72, 0, () => heart(ctx, 0, 0, 12, LIQUID.milk));
  } else if (kind === 'cocoa') {
    for (let i = 0; i < 3; i++) {
      const drop = clamp(k * 1.6 - i * 0.3);
      if (!drop) continue;
      const y = -36 + (i === 1 ? 15 : 21) * drop * drop;
      const s = clamp(drop * 3);
      at(ctx, (i - 1) * 10, y, s, s, (i - 1) * 0.35, () => box(ctx, -5, -5, 10, 10, 3, LIQUID.milk, '#dba281', 1.5));
    }
  } else if (kind === 'strong') {
    for (const x of [-7, 7]) line(ctx, [[x, -18], [x - 10, -21, x + 9, -27, x, -18 - 17 * k]], LIQUID.milk, 4 * k);
  } else {
    ell(ctx, 0, -17, 15 * k, 6 * k, null, '#ffc16e', 4 * (1 - k) + 1);
  }
}

// 杯子一离开托盘，注液和收尾随即消失。先看见液面上升，再过渡到原图。
function pour(ctx, kind, k) {
  const fill = clamp(k / 0.48);
  const top = 22 - fill * 39;
  const color = LIQUID[kind];
  shape(ctx, [[-17, 27], [-22, -17], [22, -17], [17, 27], [0, 34, -17, 27]], '#fffaf0', INK, 4);
  ell(ctx, 0, -17, 22, 9, '#eed4b6', INK, 4);
  const half = 13 + fill * 6;
  shape(ctx, [[-13, 24], [-half, top], [half, top], [13, 24], [0, 29, -13, 24]], color);
  ell(ctx, 0, top, half, 3 + 4 * fill, color);
  if (fill < 1) {
    const arc = Math.sin(fill * Math.PI);
    const stream = kind === 'latte' && fill > 0.55 ? LIQUID.milk : color;
    const width = (kind === 'strong' ? 6 : 9) * clamp((1 - fill) * 5);
    for (const offset of kind === 'strong' ? [-7, 7] : [0]) {
      const x = offset + arc * 4;
      line(ctx, [[x, -36], [x, -25, offset, top]], stream, width);
      line(ctx, [[x - 1, -35], [x - 1, -25, offset - 1, top]], '#ffdb96', width * 0.24);
    }
    for (const d of [-1, 1]) ell(ctx, d * (17 + 12 * fill), -11 - 12 * arc, 3 * arc, 5 * arc, color, null, 0, d * 0.4);
  } else {
    finishDrink(ctx, kind, clamp((k - 0.48) / 0.23));
  }
}

function drawTray(ctx, rects, day, t, a) {
  if (!rects.length) return;
  const first = rects[0];
  const last = rects[rects.length - 1];
  if (!sizeOf('slot')) box(ctx, first.x - 8, first.y - 7, last.x + last.w - first.x + 16, first.h + 14, 20, '#8f97a0', INK, 5);
  for (const r of rects) {
    const cup = day.tray[r.at];
    const hot = cup && day.wants(cup);
    const shake = wave(t, 60) * 6 * (a.shake[`tray${r.at}`] || 0);
    if (!panel(ctx, hot ? 'slot-hot' : 'slot', r.x - 2, r.y - 4, r.w + 4, r.h + 8, 44, 0.62)) box(ctx, r.x, r.y, r.w, r.h, 14, hot ? '#ffe37a' : '#dfe5e8', hot ? '#d9705f' : '#747c86', 4);
    if (!cup) continue;
    const x = r.x + r.w / 2 + shake;
    // Feed 的格子更矮，杯底回弹时也要留在格内。
    const compact = r.h < 90;
    const y = r.y + r.h / 2 + (compact ? 0 : 2);
    const k = 1 - (a.pour[r.at] || 0);
    const pulse = hot ? wave(t, 11, r.at) * 0.05 : 0;
    if (k === 1) {
      itemIcon(ctx, cup, x, y, 1.12 * (1 + pulse));
    } else {
      const reveal = clamp((k - 0.7) / 0.3);
      const pop = 1 + (compact ? 0.065 : 0.13) * Math.sin(reveal * Math.PI) + pulse * reveal;
      at(ctx, x, y, pop, pop, 0, () => {
        if (reveal < 0.5) pour(ctx, cup.kind, k);
        if (!reveal) return;
        star(ctx, 23, -18 - reveal * 10, 11 * Math.sin(reveal * Math.PI), '#fff6d8', reveal);
        ctx.globalAlpha *= clamp(reveal * 2);
        itemIcon(ctx, cup, 0, 0, 1.12);
      });
    }
  }
}

function drawKeys(ctx, rects, day, t, a) {
  for (const r of rects) {
    const need = MENU[r.kind];
    const ready = day.stock.coffee >= need.coffee && day.stock.milk >= need.milk;
    const drop = rebound(a.press[r.kind]) * 8;
    const cx = r.x + r.w / 2 + wave(t, 60) * 7 * (a.shake[r.kind] || 0);
    if (!panel(ctx, ready ? 'key' : 'key-off', r.x, r.y + drop * 0.6, r.w, r.h, 40, 0.7)) {
      key(ctx, r.x, r.y + drop * 0.6, r.w, r.h - 6, 20, 0, ready ? {} : { top: '#e1d6c7', bottom: '#ab998b' });
    }
    itemIcon(ctx, { kind: r.kind }, cx, r.y + drop + r.h * 0.45, 1.16);
  }
}

// 咖啡机的图没到时用这个。
function brewer(ctx, s) {
  at(ctx, 0, 0, s, s, 0, () => {
    box(ctx, -46, -100, 92, 98, 12, '#c9d0d3', INK, 6);
    box(ctx, -54, -106, 108, 36, 12, '#e9eef0', INK, 6);
    ell(ctx, 0, -88, 13, 13, '#fff6e2', INK, 4);
    line(ctx, [[-30, -56], [6, -56]], INK, 12);
    box(ctx, -56, -14, 112, 16, 7, '#aab3b8', INK, 6);
    for (const x of [-18, 18]) box(ctx, x - 13, -36, 26, 22, 7, '#fff6e2', INK, 4);
  });
}

function jug(ctx, s, level) {
  at(ctx, -6, 0, s, s, 0, () => {
    line(ctx, [[36, -66], [66, -66, 62, -28], [58, -14, 34, -16]], INK, 17);
    line(ctx, [[36, -66], [66, -66, 62, -28], [58, -14, 34, -16]], '#c9d3d6', 7);
    shape(ctx, [[-34, -86], [-50, -92, -54, -80], [-40, -66, -40, -56], [-46, -20, -44, 0], [44, 0], [46, -20, 38, -56], [36, -86], [-34, -86]], '#e9eef0', INK, 6);
    line(ctx, [[-28, -58], [-34, -30, -33, -14]], '#ffffff', 7);
    for (const [x, r] of [[-20, 13], [18, 14], [0, 17]]) ell(ctx, x, -88 - level * 12, r * (0.75 + level * 0.5), r * (0.6 + level * 0.5), '#ffffff', INK, 4);
    ell(ctx, 0, -86 - level * 7, 26, 9, '#ffffff');
  });
}

// 图里机身两边留了蒸汽的位置，按机身算大小；爆单时蒸汽可以出框。
const BODY = { coffee: 0.62, milk: 0.75 };

function drawMachine(ctx, station, day, press, room, tall) {
  const pose = press > 0.45 ? 'down' : day.fever > 0 ? 'fever' : press > 0.05 ? 'up' : 'idle';
  const name = `machine-${station}/${pose}`;
  const f = sizeOf(name);
  if (!f) return false;
  const h = Math.min((room / BODY[station] / f.w) * f.h, tall * 1.12);
  const w = (h / f.h) * f.w;
  return blit(ctx, name, -w / 2, -h, w, h);
}

const SKIN = {
  coffee: { panel: 'red', icon: 'beans', face: '#e2604f', side: '#a93c31', fill: '#6b3d26', unit: '#6b3d26' },
  milk: { panel: 'blue', icon: 'foam', face: '#4fa3c7', side: '#2f7596', fill: '#fff7ea', unit: '#fff7ea' },
};

function drawPump(ctx, r, day, t, a) {
  const skin = SKIN[r.station];
  const small = r.h < 150;
  const prep = day.phase === 'prep';
  const ratio = clamp(day.prog[r.station] / day.stats.taps[r.station]);
  const press = a.press[r.station] || 0;
  const squeeze = rebound(press);
  const stock = day.stock[r.station];
  const cx = r.x + r.w / 2 + (press ? wave(t, 90) * 4 * press : 0) + wave(t, 60) * 8 * (a.shake[r.station] || 0);
  at(ctx, cx, r.y + r.h, 1 + squeeze * 0.05, 1 - squeeze * 0.07, 0, () => {
    const x = -r.w / 2;
    const y = -r.h;
    if (day.fever > 0) box(ctx, x - 7, y - 7, r.w + 14, r.h + 14, 34, `rgba(255,220,80,${(0.65 + wave(t, 22) * 0.3).toFixed(3)})`);
    if (!panel(ctx, skin.panel, x, y, r.w, r.h, 40, small ? 0.6 : 0.8)) {
      surface(ctx, x, y, r.w, r.h - 8, 28, { top: skin.face, bottom: skin.side, lineWidth: 5 });
    }
    const wide = !small && !prep;
    const barH = small ? 26 : wide ? 26 : 34;
    const barY = small ? y + 12 : wide ? -44 : -100;
    if (!small) {
      const tall = barY - y - 24;
      at(ctx, wide ? x + r.w * 0.34 : 0, barY - 10, 1 + squeeze * 0.1, 1 - squeeze * 0.12, wave(t, 70) * 0.05 * press, () => {
        if (drawMachine(ctx, r.station, day, press, wide ? r.w * 0.6 : r.w - 56, tall)) return;
        const s = Math.min(tall, r.w * (wide ? 0.56 : 0.84)) / 122;
        if (r.station === 'coffee') brewer(ctx, s); else jug(ctx, s, ratio);
      });
    }
    progress(ctx, x + 20, barY, r.w - 40, barH, ratio, { top: r.station === 'coffee' ? '#c88a57' : '#ffffff', bottom: skin.fill });
    // 库存：大数字，出餐时一眼看还剩几份
    const [ix, iy, tx, ty] = small ? [-34, y + 66, -4, y + 67] : wide ? [r.w * 0.27, y + (barY - y) * 0.3, r.w * 0.27, y + (barY - y) * 0.68] : [-46, -40, -6, -39];
    const size = (small ? 46 : 64) * (1 + press * 0.12);
    if (!icon(ctx, skin.icon, ix, iy, size)) ell(ctx, ix, iy, size * 0.42, size * 0.42, skin.unit, INK, 5);
    text(ctx, `×${stock}`, tx, ty, small ? 36 : 52, stock ? '#fffdf6' : '#ffd0c4', { align: wide ? 'center' : 'left', outline: INK, width: 9, max: wide ? r.w * 0.34 : r.w / 2 - 14 });
  });
}

// a 存按压、摇晃与每格注液的剩余比例。
export function drawBench(ctx, g, day, t, a) {
  const { tray, keys, machines } = benchRects(g, day);
  drawTray(ctx, tray, day, t, a);
  drawKeys(ctx, keys, day, t, a);
  for (const r of machines) drawPump(ctx, r, day, t, a);
}

// 指着眼下该点的东西的手指。
export function drawPointer(ctx, r, t) {
  const push = Math.abs(wave(t, 7)) * 14;
  at(ctx, r.x + r.w * 0.72, r.y + r.h * 0.55 + push, 1, 1, -0.35, () => {
    ell(ctx, 1, -32, 15 + push * 0.6, 8 + push * 0.3, null, '#ffb457', 5);
    shape(ctx, [[-9, 4], [-9, -34], [0, -46, 9, -34], [9, -4], [34, 0, 32, 20], [30, 50, 6, 50], [-14, 50, -26, 26], [-32, 12, -20, 10], [-9, 18]], gradient(ctx, 0, -40, 64, 90, '#fffdf6', '#f5ce9f'), INK, 5);
    line(ctx, [[10, 6], [10, 18]], INK, 4);
    line(ctx, [[21, 9], [21, 20]], INK, 4);
  });
}
