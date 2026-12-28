// 台面：出餐格、饮品键、两台机器。备料时机器占满整个台面。点按区域和画面用同一份矩形。
import { blit, icon, panel, sizeOf } from './art.js';
import { INK, at, box, clamp, ell, heart, line, shape, text, wave } from './draw.js';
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
  const tray = row(left, g.trayY, g.w, g.trayH, day.stats.tray, 7).map((r, i) => ({ ...r, act: 'serve', at: i }));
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
    const pop = 1 + (a.press[`tray${r.at}`] || 0) * 0.35 + (hot ? wave(t, 11, r.at) * 0.05 : 0);
    itemIcon(ctx, cup, r.x + r.w / 2 + shake, r.y + r.h / 2 + 2, 1.12 * pop);
  }
}

function drawKeys(ctx, rects, day, t, a) {
  for (const r of rects) {
    const need = MENU[r.kind];
    const ready = day.stock.coffee >= need.coffee && day.stock.milk >= need.milk;
    const drop = (a.press[r.kind] || 0) * 8;
    const cx = r.x + r.w / 2 + wave(t, 60) * 7 * (a.shake[r.kind] || 0);
    if (!panel(ctx, ready ? 'key' : 'key-off', r.x, r.y + drop * 0.6, r.w, r.h, 40, 0.7)) {
      box(ctx, r.x, r.y + 8, r.w, r.h - 8, 20, ready ? '#b4553f' : '#9b8b80', INK, 5);
      box(ctx, r.x, r.y + drop, r.w, r.h - 10, 20, ready ? '#ffb457' : '#d8cbbd', INK, 5);
    }
    itemIcon(ctx, { kind: r.kind }, cx, r.y + drop + r.h * 0.36, 0.84);
    text(ctx, need.name, cx, r.y + drop + r.h * 0.76, 27, '#fffdf6', { outline: INK, width: 7, max: r.w - 10 });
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
  coffee: { panel: 'red', icon: 'beans', face: '#e2604f', side: '#a93c31', fill: '#6b3d26', name: '咖啡', unit: '#6b3d26' },
  milk: { panel: 'blue', icon: 'foam', face: '#4fa3c7', side: '#2f7596', fill: '#fff7ea', name: '奶泡', unit: '#fff7ea' },
};

function drawPump(ctx, r, day, t, a) {
  const skin = SKIN[r.station];
  const small = r.h < 150;
  const prep = day.phase === 'prep';
  const ratio = clamp(day.prog[r.station] / day.stats.taps[r.station]);
  const press = a.press[r.station] || 0;
  const stock = day.stock[r.station];
  const cx = r.x + r.w / 2 + (press ? wave(t, 90) * 4 * press : 0) + wave(t, 60) * 8 * (a.shake[r.station] || 0);
  at(ctx, cx, r.y + r.h, 1 + press * 0.05, 1 - press * 0.07, 0, () => {
    const x = -r.w / 2;
    const y = -r.h;
    if (day.fever > 0) box(ctx, x - 7, y - 7, r.w + 14, r.h + 14, 34, `rgba(255,220,80,${(0.65 + wave(t, 22) * 0.3).toFixed(3)})`);
    if (!panel(ctx, skin.panel, x, y, r.w, r.h, 40, small ? 0.6 : 0.8)) {
      box(ctx, x, y + 8, r.w, r.h - 8, 28, skin.side, INK, 6);
      box(ctx, x, y, r.w, r.h - 12, 28, skin.face, INK, 6);
    }
    const barH = small ? 26 : 34;
    const barY = small ? y + 12 : -100;
    if (!small) {
      const art = barY - y - 24;
      at(ctx, 0, barY - 10, 1 + press * 0.1, 1 - press * 0.12, press ? wave(t, 70) * 0.05 : 0, () => {
        if (drawMachine(ctx, r.station, day, press, r.w - 56, art)) return;
        if (r.station === 'coffee') brewer(ctx, Math.min(art, r.w - 40) / 122);
        else jug(ctx, Math.min(art, r.w - 40) / 122, ratio);
      });
    }
    box(ctx, x + 20, barY, r.w - 40, barH, 12, '#3f2c28', INK, 5);
    if (ratio > 0.02) box(ctx, x + 25, barY + 5, Math.max(14, (r.w - 50) * ratio), barH - 10, 8, skin.fill);
    // 库存：大数字，出餐时一眼看还剩几份
    const by = small ? y + 66 : -40;
    if (!icon(ctx, skin.icon, x + (small ? 36 : 52), by, small ? 44 : 60)) ell(ctx, x + (small ? 34 : 50), by, small ? 20 : 27, small ? 20 : 27, skin.unit, INK, 5);
    text(ctx, `×${stock}`, x + (small ? 62 : 86), by + 1, small ? 36 : 52, stock ? '#fffdf6' : '#ffd0c4', { align: 'left', outline: INK, width: 9, max: r.w - (small ? 126 : 176) });
    text(ctx, skin.name, -x - 20, by + 1, small ? 24 : 32, '#fffdf6', { align: 'right', outline: INK, width: 7 });
    // 备料时搓好的料堆在机器上方，看着它变多
    if (prep) {
      for (let i = 0; i < Math.min(stock, 18); i++) {
        const pop = i === stock - 1 ? 1 + press * 0.3 : 1;
        const px = x + 40 + (i % 6) * ((r.w - 80) / 5);
        const py = y + 40 + Math.floor(i / 6) * 32;
        if (!icon(ctx, skin.icon, px, py, 38 * pop)) ell(ctx, px, py, 14 * pop, 14 * pop, skin.unit, INK, 4);
      }
    }
    if (prep && !day.started && !stock) text(ctx, '狂搓！', 0, y + 34, 44, '#ffe37a', { outline: INK, width: 11 });
  });
}

// a: { press: {键: 0..1}, shake: {键: 0..1} }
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
    shape(ctx, [[-9, 4], [-9, -34], [0, -46, 9, -34], [9, -4], [34, 0, 32, 20], [30, 50, 6, 50], [-14, 50, -26, 26], [-32, 12, -20, 10], [-9, 18]], '#fffdf6', INK, 5);
    line(ctx, [[10, 6], [10, 18]], INK, 4);
    line(ctx, [[21, 9], [21, 20]], INK, 4);
  });
}
