// 台面：出餐格、饮品键、两台狂点的机器、烤箱、钱堆。点按区域和画面用同一份矩形。
import { sprite } from './art.js';
import { INK, at, bone, box, clamp, coin, ell, heart, line, shape, text, wave } from './draw.js';
import { MENU, OVEN } from './rules.js';

const LIQUID = { americano: '#6b3d26', latte: '#d9ab7c', cocoa: '#9b5040', strong: '#8a5430', milk: '#fff7ea' };
const row = (x, y, w, h, n, gap) => Array.from({ length: n }, (_, i) => {
  const each = (w - gap * (n - 1)) / n;
  return { x: x + i * (each + gap), y, w: each, h };
});

export function benchRects(g, day) {
  const left = -g.w / 2;
  const tray = row(left, g.trayY, g.w, g.trayH, day.stats.tray, 7).map((r, i) => ({ ...r, act: 'serve', at: i }));
  const baking = day.plan.menu.includes('cookie');
  const side = baking ? (g.w - 150) / 2 : (g.w - 12) / 2;
  const machines = [
    { act: 'pump', station: 'coffee', x: left, y: g.machY, w: side, h: g.machH },
    { act: 'pump', station: 'milk', x: g.w / 2 - side, y: g.machY, w: side, h: g.machH },
  ];
  if (baking) machines.push({ act: 'bake', x: -67, y: g.machY, w: 134, h: g.machH });
  if (g.scene === 'feed') return { tray, keys: [], machines };
  const kinds = day.plan.menu.filter((kind) => kind !== 'cookie').map((kind) => ({ act: 'make', kind }));
  if (day.plan.ice) kinds.push({ act: 'ice' });
  const keys = row(left, g.keyY, g.w, g.keyH, kinds.length, 8).map((r, i) => ({ ...r, ...kinds[i] }));
  return { tray, keys, machines };
}

// 同一位置攒了几堆钱时往旁边错开，都点得到。
export function pileRects(g, day) {
  const seen = {};
  return day.piles.map((pile) => {
    const k = seen[pile.slot] || 0;
    seen[pile.slot] = k + 1;
    return { act: 'collect', id: pile.id, pile, x: g.slotX(pile.slot) - 50 + k * 22, y: g.counter - 26 - k * 10, w: 100, h: 84 };
  });
}

export function itemIcon(ctx, item, x, y, s) {
  if (item.kind === 'cookie') { bone(ctx, x, y, s * 0.86, -0.5, '#e9b264', INK, 5); return; }
  at(ctx, x, y, s, s, 0, () => {
    shape(ctx, [[-15, 28], [-21, -18], [21, -18], [15, 28]], '#fffaf0');
    shape(ctx, [[-14, 27], [-19, -9], [19, -9], [14, 27]], LIQUID[item.kind]);
    if (MENU[item.kind].milk) ell(ctx, 0, -10, 18, 6, LIQUID.milk);
    if (item.kind === 'latte') heart(ctx, 0, 10, 7, '#fffaf0');
    if (item.kind === 'cocoa') for (const dx of [-7, 6]) ell(ctx, dx, -11, 5, 4, '#f7b7b0');
    if (item.kind === 'strong') text(ctx, '×2', 0, 10, 20, '#ffe28a');
    if (item.ice) {
      for (const [dx, dy, r] of [[-9, -20, 0.3], [9, -22, -0.35]]) at(ctx, dx, dy, 1, 1, r, () => box(ctx, -9, -9, 18, 18, 4, '#d9f3ff', '#4e93b8', 3.5));
    }
    shape(ctx, [[-15, 28], [-21, -18], [21, -18], [15, 28]], null, INK, 5);
    if (!item.ice) box(ctx, -24, -26, 48, 10, 4, '#f3b08a', INK, 4);
  });
}

function drawTray(ctx, rects, day, t, a) {
  const first = rects[0];
  const last = rects[rects.length - 1];
  box(ctx, first.x - 8, first.y - 7, last.x + last.w - first.x + 16, first.h + 14, 20, '#8f97a0', INK, 5);
  for (const r of rects) {
    const cup = day.tray[r.at];
    const hot = cup && day.wants(cup);
    const cx = r.x + r.w / 2;
    const shake = wave(t, 60) * 6 * (a.shake[`tray${r.at}`] || 0);
    box(ctx, r.x, r.y, r.w, r.h, 14, hot ? '#ffe37a' : '#dfe5e8', hot ? '#d9705f' : '#747c86', 4);
    if (!cup) continue;
    const pop = 1 + (a.press[`tray${r.at}`] || 0) * 0.35 + (hot ? wave(t, 11, r.at) * 0.05 : 0);
    itemIcon(ctx, cup, cx + shake, r.y + r.h / 2 + 2, 1.12 * pop);
  }
}

