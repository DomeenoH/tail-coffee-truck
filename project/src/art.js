// 官方立绘。由 tools/build_art.py 从 assets/art 生成；路径写成完整字面量，打包工具才认得出来。
import { at } from './draw.js';

const FILES = {
  calm: 'assets/art/calm.png',
  happy: 'assets/art/happy.png',
  panic: 'assets/art/panic.png',
  angry: 'assets/art/angry.png',
  cheer: 'assets/art/cheer.png',
  walk: 'assets/art/walk.png',
  machine: 'assets/art/machine.png',
  truck: 'assets/art/truck.png',
};
const images = {};

export function loadArt(name) {
  return new Promise((done) => {
    const image = new Image();
    image.onload = () => { images[name] = image; done(); };
    image.onerror = () => { console.error('立绘加载失败', name); done(); };
    image.src = FILES[name];
  });
}

export const loadAllArt = () => Object.keys(FILES).filter((name) => !images[name]).forEach(loadArt);

// 以底边中点为锚，按高度等比画。没加载好就先不画。
export function sprite(ctx, name, x, y, h, { sx = 1, sy = 1, rot = 0 } = {}) {
  const image = images[name];
  if (!image) return;
  const w = (image.width * h) / image.height;
  at(ctx, x, y, sx, sy, rot, () => ctx.drawImage(image, -w / 2, -h, w, h));
}
