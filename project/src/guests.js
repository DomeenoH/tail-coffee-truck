// 顾客：四表情半身图，腰部切口藏在台面后面。图没到就用代码画的小动物顶上。
import { drawAnimal } from './animals.js';
import { hasArt, sprite } from './art.js';
import { box, ell, INK, shape, text, textWidth, wave } from './draw.js';

const SIZE = 198;
// 腰部切口比台面低这么多。
const SINK = 8;
const BOSS = { size: 1.3, sink: 30 };
const STAND_IN = {
  'guest-cat': 'cat', 'guest-cat-cow': 'panda', 'guest-cat-blue': 'capy', 'guest-dog-shiba': 'fox', 'guest-dog-collie': 'panda',
  'guest-dog-corgi': 'hamster', 'guest-dragon-teal': 'frog', 'guest-dragon-red': 'fox', 'guest-dragon-cream': 'rabbit',
};

function drawShy(ctx, x, y, k, t) {
  for (const side of [-1, 1]) ell(ctx, x + side * 34 * k, y - 82 * k, 12 * k, 7 * k, `rgba(255,96,84,${(0.42 + wave(t, 4) * 0.1).toFixed(3)})`);
  const drop = (t * 0.9) % 1;
  drawSweat(ctx, x + 58 * k, y - (150 - drop * 26) * k, k, 1 - drop * 0.5);
}

function drawSweat(ctx, x, y, k, a) {
  ctx.globalAlpha = a;
  shape(ctx, [[x, y - 13 * k], [x + 9 * k, y, x + 7 * k, y + 6 * k], [x, y + 13 * k, x - 7 * k, y + 6 * k], [x - 9 * k, y, x, y - 13 * k]], '#a9dcf2', INK, 3);
  ctx.globalAlpha = 1;
}

// lift：走路时离地多高。o: { t, mood, blink }
export function drawGuest(ctx, g, c, x, lift, o) {
  const { t, mood } = o;
  const boss = c.boss ? BOSS : { size: 1, sink: SINK };
  const shy = c.npc && c.npc.shy;
  if (!hasArt(c.kind)) {
    drawAnimal(ctx, STAND_IN[c.kind] || 'cat', x, g.head - lift - (c.boss ? 26 : 0), g.animal * (c.boss ? 1.6 : 1), o);
    return;
  }
  const friendly = c.npc && c.npc.warm && mood === 'calm';
  const hop = mood === 'happy' && !shy ? Math.abs(wave(t, 9)) * 14 : friendly ? Math.abs(wave(t, 5)) * 9 : 0;
  // 怕生的缩在台面后面，还有点抖。
  const y = g.counter + boss.sink + (shy ? 14 : 0);
  const shake = mood === 'angry' ? wave(t, 46) * 3 : shy ? wave(t, 30) * 1.2 : 0;
  const k = g.animal * boss.size;
  // 蹦和走路都用拉长来表现，脚下不离台面，切口才不会露出来。
  const stretch = wave(t, 2.4) * 0.012 + (lift + hop) / SIZE;
  sprite(ctx, `${c.kind}/${mood}`, x + shake, y, SIZE * k, { sx: 1 - stretch * 0.4, sy: 1 + stretch, rot: shy ? 0.05 : 0 });
  if (shy && mood !== 'angry') drawShy(ctx, x + shake, y, k, t);
}

// 名字牌立在台面前沿，不挡脸也不挡气泡。
export function drawPlate(ctx, g, c, x) {
  const { name, tag } = c.npc;
  const y = (g.counter + g.front) / 2;
  const nameW = textWidth(ctx, name, 26);
  const tagW = tag ? textWidth(ctx, tag, 20) + 8 : 0;
  const w = nameW + tagW + 22;
  box(ctx, x - w / 2, y - 20, w, 40, 14, '#fff6e2', INK, 5);
  text(ctx, name, x - w / 2 + 11, y + 1, 26, '#c9502f', { align: 'left' });
  if (tag) text(ctx, tag, x + w / 2 - 11, y + 2, 20, '#8a6350', { align: 'right' });
}