function drawKeys(ctx, rects, day, t, a) {
  for (const r of rects) {
    const id = r.kind || 'ice';
    const need = r.kind && MENU[r.kind];
    const ready = r.act === 'ice' ? day.tray.some((cup) => cup && !cup.ice && cup.kind !== 'cookie' && cup.kind !== 'cocoa')
      : day.stock.coffee >= need.coffee && day.stock.milk >= need.milk;
    const drop = (a.press[id] || 0) * 8;
    const cx = r.x + r.w / 2 + wave(t, 60) * 7 * (a.shake[id] || 0);
    box(ctx, r.x, r.y + 8, r.w, r.h - 8, 20, ready ? '#b4553f' : '#9b8b80', INK, 5);
    box(ctx, r.x, r.y + drop, r.w, r.h - 10, 20, ready ? '#ffb457' : '#d8cbbd', INK, 5);
    const y = r.y + drop + r.h * 0.36;
    if (r.act === 'ice') for (const [dx, dy, k] of [[-13, 4, 0.2], [13, 6, -0.2], [0, -10, 0.1]]) at(ctx, cx + dx, y + dy, 1, 1, k, () => box(ctx, -12, -12, 24, 24, 5, '#d9f3ff', '#4e93b8', 4));
    else itemIcon(ctx, { kind: r.kind }, cx, y, 0.84);
    text(ctx, r.act === 'ice' ? '加冰' : need.name, cx, r.y + drop + r.h * 0.76, 27, '#fffdf6', { outline: INK, width: 7, max: r.w - 10 });
  }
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

const SKIN = {
  coffee: { face: '#e2604f', side: '#a93c31', fill: '#6b3d26', name: '狂点萃取', short: '咖啡' },
  milk: { face: '#4fa3c7', side: '#2f7596', fill: '#fff7ea', name: '狂点打奶', short: '奶泡' },
};

function drawPump(ctx, r, day, t, a) {
  const skin = SKIN[r.station];
  const small = r.h < 150;
  const full = day.stock[r.station] >= day.stats.stock;
  const ratio = clamp(day.prog[r.station] / day.stats.taps[r.station]);
  const press = a.press[r.station] || 0;
  const cx = r.x + r.w / 2 + (press ? wave(t, 90) * 4 * press : 0) + wave(t, 60) * 8 * (a.shake[r.station] || 0);
  at(ctx, cx, r.y + r.h, 1 + press * 0.05, 1 - press * 0.07, 0, () => {
    const x = -r.w / 2;
    const y = -r.h;
    if (day.fever > 0) box(ctx, x - 7, y - 7, r.w + 14, r.h + 14, 34, `rgba(255,220,80,${(0.65 + wave(t, 22) * 0.3).toFixed(3)})`);
    box(ctx, x, y + 8, r.w, r.h - 8, 28, skin.side, INK, 6);
    box(ctx, x, y, r.w, r.h - 12, 28, full ? '#8fb98a' : skin.face, INK, 6);
    // 玻璃罐：点一下涨一截
    const gw = r.w - 44;
    const art = small ? 0 : r.h - 144;
    const gh = small ? 34 : 42;
    const gy = y + (small ? 12 : art + 14);
    if (!small) {
      at(ctx, 0, y + art + 10, 1 + press * 0.1, 1 - press * 0.12, 0, () => {
        if (r.station === 'coffee') sprite(ctx, 'machine', 0, 0, Math.min(art, (r.w - 24) * 0.9));
        else jug(ctx, Math.min(art, r.w - 40) / 122, ratio);
      });
    }
    box(ctx, x + 22, gy, gw, gh, 14, '#3f2c28', INK, 5);
    const level = full ? 1 : ratio;
    if (level > 0.02) box(ctx, x + 27, gy + 5, Math.max(16, (gw - 10) * level), gh - 10, 10, skin.fill);
    if (!small) text(ctx, full ? '满啦' : `${Math.floor(day.prog[r.station])}/${day.stats.taps[r.station]}`, 0, gy + gh / 2 + 1, 34, '#fffdf6', { outline: INK, width: 9 });
    // 存货：每亮一格就是一份
    const n = day.stats.stock;
    const step = Math.min(38, (r.w - 30) / n);
    const py = small ? y + 66 : gy + gh + 19;
    for (let i = 0; i < n; i++) {
      const on = i < day.stock[r.station];
      const size = small ? 9 : 11;
      ell(ctx, (i - (n - 1) / 2) * step, py, size, size, on ? '#ffe37a' : 'rgba(40,20,16,.4)', INK, 4);
    }
    text(ctx, small ? skin.short : skin.name, 0, small ? y + 92 : y + r.h - 35, small ? 24 : 32, '#fffdf6', { outline: INK, width: 8, max: r.w - 20 });
  });
}

function drawOven(ctx, r, day, t, a) {
  const { state, t: spent } = day.oven;
  const late = state === 'ready' && !day.stats.neverBurn ? clamp(spent / OVEN.ready) : 0;
  const cx = r.x + r.w / 2 + (late > 0.55 ? wave(t, 55) * 5 : 0) + wave(t, 60) * 7 * (a.shake.oven || 0);
  const label = { idle: '烤饼干', bake: '烤着…', ready: late > 0.55 ? '要糊了！' : '快拿！', burnt: '铲掉' }[state];
  at(ctx, cx, r.y + r.h / 2, 1, 1 - (a.press.oven || 0) * 0.07, 0, () => {
    const x = -r.w / 2;
    const y = -r.h / 2;
    box(ctx, x, y, r.w, r.h - 4, 24, { idle: '#c9b8a4', bake: '#e8a35c', ready: '#7fc05f', burnt: '#6b5a58' }[state], INK, 6);
    box(ctx, x + 14, y + 16, r.w - 28, r.h * 0.46, 14, state === 'bake' ? '#ff9a3c' : '#3f2c28', INK, 5);
    const color = { idle: '#8a7466', bake: '#f3d3a0', ready: '#e9b264', burnt: '#241a18' }[state];
    bone(ctx, 0, y + 16 + r.h * 0.23, 1.15, -0.4, color, INK, 4.5);
    if (state === 'burnt') for (const dx of [-18, 0, 18]) ell(ctx, dx + wave(t, 4, dx) * 5, y + 6 - ((t * 40 + dx) % 40), 12, 12, 'rgba(60,50,50,.45)');
    const bar = state === 'bake' ? clamp(spent / OVEN.bake) : state === 'ready' ? 1 - late : 0;
    box(ctx, x + 16, y + r.h * 0.6, r.w - 32, 12, 6, 'rgba(40,20,16,.4)');
    if (bar > 0) box(ctx, x + 16, y + r.h * 0.6, Math.max(12, (r.w - 32) * bar), 12, 6, late > 0.55 ? '#ee4f3f' : '#ffe37a');
    text(ctx, label, 0, y + r.h * 0.79, 30, '#fffdf6', { outline: INK, width: 8, max: r.w - 14 });
  });
}

// a: { press: {键: 0..1}, shake: {键: 0..1} }
export function drawBench(ctx, g, day, t, a) {
  const { tray, keys, machines } = benchRects(g, day);
  drawTray(ctx, tray, day, t, a);
  drawKeys(ctx, keys, day, t, a);
  for (const r of machines) (r.act === 'bake' ? drawOven : drawPump)(ctx, r, day, t, a);
}

export function drawPiles(ctx, g, day, t) {
  for (const { pile, x, y, w, h } of pileRects(g, day)) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const hop = Math.abs(wave(pile.t, 6)) * 7;
    ell(ctx, cx, cy + 24, 42, 9, 'rgba(90,50,30,.3)');
    for (const [dx, dy] of [[-22, 12], [20, 13], [-2, 15], [-11, -3], [12, -2], [1, -18]]) coin(ctx, cx + dx, cy + dy - hop, 17, 0);
    text(ctx, `+${pile.amount}`, cx, cy - 46 - hop, 32, '#ffe37a', { outline: INK, width: 8 });
  }
}

// 指着眼下该点的东西的手指。
export function drawPointer(ctx, r, t) {
  const push = Math.abs(wave(t, 7)) * 14;
  at(ctx, r.x + r.w * 0.72, r.y + r.h * 0.62 + push, 1, 1, -0.35, () => {
    shape(ctx, [[-9, 4], [-9, -34], [0, -46, 9, -34], [9, -4], [34, 0, 32, 20], [30, 50, 6, 50], [-14, 50, -26, 26], [-32, 12, -20, 10], [-9, 18]], '#fffdf6', INK, 5);
    line(ctx, [[10, 6], [10, 18]], INK, 4);
    line(ctx, [[21, 9], [21, 20]], INK, 4);
  });
}
