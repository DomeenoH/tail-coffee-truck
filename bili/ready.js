// 首屏画好之前先盖着，免得闪白。
export const deferFeedReady = () => () => document.documentElement.classList.add('ready');
