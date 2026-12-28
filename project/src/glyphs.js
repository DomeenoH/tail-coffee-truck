// 卡牌、升级和天气的图标。有官方图的用图，没有的用现成素材拼，再不行就用代码画。画在边长 100 的格子里。
import { CARDS, EVENTS, UPGRADES } from './rogue.js';
import { icon } from './art.js';
import { INK, at, bone, box, ell, heart, line, medal, shape, star, text } from './draw.js';

const pic = (name, x = 0, y = 0, size = 90, rot = 0) => (ctx) => {
  if (!icon(ctx, name, x, y, size, 1, rot)) star(ctx, x, y, size * 0.38, '#ffae4a', rot);
};
const all = (...parts) => (ctx) => parts.forEach((part) => part(ctx));
const label = (str, x, y, size, color = '#ffe37a') => (ctx) => text(ctx, str, x, y, size, color, { outline: INK, width: 9 });
const flame = (x, y, s) => (ctx) => at(ctx, x, y, s, s, 0, () => {
  shape(ctx, [[0, -40], [30, -10, 26, 14], [22, 38, 0, 38], [-24, 38, -26, 12], [-26, -4, -12, -14], [-8, -2, -2, -4], [-8, -24, 0, -40]], '#ff6a3c', INK, 5);
  shape(ctx, [[0, -6], [14, 10, 12, 22], [8, 32, 0, 32], [-12, 32, -12, 18], [-10, 6, 0, -6]], '#ffd34d');
});
const flake = (x, y, s, color = '#bfe6f7') => (ctx) => at(ctx, x, y, s, s, 0, () => {
  for (const [stroke, width] of [[INK, 15], [color, 7]]) {
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      line(ctx, [[Math.cos(a) * 34, Math.sin(a) * 34], [-Math.cos(a) * 34, -Math.sin(a) * 34]], stroke, width);
    }
  }
});
const drop = (x, y, s) => (ctx) => at(ctx, x, y, s, s, 0, () => shape(ctx, [[0, -22], [18, 4, 14, 14], [8, 24, 0, 24], [-8, 24, -14, 14], [-18, 4, 0, -22]], '#7cc5ea', INK, 5));
const cloud = (ctx) => {
  for (const grow of [5, 0]) for (const [x, y, r] of [[-22, -8, 19], [2, -20, 25], [25, -8, 18]]) ell(ctx, x, y, r + grow, r + grow, grow ? INK : '#eef4f6');
  box(ctx, -40, -9, 82, 20, 10, '#eef4f6');
};
const leaf = (x, y, rot, color) => (ctx) => at(ctx, x, y, 1, 1, rot, () => shape(ctx, [[0, -24], [22, -8, 0, 24], [-22, -8, 0, -24]], color, INK, 5));
const die = (ctx) => at(ctx, 0, 0, 1, 1, 0.18, () => {
  box(ctx, -36, -36, 72, 72, 16, '#fff6e2', INK, 6);
  for (const [x, y] of [[-17, -17], [17, -17], [0, 0], [-17, 17], [17, 17]]) ell(ctx, x, y, 7, 7, '#d9502f');
});
const stool = (ctx) => {
  for (const x of [-22, 22]) line(ctx, [[x * 0.8, -6], [x * 1.25, 38]], INK, 14);
  for (const x of [-22, 22]) line(ctx, [[x * 0.8, -6], [x * 1.25, 36]], '#c98a52', 6);
  box(ctx, -40, -24, 80, 22, 11, '#ff8a5c', INK, 6);
};
const fan = (ctx) => {
  ell(ctx, 0, 0, 40, 40, '#dfe9ec', INK, 6);
  for (let i = 0; i < 4; i++) at(ctx, 0, 0, 1, 1, (i * Math.PI) / 2 + 0.3, () => ell(ctx, 0, -18, 10, 16, '#6fb3d6', INK, 4));
  ell(ctx, 0, 0, 8, 8, '#ffd34d', INK, 4);
};
const belt = (ctx) => {
  line(ctx, [[-40, -30], [40, 30]], INK, 26);
  line(ctx, [[-40, -30], [40, 30]], '#8a96a3', 16);
  box(ctx, -20, -16, 40, 32, 9, '#ff6a4a', INK, 5);
};
const clover = (ctx) => {
  line(ctx, [[0, 6], [4, 30, 16, 42]], INK, 10);
  for (let i = 0; i < 4; i++) at(ctx, 0, -4, 1, 1, (i * Math.PI) / 2 + Math.PI / 4, () => heart(ctx, 0, -20, 17, '#76c06b', INK, 5));
};
const present = (ctx) => {
  box(ctx, -36, -14, 72, 52, 10, '#ff8a5c', INK, 6);
  box(ctx, -8, -14, 16, 52, 2, '#ffe37a');
  box(ctx, -42, -28, 84, 22, 8, '#ffb08c', INK, 6);
  for (const s of [-1, 1]) ell(ctx, s * 14, -36, 14, 9, '#ffe37a', INK, 5, s * 0.5);
};
const cards = (ctx) => {
  for (const [x, rot, color] of [[-16, -0.28, '#f3b08a'], [14, 0.2, '#fff6e2']]) at(ctx, x, 0, 1, 1, rot, () => box(ctx, -23, -34, 46, 68, 9, color, INK, 6));
  star(ctx, 16, 0, 16, '#ff8a3c');
};
const moon = (ctx) => {
  shape(ctx, [[12, -38], [-34, -34, -36, 4], [-34, 42, 10, 40], [30, 38, 38, 20], [4, 26, -4, 2], [-8, -22, 12, -38]], '#ffe08a', INK, 6);
  star(ctx, 24, -14, 13, '#fff6d8');
};

