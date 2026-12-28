// B 站版自测：放在 /toy/<路径>/ 子目录下打开打好的包，用模拟的 Toy SDK 走登录、未登录、限流和安全区。
// 它不能代替 B 站里的真实预览。先跑 build_bili.mjs。
// 用法：node tools/playtest_bili.mjs [截图目录]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '../dist/bili');
const OUT = path.resolve(process.argv[2] || '/tmp/tail-shots-bili');
const BASE = '/toy/tail-coffee-truck/';
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg' };
const missing = [];
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const file = path.join(ROOT, url.slice(BASE.length) || 'index.html');
  if (!url.startsWith(BASE) || !fs.existsSync(file)) { missing.push(url); res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] }).end(fs.readFileSync(file));
}).listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));
const URL_BASE = `http://127.0.0.1:${server.address().port}${BASE}`;

let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed += 1; console.log(ok ? '✔' : '✖', name, extra); };

// 按官方类型声明模拟：错误带 type / code，云存储值不超过 1024 字节，分数必须是整数。
function sdk({ login, app, busy, store }) {
  const fail = (type, code) => Promise.reject(Object.assign(new Error(`[ToySDK] ${type}`), { type, code }));
  const calls = [];
  const people = ['咖啡续命中', '阿柴不加班', '一口闷拿铁', '夜班小猫', '这个名字特别特别长长到放不下怎么办'];
  const rows = people.map((nickname, i) => ({ nickname, avatar: '', score: 1980 - i * 310, scoreNote: i % 2 ? '第 5 局 · 手速 · 保鲜盒' : '' }));
  let mine = null;
  let left = busy;
  const ranked = () => [...rows, ...(mine ? [mine] : [])].sort((a, b) => b.score - a.score).map((r, i) => ({ ...r, rank: i + 1 }));
  window.MOCK = { calls, store: { ...store }, get mine() { return mine; } };
  window.toy = {
    isSupport: async (name) => app && name === 'onContainerChange',
    onContainerChange(cb) { cb({ safeArea: { top: 88, right: 0, bottom: 34, left: 0 } }); return () => {}; },
    getCloudStorage: async () => { calls.push('load'); return login ? { ...window.MOCK.store } : fail('not_logged_in', -101); },
    async setCloudStorage(items) {
      calls.push('save');
      for (const value of Object.values(items)) if (new Blob([value]).size > 1024) return fail('http_error', 1);
      Object.assign(window.MOCK.store, items);
      return undefined;
    },
    async submitScore({ score, scoreNote }) {
      calls.push('submit');
      if (!Number.isInteger(score) || [...scoreNote].length > 200) return fail('invalid_param');
      if (!login) return fail('not_logged_in', -101);
      if (left > 0) { left -= 1; return fail('http_error', 307044); }
      if (!mine || score > mine.score) mine = { nickname: '我自己', avatar: '', score, scoreNote };
      return { score: mine.score };
    },
    getRankInfo: async () => { calls.push('list'); return { total: ranked().length, list: ranked() }; },
    async getMyRank() {
      calls.push('me');
      if (!login) return fail('not_logged_in', -101);
      const me = ranked().find((r) => r.nickname === '我自己');
      return me ? { ranked: true, rank: me.rank, score: me.score, scoreNote: '' } : { ranked: false, rank: 0, score: 0, scoreNote: '' };
    },
  };
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const PLANS = { w: 548, h: 1202 };
const RANK = [182, 989];

async function open({ w = 390, h = 844, login = true, app = false, busy = 0, store = {}, mock = true, touch = true, local = null }) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  const errors = [];
  const outside = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(URL_BASE) && !r.url().includes('toy-sdk.js')) outside.push(r.url()); });
  await page.route('**/toy-sdk.js', (r) => (mock ? r.fulfill({ contentType: 'text/javascript', body: '' }) : r.abort()));
  await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
  if (mock) await page.addInitScript(sdk, { login, app, busy, store });
  if (local) await page.addInitScript((raw) => { if (!localStorage.getItem('tail-coffee-truck-save')) localStorage.setItem('tail-coffee-truck-save', raw); }, local);
  const from = Date.now();
  await page.goto(URL_BASE);
  await page.waitForFunction(() => document.documentElement.classList.contains('ready'));
  const readyMs = Date.now() - from;
  await page.waitForTimeout(900);
  // 和 stage.js 的 makeLayout 同一套算法。
  const wide = Math.min(w, Math.round(h * 0.6));
  const top = (app ? 88 : 0) + 10;
  const bottom = h - (app ? 34 : 0) - 10;
  const k = Math.min((wide - 16) / PLANS.w, (bottom - top) / PLANS.h);
  const spare = Math.min(170, (bottom - top) / k - PLANS.h);
  const ox = w / 2;
  const oy = top + ((bottom - top) - (PLANS.h + spare) * k) * 0.5;
  const at = (x, y) => [ox + x * k, oy + y * k];
  const tap = (x, y) => (touch ? page.touchscreen.tap(...at(x, y)) : page.mouse.click(...at(x, y)));
  const shot = (name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
  return { page, context, errors, outside, tap, shot, readyMs, calls: () => page.evaluate(() => MOCK.calls) };
}

