// 主菜单和它的两页：永久升级、卡牌图鉴。只负责画和给出点按区域，买和开张由 detail.js 处理。
import { button, key, paper, seal, title } from './skin.js';
import { panel } from './art.js';
import { INK, at, backOut, clamp, ell, line, rebound, star, text, wave } from './draw.js';
import { boneIcon, glyph } from './glyphs.js';
import { CARDS, COMBOS, TREAT, UPGRADES, levelOf, priceOf } from './rogue.js';
import { ROUNDS } from './rules.js';

export const RARE = ['#fff6e2', '#bfe3f5', '#ffd97a'];
const START = { act: 'start', x: -200, y: 762, w: 400, h: 128 };
const COLS = 4;
const DEX_COLS = 5;

// 主菜单能点的地方。没解锁难度就不出现难度那一行，没有排行榜就两个按钮。
export function menuRects(save, board) {
  const list = [['up', '升级'], ['dex', '图鉴'], ...(board ? [['board', '排行榜']] : [])];
  const w = board ? 168 : 192;
  const doors = list.map(([act, name], i) => ({ act, name, x: (i - (list.length - 1) / 2) * (w + 14) - w / 2, y: 914, w, h: 150 }));
  const hard = save.hard > 0 && !save.run.on ? [{ act: 'easier', x: -204, y: 1080, w: 100, h: 100 }, { act: 'harder', x: 104, y: 1080, w: 100, h: 100 }] : [];
  return [START, ...doors, ...hard];
}

export const upRects = () => Object.keys(UPGRADES).map((key, i) => ({ act: 'pick', key, x: -262 + (i % COLS) * 133, y: 150 + Math.floor(i / COLS) * 196, w: 125, h: 184 }));
export const dexRects = () => Object.keys(CARDS).map((key, i) => ({ act: 'pick', key, x: -262 + (i % DEX_COLS) * 106.5, y: 134 + Math.floor(i / DEX_COLS) * 107, w: 98, h: 99 }));
export const buyRect = { act: 'buy', x: -170, y: 960, w: 340, h: 112 };
export const backRect = { act: 'back', x: -262, y: 14, w: 100, h: 100 };

function plate(ctx, r, skin, press, body) {
  const s = 1 - rebound(press) * 0.06;
  at(ctx, r.x + r.w / 2, r.y + r.h / 2, s, s, 0, () => {
    if (!panel(ctx, skin, -r.w / 2, -r.h / 2, r.w, r.h, 40, 0.8)) {
      const face = skin === 'button' ? button : key;
      face(ctx, -r.w / 2, -r.h / 2, r.w, r.h - 6, 30, 0, skin === 'key-off' ? { top: '#dccbbd', bottom: '#aa9381' } : {});
    }
    body();
  });
}

function purse(ctx, g, bones, bump) {
  at(ctx, g.w / 2 - 74, 44, 1 + bump * 0.15, 1 + bump * 0.15, 0, () => {
    paper(ctx, -74, -26, 148, 52, 26);
    boneIcon(ctx, -42, 0, 46);
    text(ctx, String(bones), 20, 1, 34, INK, { max: 88 });
  });
}

// 店名一个字一个字落下来，之后轻轻起伏。
function logo(ctx, t, age) {
  [...'尾巴咖啡车'].forEach((ch, i) => {
    const s = backOut(clamp((age - 0.1 - i * 0.07) * 4));
    if (s <= 0) return;
    at(ctx, (i - 2) * 88, 134 + wave(t, 2.2, i * 0.7) * 4 - (1 - s) * 60, s, s, (i - 2) * 0.035, () => title(ctx, ch, 0, 0, 84, { fill: i < 2 ? '#ffe37a' : '#fffdf6', width: 20 }));
  });
}

export function drawMenu(ctx, g, { save, board, t, age, press, hard, bump, canBuy }) {
  logo(ctx, t, age);
  paper(ctx, -206, 688, 412, 50, 18, { shadow: false });
  text(ctx, '每局得骨头，输了也有', 0, 714, 29, INK, { max: 390 });
  purse(ctx, g, save.bones, bump);
  for (const r of menuRects(save, board)) {
    const p = press[r.act] || 0;
    const show = backOut(clamp((age - 0.25) * 4));
    if (r.act === 'start') {
      const beat = 1 + wave(t, 5) * 0.02;
      at(ctx, 0, r.y + r.h / 2, show * beat, show * beat, 0, () => plate(ctx, { ...r, y: -r.h / 2 }, 'button', p, () => text(ctx, save.run.on ? `继续 ${save.run.round}/${ROUNDS}` : '开张', 0, -3, save.run.on ? 54 : 66, '#fffdf6', { outline: INK, width: 14 })));
    } else if (r.name) {
      plate(ctx, r, 'key', p, () => {
        glyph(ctx, { up: 'grinder', dex: 'shuffle', board: 'vip' }[r.act], 0, -24, 78);
        text(ctx, r.name, 0, 40, 34, '#fffdf6', { outline: INK, width: 9 });
        // 有买得起的升级就亮个红点。
        if (r.act === 'up' && canBuy) ell(ctx, r.w / 2 - 14, -r.h / 2 + 12, 13 + wave(t, 6) * 2, 13 + wave(t, 6) * 2, '#ff4a3a', '#fffdf6', 4);
      });
    } else {
      const off = r.act === 'easier' ? hard <= 0 : hard >= save.hard;
      ctx.globalAlpha = off ? 0.35 : 1;
      seal(ctx, r.x + r.w / 2, r.y + r.h / 2, 32 - p * 4, '#ffedc9');
      const d = r.act === 'easier' ? -1 : 1;
      line(ctx, [[r.x + r.w / 2 - 6 * d, r.y + r.h / 2 - 12], [r.x + r.w / 2 + 7 * d, r.y + r.h / 2], [r.x + r.w / 2 - 6 * d, r.y + r.h / 2 + 12]], '#d9502f', 8);
      ctx.globalAlpha = 1;
    }
  }
  if (save.hard > 0 && !save.run.on) {
    if (!hard) text(ctx, '普通', 0, 1131, 40, '#fffdf6', { outline: INK, width: 10 });
    for (let i = 0; i < hard; i++) at(ctx, (i - (hard - 1) / 2) * 38, 1130, 1, 1, 0, () => glyph(ctx, 'hard', 0, 0, 48));
  }
}

