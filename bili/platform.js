// 平台层：B 站 Toy。打包时替换 project/src/platform.js，两边导出的字段要一致。
import { createBoard } from './board.js';

const KEY = 'save';
const LOCAL = 'tail-coffee-truck-save';
// 桌面宽屏时只用中间一条竖屏。
const RATIO = 0.6;
const PAD = 10;
const RETRY = ['http_error', 'network_error'];

const toy = window.toy || null;
const root = document.documentElement;
let inset = { top: 0, bottom: 0 };
let notify = null;
let cloud = false;

function viewport() {
  const height = window.innerHeight;
  const width = Math.min(window.innerWidth, Math.round(height * RATIO));
  root.style.setProperty('--w', `${width}px`);
  root.style.setProperty('--h', `${height}px`);
  return { width, height };
}

// 触摸之后浏览器会补发一次 click，会落到刚打开的排行榜上把它关掉。
document.addEventListener('touchend', (event) => { if (event.target.tagName === 'CANVAS') event.preventDefault(); }, { passive: false });

function snapshot() {
  const { width, height } = viewport();
  return { safeArea: { left: 0, right: width, top: inset.top + PAD, bottom: height - inset.bottom - PAD }, avoidAreas: [] };
}

// 网页端没有容器，会抛 unsupported，按普通浏览器布局。
async function watchContainer() {
  if (!toy || !(await toy.isSupport('onContainerChange'))) return;
  toy.onContainerChange(({ safeArea }) => {
    inset = { top: safeArea.top, bottom: safeArea.bottom };
    if (notify) notify(snapshot());
  });
}

// 隐私模式下 localStorage 可能不让用，那就只在这次打开里有进度。
function local(action) {
  try { return action(window.localStorage); } catch (error) { console.warn('本地存档不可用', error); return null; }
}

export const platform = {
  edge: { feed: 0, detail: 0 },
  corner: 0,
  createBoard: () => createBoard(toy),
  viewport,
  refreshSafeArea: snapshot,
  watchSafeArea(callback) {
    notify = callback;
    callback(snapshot());
    watchContainer().catch((error) => console.warn('读不到容器安全区', error));
  },
  // Toy 打开就是完整游戏，没有 Feed 那一屏。
  onLifecycle(callback) {
    const send = (type) => callback({ type, visible: !document.hidden, scene: 'detail' });
    document.addEventListener('visibilitychange', () => send(document.hidden ? 'hide' : 'show'));
    send('show');
  },
  enterDetail: async () => {},
  // 登录了用云存档，没登录存在本机。网络出错时不当成没有存档，免得把云端盖掉。
  async loadArchive() {
    let raw;
    try {
      if (!toy) throw Object.assign(new Error('没有 Toy SDK'), { type: 'unsupported' });
      raw = (await toy.getCloudStorage([KEY]))[KEY];
      cloud = true;
    } catch (error) {
      if (RETRY.includes(error.type)) return { ok: false, code: error.code || error.type };
    }
    const archive = raw || local((store) => store.getItem(LOCAL));
    return { ok: true, exist: Boolean(archive), archive };
  },
  async saveArchive(raw) {
    if (!cloud) { local((store) => store.setItem(LOCAL, raw)); return { ok: true }; }
    try {
      await toy.setCloudStorage({ [KEY]: raw });
      return { ok: true };
    } catch (error) {
      return { ok: false, code: error.code || error.type };
    }
  },
  loadFont: () => null,
  smooth() {},
  buzz() { if (navigator.vibrate) navigator.vibrate(12); },
};
