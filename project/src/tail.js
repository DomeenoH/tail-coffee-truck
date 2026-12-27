// 尾巴店长：长白毛、棕色垂耳、红琥珀眼、穿围裙。原点在头的中心，头宽约 150。
import { INK, at, ell, fluff, line, paw, shape, wave } from './draw.js';

const FUR = '#fffaf1';
const SHADE = '#eadccb';
const EAR = '#a8683f';
const EAR_DARK = '#85502f';

function ear(ctx, side, swing) {
  at(ctx, side * 56, -40, side, 1, swing * side, () => {
    shape(ctx, [[-20, -8], [2, -34, 28, -12], [54, 22, 46, 74], [42, 104, 24, 98], [20, 108, 10, 94], [-2, 98, -4, 78], [-6, 34, -20, -8]], EAR, INK, 5.5);
    shape(ctx, [[2, 26], [8, 62, 8, 84]], null, EAR_DARK, 4.5, false);
    shape(ctx, [[22, 30], [28, 62, 26, 84]], null, EAR_DARK, 4.5, false);
  });
}

function eyes(ctx, mood, blink, look) {
  for (const side of [-1, 1]) {
    const x = side * 29;
    if (mood === 'happy') {
      line(ctx, [[x - 12, 8], [x, -9, x + 12, 8]], '#8f2f1d', 6.5);
    } else if (blink) {
      line(ctx, [[x - 11, 4], [x, 10, x + 11, 4]], INK, 6);
    } else {
      ell(ctx, x, 3, 13, 15.5, '#7a2418', INK, 4);
      ell(ctx, x + look * 2, 5.5, 10, 11, '#d4482a');
      ell(ctx, x + look * 2, 9, 7, 6, '#f59a43');
      ell(ctx, x + look * 2.6, 3, 4.8, 6, '#3a120c');
      ell(ctx, x - 4 + look, -3, 4.6, 5, '#ffffff');
      ell(ctx, x + 5 + look, 9, 2.2, 2.2, '#ffffff');
    }
    if (mood === 'oops') line(ctx, [[x - side * 10, -25], [x + side * 10, -18]], INK, 5);
  }
}

function mouth(ctx, mood) {
  ell(ctx, 0, 19, 9.5, 7, '#54332a');
  ell(ctx, -3, 16.5, 3, 2, '#a98476');
  if (mood === 'happy') {
    shape(ctx, [[-15, 30], [0, 35, 15, 30], [14, 53, 0, 53], [-14, 53, -15, 30]], '#a83c36', INK, 4.5);
    ell(ctx, 0, 46, 8, 5, '#ff9c92');
  } else if (mood === 'oops') {
    line(ctx, [[-10, 38], [-3, 32, 2, 37], [7, 42, 12, 36]], INK, 5);
  } else {
    line(ctx, [[-14, 29], [-8, 39, 0, 29], [8, 39, 14, 29]], INK, 5);
  }
}

// o: { t, mood: calm | work | happy | oops, blink, look, hop }
export function drawTail(ctx, x, y, s, o) {
  const { t, mood = 'calm', blink = false, look = 0 } = o;
  const happy = mood === 'happy';
  const bounce = happy ? -Math.abs(wave(t, 10)) * 12 : mood === 'work' ? wave(t, 13) * 2.5 : wave(t, 2.2) * 2;
  at(ctx, x, y, s, s, 0, () => {
    // 大尾巴
    at(ctx, 62, 122, 1, 1, wave(t, happy ? 17 : 5) * (happy ? 0.4 : 0.16), () => {
      shape(ctx, [[-12, 14], [20, 34, 52, 8], [86, -26, 62, -72], [60, -46, 40, -52], [44, -30, 22, -34], [18, -14, -12, 14]], FUR, INK, 5.5);
      line(ctx, [[20, 6], [44, -8, 52, -36]], SHADE, 4.5);
    });
    // 身体和围裙
    fluff(ctx, 0, 122, 60, 62, 14, 4, FUR, INK, 5.5, 0.2);
    shape(ctx, [[-32, 76], [32, 76], [40, 104, 52, 112], [58, 150, 50, 190], [-50, 190], [-58, 150, -52, 112], [-40, 104, -32, 76]], '#5fa796', INK, 5);
    line(ctx, [[-32, 78], [-38, 62, -42, 56]], '#3f7d6f', 7);
    line(ctx, [[32, 78], [38, 62, 42, 56]], '#3f7d6f', 7);
    shape(ctx, [[-24, 122], [24, 122], [24, 150], [22, 160, 12, 160], [-12, 160], [-22, 160, -24, 150]], '#7cc0ae', INK, 4);
    paw(ctx, 0, 141, 14, '#fff3dc');
    at(ctx, 0, bounce, 1, 1, happy ? wave(t, 10) * 0.05 : wave(t, 1.4) * 0.02 + look * 0.04, () => {
      const flap = happy ? wave(t, 20) * 0.16 : wave(t, 2.2, 1) * 0.03;
      // 头：蓬蓬的长毛
      fluff(ctx, 0, 0, 72, 64, 17, 4.5, FUR, INK, 5.5, 0.1);
      line(ctx, [[-60, 34], [-50, 46, -38, 48]], SHADE, 4.5);
      line(ctx, [[60, 34], [50, 46, 38, 48]], SHADE, 4.5);
      ear(ctx, -1, -flap);
      ear(ctx, 1, -flap);
      // 额前的毛
      shape(ctx, [[-30, -50], [-26, -30, -8, -26], [-10, -36, -6, -42], [0, -26, 14, -24], [12, -36, 16, -42], [22, -32, 32, -34], [30, -56, 0, -64], [-22, -62, -30, -50]], FUR, null);
      line(ctx, [[-28, -46], [-24, -30, -8, -26], [-10, -36, -6, -42]], SHADE, 4.5);
      line(ctx, [[-6, -42], [0, -26, 14, -24], [12, -36, 16, -42]], SHADE, 4.5);
      line(ctx, [[16, -42], [22, -32, 32, -34]], SHADE, 4.5);
      ell(ctx, -46, 25, 12, 7.5, 'rgba(255,138,120,.5)');
      ell(ctx, 46, 25, 12, 7.5, 'rgba(255,138,120,.5)');
      eyes(ctx, mood, blink, look);
      mouth(ctx, mood);
      // 咖啡师小帽
      at(ctx, 4, -64, 1, 1, 0.07, () => {
        shape(ctx, [[-32, 2], [-40, -34, -4, -34], [40, -36, 32, 2], [0, -8, -32, 2]], '#5fa796', INK, 5);
        shape(ctx, [[-36, 4], [0, -10, 36, 4], [34, 14, 28, 12], [0, 2, -28, 12], [-34, 14, -36, 4]], '#3f7d6f', INK, 4.5);
        paw(ctx, 0, -17, 9, '#fff3dc');
      });
    });
  });
}

// 小爪子搭在窗台上，要画在窗台前面，所以单独一层。
export function drawPaws(ctx, x, y, s, t, busy) {
  for (const side of [-1, 1]) {
    at(ctx, x + side * 52 * s, y + (busy ? wave(t, 13, side) * 5 : 0), s, s, 0, () => {
      ell(ctx, 0, 0, 17, 14, FUR, INK, 5);
      line(ctx, [[-5, 4], [-5, 10]], INK, 3);
      line(ctx, [[5, 4], [5, 10]], INK, 3);
    });
  }
}
