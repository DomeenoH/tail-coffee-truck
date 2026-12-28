import test from 'node:test';
import assert from 'node:assert/strict';
import { progress, ribbon, seal, shadow, surface, title } from '../project/src/skin.js';

function canvas() {
  const stack = [];
  return {
    globalAlpha: 0.25, alphas: [], path: [], letters: [],
    save() { stack.push(this.globalAlpha); },
    restore() { this.globalAlpha = stack.pop(); },
    createLinearGradient: () => ({ addColorStop() {} }),
    beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
    arcTo(x, y, u, v, r) { assert.ok(r >= 0); this.path.push([x, u]); },
    arc(x, y, r) { assert.ok(r >= 0); },
    fill() { this.alphas.push(this.globalAlpha); },
    fillRect() { this.fill(); }, stroke() { this.fill(); },
    fillText() { this.letters.push(this.font); }, strokeText() {},
  };
}

test('短窄进度条的路径留在槽内，空尺寸不画', () => {
  for (const w of [0, 1, 4, 150]) for (const h of [-2, 0, 1, 6, 14, 18, 40]) for (const p of [-1, 0, 0.01, 1, 2]) {
    const c = canvas();
    progress(c, 0, 0, w, h, p);
    assert.equal(c.path.length === 0, w <= 0 || h <= 0);
    assert.ok(c.path.flat().every((x) => x >= 0 && x <= w));
    assert.equal(c.globalAlpha, 0.25);
  }
});
test('投影以偏移后的面板中心为轴', () => {
  const c = canvas();
  shadow(c, 10, 30, 100, 40, 4, { dx: 3 });
  const xs = c.path.flat();
  assert.equal((Math.max(...xs) + Math.min(...xs)) / 2, 63);
});
test('半透明高光不穿透，标题只印正文及同字号阴影', () => {
  const c = canvas();
  surface(c, 0, 0, 100, 40, 8);
  ribbon(c, 0, 0, 100, 40);
  seal(c, 0, 0, 20);
  title(c, '开张', 0, 0, 56);
  assert.deepEqual(c.letters, ['56px sans-serif', '56px sans-serif']);
  assert.ok(c.alphas.every((a) => a <= 0.25));
  assert.equal(c.globalAlpha, 0.25);
});

test('不透明纸面先铺实底再画渐变，淡出只填一层', () => {
  for (const opacity of [1, 0.45]) {
    const c = canvas();
    c.globalAlpha = opacity;
    const paints = [];
    c.fill = () => paints.push(c.fillStyle);
    surface(c, 0, 0, 100, 50, 10, { top: '#faf0cd', shine: false, stroke: null });
    assert.equal(paints[3], '#faf0cd');
    assert.equal(paints.length, opacity === 1 ? 5 : 4);
    if (opacity === 1) assert.equal(typeof paints[4], 'object');
    assert.equal(c.globalAlpha, opacity);
  }
});
