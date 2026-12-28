// 八位小动物顾客。原点在头的中心，头宽约 124，身体往下长到 130。
import { INK, at, ell, line, shape, wave } from './draw.js';

const LOOK = {
  cat: { fur: '#f7b267', belly: '#ffe3bd', dark: '#e08a3c', inner: '#ffc9b5', wear: '#6fb7a8', rx: 62, ry: 53 },
  rabbit: { fur: '#fff0ea', belly: '#ffffff', dark: '#f3cfc6', inner: '#ffb9b4', wear: '#f08d85', rx: 58, ry: 54 },
  bear: { fur: '#b98058', belly: '#ecc9a2', dark: '#9a6644', inner: '#ecc9a2', wear: '#f3c75d', rx: 62, ry: 55 },
  fox: { fur: '#ee7f4b', belly: '#fff3e4', dark: '#6b3d30', inner: '#ffd2bc', wear: '#5d8fb8', rx: 62, ry: 52 },
  panda: { fur: '#fffaf2', belly: '#fffaf2', dark: '#4d4344', inner: '#6c5f60', wear: '#8fc07a', rx: 63, ry: 56 },
  capy: { fur: '#c09468', belly: '#d8b48a', dark: '#93683f', inner: '#a87b50', wear: '#e9a24d', rx: 58, ry: 56 },
  hamster: { fur: '#f6cd8b', belly: '#fff8ea', dark: '#dfa55c', inner: '#ffc3b3', wear: '#b896d1', rx: 64, ry: 54 },
  frog: { fur: '#94cc7c', belly: '#e8f6c9', dark: '#6cab5a', inner: '#c3e6a6', wear: '#f5a55a', rx: 65, ry: 50 },
};

function backEars(ctx, kind, c, t) {
  const flick = wave(t, 2.1) * 0.05 + Math.max(0, wave(t, 0.9, 1) - 0.94) * 4;
  for (const side of [-1, 1]) {
    const turn = side * flick;
    if (kind === 'cat' || kind === 'fox') {
      const big = kind === 'fox' ? 1.18 : 1;
      at(ctx, side * 38, -36, side * big, big, turn, () => {
        shape(ctx, [[-20, 6], [-10, -30, 14, -46], [26, -52, 27, -38], [32, -8, 22, 18]], c.fur, INK, 5);
        if (kind === 'fox') shape(ctx, [[2, -34], [8, -44, 14, -46], [26, -52, 27, -38], [28, -30, 28, -24], [14, -30, 2, -34]], c.dark);
        shape(ctx, [[-6, 0], [0, -20, 15, -30], [20, -12, 14, 6]], c.inner);
      });
    } else if (kind === 'rabbit') {
      at(ctx, side * 24, -44, side, 1, side * 0.1 + turn, () => {
        shape(ctx, [[-15, 10], [-24, -52, 0, -70, 9, -56], [21, -42, 20, -14, 15, 10]], c.fur, INK, 5);
        shape(ctx, [[-6, 2], [-10, -36, 0, -50, 5, -43], [12, -32, 10, -8, 7, 2]], c.inner);
      });
    } else if (kind === 'frog') {
      ell(ctx, side * 32, -44, 23, 23, c.fur, INK, 5);
    } else {
      const r = { bear: 20, panda: 21, capy: 12, hamster: 18 }[kind];
      const x = { bear: 46, panda: 46, capy: 42, hamster: 46 }[kind];
      const y = { bear: -42, panda: -44, capy: -48, hamster: -40 }[kind];
      ell(ctx, side * x, y, r, r, kind === 'panda' ? c.dark : c.fur, INK, 5);
      ell(ctx, side * x, y + 2, r * 0.52, r * 0.52, c.inner);
    }
  }
}

function tail(ctx, kind, c, t, happy) {
  const wag = wave(t, happy ? 16 : 3) * (happy ? 0.42 : 0.14);
  at(ctx, 40, 104, 1, 1, wag, () => {
    if (kind === 'cat') {
      line(ctx, [[0, 0], [44, 4, 42, -38, 32, -50]], INK, 22);
      line(ctx, [[0, 0], [44, 4, 42, -38, 32, -50]], c.fur, 13);
    } else if (kind === 'fox') {
      shape(ctx, [[-6, 6], [34, 24, 66, -14, 44, -62], [30, -36, 6, -32, -6, -12]], c.fur, INK, 5);
      shape(ctx, [[53, -28], [54, -46, 44, -62], [38, -48, 30, -40], [38, -26, 53, -28]], c.belly);
    } else if (kind === 'rabbit' || kind === 'hamster' || kind === 'bear') {
      ell(ctx, 10, 0, 15, 15, c.belly, INK, 5);
    }
  });
}

