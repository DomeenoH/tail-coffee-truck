import { platform } from './platform.js';

// 声音和震动。只播放包内 MP3；每个音效轮换三个播放器，连点不会互相掐断。
// 路径写成完整字面量，打包工具才认得出这些文件被用到。
const SOUNDS = {
  coffee: ['assets/sfx/coffee.mp3', 0.6],
  milk: ['assets/sfx/milk.mp3', 0.6],
  unit: ['assets/sfx/unit.mp3', 0.7],
  pour: ['assets/sfx/pour.mp3', 0.6],
  serve: ['assets/sfx/serve.mp3', 0.7],
  coin: ['assets/sfx/coin.mp3', 0.85],
  yay: ['assets/sfx/yay.mp3', 0.6],
  combo1: ['assets/sfx/combo1.mp3', 0.6],
  combo2: ['assets/sfx/combo2.mp3', 0.6],
  combo3: ['assets/sfx/combo3.mp3', 0.6],
  combo4: ['assets/sfx/combo4.mp3', 0.6],
  combo5: ['assets/sfx/combo5.mp3', 0.6],
  combo6: ['assets/sfx/combo6.mp3', 0.6],
  combo7: ['assets/sfx/combo7.mp3', 0.6],
  combo8: ['assets/sfx/combo8.mp3', 0.6],
  tap: ['assets/sfx/tap.mp3', 0.6],
  wrong: ['assets/sfx/wrong.mp3', 0.6],
  ring: ['assets/sfx/ring.mp3', 0.45],
  hurry: ['assets/sfx/hurry.mp3', 0.6],
  fever: ['assets/sfx/fever.mp3', 0.8],
  poof: ['assets/sfx/poof.mp3', 0.7],
  sad: ['assets/sfx/sad.mp3', 0.6],
  star: ['assets/sfx/star.mp3', 0.8],
  buy: ['assets/sfx/buy.mp3', 0.8],
  done: ['assets/sfx/done.mp3', 0.8],
  clash: ['assets/sfx/clash.mp3', 0.8],
  engine: ['assets/sfx/engine.mp3', 0.6],
};
const TRACKS = { bgm: ['assets/sfx/bgm.mp3', 0.34], rush: ['assets/sfx/rush.mp3', 0.4] };
const VOICES = 3;
const BUZZ_GAP = 60;
const players = {};
const tracks = {};
let track = 'bgm';
let wantBgm = false;
let buzzed = 0;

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
  if (pool.list.length < VOICES) pool.list.push(make(SOUNDS[name]));
  const audio = pool.list[pool.next % pool.list.length];
  pool.next += 1;
  audio.currentTime = 0;
  start(audio);
}

// 跟动画卡点的声音提前备好，第一次播才不会慢半拍。
export function warm() {
  for (const name of ['engine', 'clash']) {
    const audio = make(SOUNDS[name]);
    audio.load();
    players[name] = { list: [audio], next: 0 };
  }
}

export function music(on) {
  wantBgm = on;
  for (const [name, audio] of Object.entries(tracks)) if (!on || name !== track) audio.pause();
  if (!on) return;
  if (!tracks[track]) {
    tracks[track] = make(TRACKS[track]);
    tracks[track].loop = true;
  }
  if (tracks[track].paused) start(tracks[track]);
}

// 高峰和爆单换成更快的那条。
export function tempo(name) {
  if (track === name) return;
  track = name;
  if (wantBgm) music(true);
}

// 点按时补一次：背景音乐若还没真正响起来，就再试。
export function nudge() {
  if (wantBgm) music(true);
}

export function hush() {
  Object.values(players).forEach((pool) => pool.list.forEach((audio) => audio.pause()));
}

// 狂点时震动别排队，太密的直接丢掉。
export function buzz() {
  const now = performance.now();
  if (now - buzzed < BUZZ_GAP) return;
  buzzed = now;
  platform.buzz();
}
