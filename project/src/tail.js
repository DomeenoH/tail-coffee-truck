// 尾巴店长：官方立绘加一点挤压和抖动。原点是立绘底边中点。
import { hasArt, sprite } from './art.js';
import { wave } from './draw.js';

const POSE = { calm: 'calm', work: 'calm', happy: 'happy', panic: 'panic', angry: 'angry', cheer: 'cheer' };

// o: { t, mood: calm | work | happy | panic | angry | cheer }
export function drawTail(ctx, x, y, h, { t, mood }) {
  const hop = mood === 'happy' || mood === 'cheer' ? Math.abs(wave(t, 11)) * 0.06 : 0;
  const beat = mood === 'work' ? wave(t, 34) * 0.035 : wave(t, 3) * 0.012;
  const jitter = mood === 'panic' || mood === 'angry' ? wave(t, 52) * 3 : 0;
  sprite(ctx, hasArt(POSE[mood]) ? POSE[mood] : 'calm', x + jitter, y - hop * h, h, { sx: 1 - beat, sy: 1 + beat, rot: mood === 'work' ? wave(t, 17) * 0.03 : wave(t, 2) * 0.012 });
}