const DRAW = {
  chain: all(pic('coins', 0, 12, 78), label('×3', 14, -22, 42)),
  opener: all(cloud, (ctx) => ell(ctx, 0, 24, 18, 18, '#ffd34d', INK, 5)),
  latteart: all(pic('latte', -10, 0, 92), label('×2', 24, 26, 40)),
  black: all(pic('americano', -10, 0, 92), label('×2', 24, 26, 40)),
  spark: all(flame(-6, 0, 0.95), (ctx) => star(ctx, 30, -26, 15, '#ffe37a')),
  dice: die,
  tray: all(pic('slot', 0, 0, 92), label('+1', 0, 2, 46)),
  candy: all(pic('cocoa', -8, 2, 90), pic('heart', 26, -26, 40)),
  overheat: all(flame(0, 0, 1.15), label('×4', 4, 18, 40, '#fffdf6')),
  vip: all((ctx) => medal(ctx, 0, 0, 44, '#ffd34d', INK, 6), pic('heart', 0, 2, 36)),
  twin: all(pic('latte', -20, -4, 78, -0.12), pic('latte', 20, 6, 78, 0.12)),
  frost: flake(0, 0, 1.15),
  hard: flame(0, 0, 1.1),
  auto: all(pic('latte', 10, 0, 82, 0.22), (ctx) => { for (const [y, w] of [[-18, 24], [2, 34], [22, 22]]) line(ctx, [[-44, y], [-44 + w, y]], INK, 7); }),
  interest: all(pic('coin', -8, 10, 70), (ctx) => { line(ctx, [[14, 20], [14, -30]], INK, 18); line(ctx, [[14, 18], [14, -26]], '#76c06b', 8); shape(ctx, [[-6, -20], [14, -46], [34, -20]], '#76c06b', INK, 5); }),
  allin: all((ctx) => heart(ctx, 0, 0, 36, '#ff5f52', INK, 6), label('1', 0, 2, 48, '#fffdf6')),
  grinder: pic('card/quick'),
  jug: pic('machine-milk/idle', 0, 0, 104),
  shelf: all(pic('beans', -10, 18, 74), pic('foam', 12, -16, 66)),
  stool,
  purse: pic('coins'),
  fan,
  charm: pic('card/extra'),
  belt,
  shuffle: cards,
  clover,
  gift: present,
  rain: all(cloud, drop(-20, 30, 0.6), drop(6, 34, 0.6), drop(30, 28, 0.6)),
  snow: all(cloud, flake(-18, 30, 0.42), flake(18, 32, 0.42)),
  bloom: all(leaf(-20, 6, -0.6, '#ff9fb8'), leaf(12, -16, 0.7, '#ffc2d1'), leaf(18, 24, 2.2, '#ff8aa8')),
  night: moon,
  feast: all((ctx) => star(ctx, 0, 0, 44, '#ff6a4a', 0.4), (ctx) => star(ctx, 0, 0, 28, '#ffe37a')),
};

// tray 有两个用途，升级页显式指定分组，选卡和图鉴默认用卡牌。
export function iconKey(key, group) {
  if (group) return `${group}/${key}`;
  if (Object.hasOwn(EVENTS, key)) return `weather/${key}`;
  if (!Object.hasOwn(CARDS, key) && Object.hasOwn(UPGRADES, key)) return `upgrade/${key}`;
  return `card/${key}`;
}

export function glyph(ctx, key, x, y, size, group) {
  if (icon(ctx, iconKey(key, group), x, y, size)) return;
  const draw = DRAW[key];
  at(ctx, x, y, size / 100, size / 100, 0, () => {
    if (draw) draw(ctx);
    else star(ctx, 0, 0, 40, '#ff8a3c');
  });
}

export const boneIcon = (ctx, x, y, size) => bone(ctx, x, y, size / 72, -0.5);
