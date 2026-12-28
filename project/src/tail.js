// 尾巴店长：店主给的三张立绘（常态、胜利、委屈）加一点挤压和抖动。原点是立绘底边中点。
import { hasArt, sprite } from './art.js';
import { wave } from './draw.js';

const POSE = { calm: 'calm', work: 'calm', happy: 'happy', sad: 'sad' };

// o: { t, mood: calm | work | happy | sad, show }，show 是只画上面多少，下沿齐着 y。
export function drawTail(ctx, x, y, h, { t, mood, show = 1, lean = 0 }) {
  const hop = mood === 'happy' ? Math.abs(wave(t, 11)) * 0.06 : 0;
  const beat = mood === 'work' ? wave(t, 34) * 0.035 : wave(t, 3) * 0.012;
  const jitter = mood === 'sad' ? wave(t, 40) * 1.5 : 0;
  sprite(ctx, hasArt(POSE[mood]) ? POSE[mood] : 'calm', x + jitter + lean * 7, y - hop * h, h, {
    show, sx: 1 - beat, sy: 1 + beat, rot: lean * 0.065 + (mood === 'work' ? wave(t, 17) * 0.03 : wave(t, 2) * 0.012),
  });
}
