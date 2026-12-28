// 入口：画布、安全区、生命周期、首屏就绪、主循环。玩法在 scenes/ 和 src/。
import { createScene as createFeed } from './scenes/feed.js';
import { paintSky } from './src/ambient.js';
import { loadCore, loadLater } from './src/art.js';
import { loadSave, writeSave } from './src/archive.js';
import { setFont } from './src/draw.js';
import { platform } from './src/platform.js';
import { hush, music, nudge, warm } from './src/sound.js';
import { backdrop, makeLayout } from './src/stage.js';

// 官方检查只认写在入口里的这种调用；B 站版打包时换成 bili/ready.js。
const ready = dy.deferFeedReady();
const canvas = document.createElement('canvas');
document.body.appendChild(canvas);
const ctx = canvas.getContext('2d');
const backCanvas = document.createElement('canvas');
const back = backCanvas.getContext('2d');

const app = {
  writeSave,
  board: platform.createBoard ? platform.createBoard() : null,
  // 宿主控件和手势热区里的点按不归我们管。
  canTap(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (x > rect.width - platform.edge[current]) return false;
    if (!snapshot) return true;
    const s = snapshot.safeArea;
    if (x < s.left || x > s.right || y < s.top || y > s.bottom) return false;
    return !snapshot.avoidAreas.some((a) => x >= a.left && x <= a.right && y >= a.top && y <= a.bottom);
  },
};

const scenes = { feed: createFeed(app) };
let current = 'feed';
let mounted = null;
let wanted = 'feed';
let visible = false;
let snapshot = null;
let layout = null;
let layoutKey = '';
let sky = null;
let frame = null;
let last = 0;
let reported = false;
let loading = null;

function relayout() {
  const { width, height } = platform.viewport();
  if (!(width > 0 && height > 0)) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rects = snapshot ? [snapshot.safeArea, ...snapshot.avoidAreas] : [];
  const key = [width, height, dpr, current, ...rects.flatMap((r) => [r.left, r.top, r.right, r.bottom])].join();
  if (key === layoutKey) return;
  layoutKey = key;
  for (const c of [canvas, backCanvas]) {
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
  }
  layout = makeLayout(width, height, dpr, snapshot, current);
  scenes[current].shop.setLayout(layout);
  paintBack();
}

function paintBack() {
  sky = scenes[current].shop.sky;
  back.setTransform(layout.k, 0, 0, layout.k, layout.ox, layout.oy);
  backdrop(back, layout);
  paintSky(back, layout, sky);
}

function draw() {
  if (scenes[current].shop.sky !== sky) paintBack();
  const [dx, dy] = scenes[current].shop.shake();
  ctx.setTransform(1, 0, 0, 1, dx * layout.k, dy * layout.k);
  ctx.drawImage(backCanvas, 0, 0);
  ctx.setTransform(layout.k, 0, 0, layout.k, layout.ox + dx * layout.k, layout.oy + dy * layout.k);
  scenes[current].draw(ctx);
}

function loop(now) {
  frame = null;
  if (!visible) return;
  // 丢帧或切回前台时只补 50 毫秒，避免一下子跳过一大段。
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  scenes[current].tick(dt);
  draw();
  frame = requestAnimationFrame(loop);
}

function run() {
  if (!visible || frame !== null || !layout) return;
  last = performance.now();
  frame = requestAnimationFrame(loop);
}

function mount(name) {
  if (mounted && mounted !== name) scenes[mounted].unmount();
  current = name;
  relayout();
  // 只有真正切页才挂载；从后台回来停在原处，结算页也不会被冲掉。
  if (mounted !== name) scenes[name].mount();
  mounted = name;
  if (layout) draw();
  run();
}

function loadDetail() {
  if (!loading) {
    loading = import('./scenes/detail.js')
      .then((module) => { scenes.detail = module.createScene(app); })
      .catch((error) => { loading = null; console.error('详情加载失败', error); throw error; });
  }
  return loading;
}

function sync() {
  if (wanted === 'feed' || scenes.detail) { mount(wanted); return; }
  loadDetail().then(() => { if (wanted === 'detail') mount('detail'); }, () => {});
}

function report() {
  if (reported || !layout) return;
  reported = true;
  ready();
  setTimeout(() => {
    loadLater();
    warm();
    loadDetail().catch(() => {});
    loadSave();
  }, 0);
}

for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
  canvas.addEventListener(type, (event) => {
    if (!visible || !layout || wanted !== current) return;
    if (type === 'pointerdown') nudge();
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    scenes[current].pointer(type, { x: (x - layout.ox) / layout.k, y: (y - layout.oy) / layout.k }, event);
  });
}

window.addEventListener('resize', () => {
  snapshot = platform.refreshSafeArea();
  relayout();
});
platform.watchSafeArea((next) => {
  snapshot = next;
  relayout();
});

const family = platform.loadFont('fonts/TailRounded.ttf');
if (family) setFont(family);
else {
  const face = new FontFace('TailRounded', 'url(fonts/TailRounded.ttf)');
  face.load().then((loaded) => {
    document.fonts.add(loaded);
    setFont('TailRounded');
    layoutKey = '';
    relayout();
  }, (error) => console.warn('字体加载失败，先用系统字体', error));
}
platform.smooth();

platform.onLifecycle((state) => {
  visible = state.visible;
  wanted = state.scene || 'feed';
  if (!visible) {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    music(false);
    hush();
    return;
  }
  music(true);
  sync();
  if (state.type === 'show') loadSave();
});

// 宿主会在后台预启动：即使还不可见，也先把首屏画好再上报。
relayout();
if (wanted === 'feed') mount('feed');
// 尾巴、车、背景和台面画上去才算首屏画好；哪张没到就用代码画的顶上，最多等这么久。
const CORE_WAIT = 1500;
const core = loadCore().then(() => {
  layoutKey = '';
  relayout();
  if (layout && mounted) draw();
});
Promise.race([core, new Promise((done) => { setTimeout(done, CORE_WAIT); })]).then(report);