function body(ctx, kind, c, wavePaw, t) {
  shape(ctx, [[-36, 30], [-54, 70, -54, 130], [54, 130], [54, 70, 36, 30]], kind === 'panda' ? c.dark : c.fur, INK, 5);
  ell(ctx, 0, 98, 31, 38, c.belly);
  // 小围巾
  shape(ctx, [[-42, 38], [0, 62, 42, 38], [48, 50, 42, 58], [0, 80, -42, 58], [-48, 50, -42, 38]], c.wear, INK, 4.5);
  shape(ctx, [[14, 64], [32, 60], [38, 92], [20, 96]], c.wear, INK, 4.5);
  const arm = kind === 'panda' ? c.dark : c.fur;
  for (const side of [-1, 1]) {
    const up = wavePaw ? 2.45 + wave(t, 14, side) * 0.25 : 0.28;
    at(ctx, side * 43, 66, side, 1, side * up * -1, () => {
      shape(ctx, [[-10, 0], [-14, 34, 0, 40], [15, 38, 12, 0]], arm, INK, 5);
    });
  }
}

function patches(ctx, kind, c) {
  if (kind === 'cat') {
    for (const [x, len] of [[-15, 17], [0, 23], [15, 17]]) line(ctx, [[x, -50], [x * 0.8, -50 + len]], c.dark, 7);
    for (const side of [-1, 1]) {
      line(ctx, [[side * 59, -2], [side * 44, 0]], c.dark, 6);
      line(ctx, [[side * 57, 14], [side * 45, 13]], c.dark, 6);
    }
    ell(ctx, 0, 24, 25, 17, c.belly);
  } else if (kind === 'fox') {
    for (const side of [-1, 1]) shape(ctx, [[side * 60, 2], [side * 32, 2, side * 10, 20], [0, 26], [0, 50], [side * 46, 48, side * 60, 2]], c.belly);
  } else if (kind === 'bear') {
    ell(ctx, 0, 21, 28, 21, c.belly);
  } else if (kind === 'panda') {
    for (const side of [-1, 1]) ell(ctx, side * 27, 0, 15, 20, c.dark, null, 0, side * 0.5);
  } else if (kind === 'capy') {
    ell(ctx, 0, 22, 35, 25, c.belly);
  } else if (kind === 'hamster') {
    for (const side of [-1, 1]) ell(ctx, side * 34, 22, 25, 23, c.belly);
    ell(ctx, 0, 20, 24, 24, c.belly);
    shape(ctx, [[-10, -52], [0, -12], [10, -52]], c.dark);
  } else if (kind === 'frog') {
    ell(ctx, 0, 33, 44, 14, c.belly);
  }
}

