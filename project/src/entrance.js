// 只占店窗右上角，订单从 y=376 开始。和入座同时播，不设点按区。
import { ribbon, title } from './skin.js';
import { sprite } from './art.js';
import { at, backOut, clamp, line, text, wave } from './draw.js';

export const ENTRANCE = 1.3;
const LOOK = {
  shixian: { base: '#4a5160', hot: '#ffa02e', latin: 'SHI XIAN' },
  xingsui: { base: '#24457f', hot: '#ff8a2b', latin: 'XING SUI' },
  xuebicheng: { base: '#d3281d', hot: '#ffb52e', latin: 'XUE BI CHENG' },
  ruilin: { base: '#7a3bb5', hot: '#ffd23f', latin: 'RUI LIN' },
};

export function drawEntrance(ctx, g, npc, age, t) {
  const look = LOOK[npc.id];
  const k = backOut(age / 0.23) * clamp((ENTRANCE - age) / 0.18);
  if (k <= 0) return;
  at(ctx, g.w * 0.21, g.sill - 190, k, k, -0.045, () => {
    ribbon(ctx, -125, -46, 250, 92, { top: look.base, bottom: '#362437', tail: 12 });
    for (let i = 0; i < 3; i++) {
      const x = -102 + wave(t, 14, i) * 7;
      line(ctx, [[x - 22, 16 * i - 24], [x + 24, 16 * i - 24]], look.hot, 4);
    }
    sprite(ctx, `npc-${npc.id}/${npc.warm ? 'happy' : 'calm'}`, -74, 42, 108);
    title(ctx, npc.name, 45, -8, 43, { fill: '#fffdf6', outline: '#281d23', width: 6, max: 140 });
    text(ctx, npc.tag || look.latin, 45, 24, 22, look.hot, { max: 138, outline: '#281d23', width: 4 });
  });
}