function page(ctx, g, age) {
  ctx.fillStyle = `rgba(46,20,14,${(clamp(age * 5) * 0.88).toFixed(3)})`;
  ctx.fillRect(g.left - 20, g.top - 20, g.right - g.left + 40, g.bottom - g.top + 40);
  seal(ctx, backRect.x + 44, 62, 34, '#ffedc9');
  line(ctx, [[backRect.x + 51, 48], [backRect.x + 36, 62], [backRect.x + 51, 76]], '#d9502f', 8);
}

function tile(ctx, r, i, age, on, fill, body) {
  const s = backOut(clamp((age - i * 0.018) * 5)) * (on ? 1.05 : 1);
  if (s <= 0) return;
  at(ctx, r.x + r.w / 2, r.y + r.h / 2, s, s, 0, () => {
    const locked = fill === '#7a5a4c';
    paper(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 20, {
      top: fill, bottom: locked ? '#5d4036' : fill === RARE[2] ? '#edaa42' : fill === RARE[1] ? '#80bad9' : '#eed0a4',
      stroke: on ? '#ff6a4a' : INK, lineWidth: on ? 7 : 4, shine: !locked, shadow: on,
    });
    body();
  });
}

export function drawUpgrades(ctx, g, { save, t, age, press, picked, bump }) {
  page(ctx, g, age);
  purse(ctx, g, save.bones, bump);
  upRects().forEach((r, i) => {
    const level = levelOf(save.up, r.key);
    const { max } = UPGRADES[r.key];
    const price = priceOf(save.up, r.key);
    tile(ctx, r, i, age, picked === r.key, price === null ? '#ffd97a' : '#fff6e2', () => {
      const bounce = Math.sin((press[`bought-${r.key}`] || 0) * Math.PI);
      glyph(ctx, r.key, 0, -36 - bounce * 7 + (picked === r.key ? wave(t, 6) * 3 : 0), 84 + bounce * 12, 'upgrade');
      for (let k = 0; k < max; k++) ell(ctx, (k - (max - 1) / 2) * 20, 26, 7, 7, k < level ? '#ff8a3c' : '#e2d3c0', INK, 3);
      if (price === null) { star(ctx, 0, 62, 20, '#ff8a3c'); return; }
      boneIcon(ctx, -24, 62, 34);
      text(ctx, String(price), 18, 63, 30, save.bones >= price ? INK : '#c9502f', { max: 60 });
    });
  });
  const item = UPGRADES[picked];
  text(ctx, item.name, 0, 800, 48, '#ffe37a', { outline: INK, width: 11 });
  text(ctx, item.text, 0, 862, 34, '#fff6e2', { max: 520 });
  text(ctx, '每局都给骨头，输了也有', 0, 1122, 30, '#fff6e2');
  text(ctx, `送走特殊客人再得 ${TREAT} 根`, 0, 1165, 28, '#ffe37a');
  const price = priceOf(save.up, picked);
  if (price === null) return;
  const enough = save.bones >= price;
  plate(ctx, buyRect, enough ? 'button' : 'key-off', press.buy || 0, () => {
    boneIcon(ctx, -44, -3, 58);
    text(ctx, String(price), 34, -2, 52, '#fffdf6', { outline: INK, width: 11 });
  });
}

// 图鉴：没拿到过的只显示问号。选中的卡写明效果，和它能凑成的组合。
export function drawDex(ctx, g, { save, age, picked }) {
  page(ctx, g, age);
  const keys = Object.keys(CARDS);
  text(ctx, `${save.seen.length}/${keys.length}`, g.w / 2 - 70, 62, 42, '#ffe37a', { outline: INK, width: 10 });
  dexRects().forEach((r, i) => {
    const known = save.seen.includes(r.key);
    tile(ctx, r, i, age, picked === r.key, known ? RARE[CARDS[r.key].rare] : '#7a5a4c', () => {
      if (known) glyph(ctx, r.key, 0, 0, 68);
      else text(ctx, '?', 0, 2, 48, '#a98672');
    });
  });
  if (!save.seen.includes(picked)) return;
  text(ctx, CARDS[picked].name, 0, 822, 48, '#ffe37a', { outline: INK, width: 11 });
  text(ctx, CARDS[picked].text, 0, 880, 34, '#fff6e2', { max: 520 });
  Object.values(COMBOS).filter((combo) => combo.need.includes(picked)).slice(0, 2).forEach((combo, i) => {
    const y = 962 + i * 106;
    const other = combo.need.find((key) => key !== picked);
    const known = save.seen.includes(other);
    glyph(ctx, picked, -220, y, 66);
    text(ctx, '+', -170, y, 40, '#fff6e2');
    if (known) glyph(ctx, other, -120, y, 66);
    else text(ctx, '?', -120, y, 54, '#a98672');
    text(ctx, known ? combo.name : '？？？', -64, y - 20, 36, '#ff9d42', { align: 'left' });
    if (known) text(ctx, combo.text, -64, y + 22, 27, '#fff6e2', { align: 'left', max: 324 });
  });
}