function face(ctx, kind, c, o) {
  const { mood, blink, look = 0 } = o;
  const frog = kind === 'frog';
  const ex = { frog: 32, capy: 36, panda: 26, fox: 27 }[kind] || 27;
  const ey = frog ? -44 : { capy: -8 }[kind] || 0;
  const on = kind === 'panda' ? '#fffaf2' : '#3c2620';
  for (const side of [-1, 1]) {
    const x = side * ex;
    if (frog) ell(ctx, x, ey, 16, 16, '#fffdf4');
    if (mood === 'happy') {
      line(ctx, [[x - 10, ey + 4], [x, ey - 11, x + 10, ey + 4]], on, 6);
    } else if (mood === 'angry') {
      line(ctx, [[x - side * 9, ey - 8], [x + side * 5, ey], [x - side * 9, ey + 8]].map((p) => [2 * x - p[0], p[1]]), on, 6);
    } else if (blink) {
      line(ctx, [[x - 9, ey + 1], [x, ey + 6, x + 9, ey + 1]], on, 5.5);
    } else {
      const shut = mood === 'tired' || kind === 'capy' ? 0.72 : 1;
      ell(ctx, x + look * 2.5, ey, 8.6, 11 * shut, '#3c2620');
      ell(ctx, x + look * 2.5 - 2.8, ey - 4 * shut, 3.5, 3.9 * shut, '#ffffff');
      ell(ctx, x + look * 2.5 + 3, ey + 4 * shut, 1.8, 1.8, '#ffffff');
      if (mood === 'tired') line(ctx, [[x - side * 11, ey - 20], [x + side * 9, ey - 15]], INK, 4.5);
    }
    ell(ctx, side * (frog ? 45 : 44), 18, 10, 6.5, mood === 'angry' ? 'rgba(238,86,66,.75)' : 'rgba(255,138,120,.55)');
  }
  const my = frog ? 8 : { capy: 27, bear: 23, hamster: 18, cat: 20, fox: 25 }[kind] || 18;
  if (frog) {
    ell(ctx, -5, my - 8, 2, 2, c.dark);
    ell(ctx, 5, my - 8, 2, 2, c.dark);
  } else if (kind === 'capy') {
    ell(ctx, 0, my - 13, 14, 8, '#6d482e');
  } else {
    ell(ctx, 0, my - 9, kind === 'bear' ? 9 : 6.5, kind === 'bear' ? 6.5 : 4.8, kind === 'rabbit' || kind === 'hamster' ? '#f0807a' : '#4a2f28');
  }
  if (mood === 'happy') {
    shape(ctx, [[-13, my], [0, my + 5, 13, my], [12, my + 20, 0, my + 20], [-12, my + 20, -13, my]], '#a83c36', INK, 4);
    ell(ctx, 0, my + 13, 7, 4.5, '#ff9c92');
  } else if (mood === 'angry') {
    line(ctx, [[-11, my + 9], [0, my - 3, 11, my + 9]], INK, 5);
  } else if (mood === 'tired') {
    line(ctx, [[-9, my + 4], [-3, my, 1, my + 4], [5, my + 8, 9, my + 3]], INK, 4.5);
  } else if (frog) {
    line(ctx, [[-24, my + 2], [0, my + 18, 24, my + 2]], INK, 4.5);
  } else {
    line(ctx, [[-11, my + 1], [-6, my + 9, 0, my + 1], [6, my + 9, 11, my + 1]], INK, 4.5);
  }
  if (kind === 'cat') {
    for (const side of [-1, 1]) {
      line(ctx, [[side * 50, 24], [side * 70, 21]], INK, 3);
      line(ctx, [[side * 49, 31], [side * 68, 34]], INK, 3);
    }
  }
}

// mood：calm / tired / angry / happy
export function drawAnimal(ctx, kind, x, y, s, o) {
  const c = LOOK[kind];
  const { t, mood = 'calm' } = o;
  const breathe = 1 + wave(t, 2.4) * 0.012;
  const hop = mood === 'happy' ? -Math.abs(wave(t, 9)) * 16 : 0;
  const shake = mood === 'angry' ? wave(t, 46) * 3 : 0;
  at(ctx, x + shake, y + hop, s, s * breathe, 0, () => {
    tail(ctx, kind, c, t, mood === 'happy');
    body(ctx, kind, c, mood === 'happy', t);
    at(ctx, 0, 0, 1, 1, mood === 'happy' ? wave(t, 9) * 0.06 : wave(t, 1.3) * 0.025, () => {
      backEars(ctx, kind, c, t);
      ell(ctx, 0, 0, c.rx, c.ry, c.fur, INK, 5);
      if (kind === 'frog') for (const side of [-1, 1]) ell(ctx, side * 32, -42, 19, 19, c.fur);
      patches(ctx, kind, c);
      ctx.beginPath();
      ctx.ellipse(0, 0, c.rx, c.ry, 0, kind === 'frog' ? -0.62 : 0, kind === 'frog' ? Math.PI + 0.62 : Math.PI * 2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.stroke();
      face(ctx, kind, c, o);
      if (kind === 'capy') {
        ell(ctx, 0, -66, 17, 15, '#f7a23b', INK, 4.5);
        shape(ctx, [[2, -80], [14, -94, 24, -84], [14, -76, 2, -80]], '#7fb35f', INK, 3.5);
        ell(ctx, -6, -71, 4, 3, '#ffd08a');
      }
    });
  });
}
