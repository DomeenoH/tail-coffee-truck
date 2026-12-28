// 平台层：抖音小站。宿主能力只在这里碰，玩法和画面不直接用 dy；只有首屏就绪写在 main.js 里。
// B 站版打包时用 bili/platform.js 换掉这个文件，两边导出的字段要一致。
export const platform = {
  // 详情右侧这么宽留给抖音的手势和按钮。
  edge: { feed: 0, detail: 44 },
  // 详情右下角是抖音的音乐开关，避让区里没有报，自己留出这么大一块。
  corner: 56,
  createBoard: null,
  viewport: () => ({ width: window.innerWidth, height: window.innerHeight }),
  refreshSafeArea: () => dy.refreshSafeArea(),
  watchSafeArea: (callback) => dy.watchSafeArea(callback),
  onLifecycle: (callback) => dy.onLifecycleChange(callback),
  enterDetail: () => dy.enterDetail(),
  loadArchive: () => dy.loadArchive(),
  saveArchive: (raw) => dy.saveArchive(raw),
  loadFont: (path) => (dy.loadFont ? dy.loadFont(path) : null),
  smooth() { if (dy.setPreferredFramesPerSecond) dy.setPreferredFramesPerSecond(60); },
  buzz() { if (typeof dy.vibrateShort === 'function') dy.vibrateShort({}); },
};