const save = (round, cards, score) => JSON.stringify({ v: 3, run: { round, cards, stock: { coffee: 0, milk: 0 }, score, offer: null }, best: { round: round - 1, score, wins: 0 }, met: {} });
const status = (p) => p.page.evaluate(() => [...document.querySelectorAll('.board .row b, .board .tip, .board .mine, .board .send:not([hidden])')].map((n) => n.textContent));

// 搓一下就不管了：气跑超过两位，打烊，自动提交这一轮的分。
async function lose(p) {
  await p.tap(0, 826);
  await p.page.waitForTimeout(1100);
  await p.tap(-130, 1000);
  await p.page.waitForFunction(() => MOCK.calls.includes('submit'), null, { timeout: 90000 });
  await p.page.waitForTimeout(1700);
}

async function backFromUpgrades(p) {
  await p.tap(172, 1144);
  await p.page.waitForTimeout(1300);
  await p.shot('end-upgrades');
  await p.tap(-218, 62);
  await p.page.waitForTimeout(600);
}

const main = await open({ store: { save: save(3, ['quick', 'keep'], 640) } });
check('子目录下打开，首屏就绪', main.readyMs < 1500, `${main.readyMs}ms`);
await main.shot('start');
await main.tap(...RANK);
await main.page.waitForTimeout(200);
await main.shot('board-before');
check('没开始时能看榜', (await status(main)).includes('我还没上榜，共 5 人'), JSON.stringify(await status(main)));
await main.page.click('.close');
await lose(main);
await main.shot('end');
const got = await main.page.evaluate(() => MOCK.mine);
check('打烊后提交这一轮的总收入', got && got.score === 640 && got.scoreNote.startsWith('第 3 局'), JSON.stringify(got));
check('一轮只提交一次', (await main.calls()).filter((c) => c === 'submit').length === 1);
await backFromUpgrades(main);
await main.tap(...RANK);
await main.page.waitForTimeout(200);
await main.shot('board-after');
check('榜上看得到自己', (await status(main)).some((s) => s.startsWith('我：第 6 名，640 分')), JSON.stringify(await status(main)));
const reads = (await main.calls()).length;
await main.page.click('.tab:nth-child(2)');
await main.page.waitForTimeout(150);
await main.page.click('.tab:nth-child(1)');
await main.page.waitForTimeout(150);
check('切换榜单用缓存，不重复读', (await main.calls()).length === reads + 2);
await main.page.click('.close');
await main.tap(0, 826);
await main.page.waitForTimeout(3600);
check('再来一轮，进度进云存档', JSON.parse(await main.page.evaluate(() => MOCK.store.save)).run.round === 1);
check('全程无报错、无外链', main.errors.length + main.outside.length === 0, [...main.errors, ...main.outside].slice(0, 3).join(' | '));
await main.context.close();

const guest = await open({ login: false, local: save(3, [], 320) });
await lose(guest);
await guest.shot('end-guest');
await backFromUpgrades(guest);
await guest.tap(...RANK);
await guest.page.waitForTimeout(200);
await guest.shot('board-guest');
const told = await status(guest);
check('没登录：能看榜，说明原因，可以重传', told.includes('登录 B 站后才能上榜') && told.includes('上传这次的 320 分'), JSON.stringify(told));
await guest.page.waitForTimeout(2500);
check('没登录：进度存在本机', JSON.parse(await guest.page.evaluate(() => localStorage.getItem('tail-coffee-truck-save'))).best.score === 320);
await guest.context.close();

const busy = await open({ busy: 1, store: { save: save(3, [], 500) } });
await lose(busy);
await busy.page.waitForTimeout(2600);
check('限流后隔几秒自动重试成功', (await busy.page.evaluate(() => MOCK.mine && MOCK.mine.score)) === 500, JSON.stringify(await busy.calls()));
await busy.context.close();

const app = await open({ app: true });
await app.shot('app');
check('B 站 App 安全区', app.errors.length === 0, app.errors[0] || '');
await app.context.close();

const desk = await open({ w: 1440, h: 900, touch: false });
await desk.shot('desktop-menu');
await desk.tap(0, 826);
await desk.page.waitForTimeout(1200);
await desk.tap(-130, 1000);
await desk.page.waitForTimeout(500);
await desk.shot('desktop');
check('桌面宽屏用鼠标能玩', desk.errors.length === 0, desk.errors[0] || '');
await desk.context.close();

const bare = await open({ mock: false });
await bare.tap(...RANK);
await bare.page.waitForTimeout(300);
await bare.shot('no-sdk');
check('SDK 没加载到也能玩', (await status(bare))[0] === '这里连不上排行榜，请在 B 站里打开', JSON.stringify(await status(bare)));
await bare.context.close();

check('包里没有缺文件', missing.length === 0, missing.join(' '));
await browser.close();
server.close();
console.log(failed ? `\n${failed} 项没过` : '\n全部通过', '截图在', OUT);
process.exit(failed ? 1 : 0);
