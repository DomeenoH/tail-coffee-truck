// 声音和震动。只播放包内 MP3；每个音效轮换两个播放器，连点不会互相掐断。
// 路径写成完整字面量，打包工具才认得出这些文件被用到。
const SOUNDS = {
  brew: ['assets/sfx/brew.mp3', 0.7],
  froth: ['assets/sfx/froth.mp3', 0.75],
  pour: ['assets/sfx/pour.mp3', 0.75],
  lid: ['assets/sfx/lid.mp3', 0.9],
  paw: ['assets/sfx/paw.mp3', 0.9],
  serve: ['assets/sfx/serve.mp3', 0.7],
  coin: ['assets/sfx/coin.mp3', 0.85],
  yay: ['assets/sfx/yay.mp3', 0.6],
  tap: ['assets/sfx/tap.mp3', 0.6],
  wrong: ['assets/sfx/wrong.mp3', 0.6],
  ring: ['assets/sfx/ring.mp3', 0.55],
  crow: ['assets/sfx/crow.mp3', 0.6],
  poof: ['assets/sfx/poof.mp3', 0.7],
  sad: ['assets/sfx/sad.mp3', 0.6],
  done: ['assets/sfx/done.mp3', 0.8],
};
const players = {};
let bgm = null;
let wantBgm = false;

// 浏览器要求先有手势、宿主静音或来电都可能让播放失败，不影响游戏，下次点按会再试。
function start(audio) {
  const pending = audio.play();
  if (pending && pending.catch) pending.catch(() => {});
}

function make([src, volume]) {
  const audio = new Audio(src);
  audio.volume = volume;
  return audio;
}

export function play(name) {
  const pool = players[name] || (players[name] = { list: [], next: 0 });
  if (pool.list.length < 2) pool.list.push(make(SOUNDS[name]));
  const audio = pool.list[pool.next % pool.list.length];
  pool.next += 1;
  audio.currentTime = 0;
  start(audio);
}

export function music(on) {
  wantBgm = on;
  if (!bgm) {
    if (!on) return;
    bgm = make(['assets/sfx/bgm.mp3', 0.32]);
    bgm.loop = true;
  }
  if (on) start(bgm);
  else bgm.pause();
}

// 点按时补一次：背景音乐若还没真正响起来，就再试。
export function nudge() {
  if (wantBgm && bgm && bgm.paused) start(bgm);
}

export function hush() {
  Object.values(players).forEach((pool) => pool.list.forEach((audio) => audio.pause()));
}

export function buzz() {
  if (typeof dy.vibrateShort === 'function') dy.vibrateShort({});
}
