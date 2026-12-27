// 模拟抖音宿主，用真实触摸把 Feed 一单和详情的两整天打完，截图留证。
// 它不能代替官方 check / preview 和真机，只负责在没登录 CLI 时尽早发现问题。
// 用法：npm i --no-save playwright-core && node tools/playtest.mjs [截图目录]
// 浏览器默认 /usr/bin/chromium，可用环境变量 CHROMIUM 指定。
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '../project');
const OUT = path.resolve(process.argv[2] || '/tmp/tail-shots');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, req.url.split('?')[0].replace(/^\/$/, '/index.html'));
  if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(fs.readFileSync(file));
}).listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));
const URL_BASE = `http://127.0.0.1:${server.address().port}/`;

let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed += 1; console.log(ok ? '✔' : '✖', name, extra); };
const rect = (left, top, right, bottom) => ({ left, top, right, bottom });

// 390x761 Feed / 390x844 详情用官方模拟器 1.3.1 给的数值，其余尺寸是估的，都不是真机数值。
function areas(w, h, official) {
  if (official) {
    return {
      feed: { safeArea: rect(12, 116, 378, 668), avoidAreas: [rect(329, 356, 390, 658)] },
      detail: { safeArea: rect(20, 108, 370, 814), avoidAreas: [] },
    };
  }
  return {
    feed: { safeArea: rect(0, 88, w, h - 60), avoidAreas: [rect(w - 64, h * 0.42, w, h * 0.86), rect(0, h * 0.83, w * 0.8, h - 60)] },
    detail: { safeArea: rect(16, 92, w - 16, h - 34), avoidAreas: [rect(w - 60, h - 90, w, h - 34)] },
  };
}

function host({ areas: zones, start, noArea, store: saved }) {
  const on = {};
  const events = {};
  let scene = start;
  window.HOST = {
    calls: [],
    played: {},
    store: saved,
    go(next) { scene = next; events.sceneChange({ scene }); if (!noArea && on.onSafeAreaChange) on.onSafeAreaChange(zones[scene]); },
    hide() { on.onHide(); },
    show() { on.onShow({}); },
    zones: noArea ? null : zones,
  };
  window.tt = {
    getSystemInfoSync: () => ({ platform: 'devtools', windowWidth: innerWidth, windowHeight: innerHeight, ...(noArea ? {} : zones[scene]) }),
    onSafeAreaChange(cb) { on.onSafeAreaChange = cb; },
    offSafeAreaChange() {},
    onGameContainerEvent(name, cb) { events[name] = cb; cb({ scene }); },
    onShow(cb) { on.onShow = cb; },
    onHide(cb) { on.onHide = cb; },
    vibrateShort() {},
    callGameContainerMethod({ method, success }) {
      window.HOST.calls.push(method);
      if (method === 'enterDetail') setTimeout(() => window.HOST.go('detail'), 30);
      success({ data: { aid: '1' } });
    },
    request({ url, data, success }) {
      if (url.endsWith('save')) window.HOST.store = data.archive;
      const store = window.HOST.store;
      success({ statusCode: 200, header: {}, data: { BaseResp: { StatusCode: 0 }, update_time: 1, exist: store !== null, archive: store || '' } });
    },
  };
  const playAudio = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function play() {
    const name = this.src.split('/').pop();
    return playAudio.call(this).then(() => { window.HOST.played[name] = (window.HOST.played[name] || 0) + 1; });
  };
  // CLI 产物里由入口提供首屏上报，这里记录调用时刻。
  window.__dyDeferFeedReady = () => () => { window.HOST.readyAt = performance.now(); };
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

async function open({ w, h, dpr = 2, start = 'feed', noArea = false, official = false, store = null }) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  const outside = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(URL_BASE)) outside.push(r.url()); });
  await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
  await page.addInitScript(host, { areas: areas(w, h, official), start, noArea, store });
  await page.goto(URL_BASE);
  await page.waitForFunction(() => window.HOST.readyAt > 0);
  await page.evaluate(async () => {
    const [stage, bench, shared, shop, panels] = await Promise.all(['stage', 'bench', 'session', 'shop', 'panels'].map((n) => import(`/src/${n}.js`)));
    const layout = (scene) => stage.makeLayout(innerWidth, innerHeight, 1, window.HOST.zones && window.HOST.zones[scene], scene);
    const all = (scene, day) => { const r = bench.benchRects(layout(scene), day); return [...r.tray, ...r.keys, ...r.machines]; };
    window.PLAY = {
      layout, all, session: shared.session, next: panels.nextRect, cards: panels.cardRects,
      day: () => shared.session.detailDay,
      feedDay: () => shared.session.feedDay,
      // 眼下该点的位置；没单可做就去点机器囤货。
      target() {
        const g = layout('detail');
        const day = shared.session.detailDay;
        if (day.crow && !day.crow.hit && day.crow.t > 0.6) return { ...shop.crowAt(g, day.crow), act: 'crow' };
        let h = day.hint();
        if (h && h.act === 'bake' && day.oven.state === 'bake') h = null;
        if (!h) h = { act: 'pump', station: day.stock.coffee <= day.stock.milk ? 'coffee' : 'milk' };
        const list = h.act === 'collect' ? bench.pileRects(g, day) : all('detail', day);
        const r = list.find((b) => b.act === h.act && (h.id === undefined || b.id === h.id) && (h.at === undefined || b.at === h.at)
          && (!h.station || b.station === h.station) && (!h.kind || b.kind === h.kind));
        return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2, act: h.act } : null;
      },
    };
  });
  // 设计坐标 → 屏幕触摸
  const grids = {};
  const tap = async (scene, x, y) => {
    const g = grids[scene] || (grids[scene] = await page.evaluate((s) => { const { k, ox, oy } = PLAY.layout(s); return { k, ox, oy }; }, scene));
    await page.touchscreen.tap(g.ox + x * g.k, g.oy + y * g.k);
  };
  const shot = (name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
  return { page, context, errors, outside, tap, shot };
}

// 所有可点控件换算到屏幕上，逐个核对有没有压到避让区、够不够大。
async function checkZones(p, scene, label) {
  const bad = await p.page.evaluate((s) => {
    const g = PLAY.layout(s);
    const day = { stats: { tray: 5 }, plan: { menu: ['americano', 'latte', 'cocoa', 'strong', 'cookie'], ice: 1 } };
    const list = s === 'feed'
      ? [{ act: '主按钮', x: -212, y: g.buttons, w: 424, h: 106 }, { act: '入口', x: -160, y: g.buttons + 118, w: 320, h: 108 }]
      : [...PLAY.all(s, day), { act: '下一步', ...PLAY.next }, ...PLAY.cards().map((c) => ({ act: c.key, ...c })), { act: '顶栏', x: -g.w / 2, y: 0, w: g.w, h: 100 }];
    list.push({ act: '顾客区', x: -g.w / 2, y: g.bubble, w: g.w, h: g.counter - g.bubble });
    const out = [];
    for (const r of list) {
      const b = { l: g.ox + r.x * g.k, t: g.oy + r.y * g.k, r: g.ox + (r.x + r.w) * g.k, b: g.oy + (r.y + r.h) * g.k };
      if (Math.min(b.r - b.l, b.b - b.t) < 40) out.push(`${r.act} 太小 ${Math.round(Math.min(b.r - b.l, b.b - b.t))}`);
      if (s === 'detail' && b.r > innerWidth - 43.5) out.push(`${r.act} 进了右侧 44`);
      const z = window.HOST.zones && window.HOST.zones[s];
      if (!z) continue;
      if (b.l < z.safeArea.left - 0.5 || b.r > z.safeArea.right + 0.5 || b.t < z.safeArea.top - 0.5 || b.b > z.safeArea.bottom + 0.5) out.push(`${r.act} 出安全区`);
      for (const a of z.avoidAreas) if (b.r > a.left && b.l < a.right && b.b > a.top && b.t < a.bottom) out.push(`${r.act} 压到原生控件`);
    }
    return out;
  }, scene);
  check(`${label} ${scene} 控件避让与大小`, bad.length === 0, bad.join('；'));
}

async function feedRun(p, label) {
  const ready = await p.page.evaluate(() => window.HOST.readyAt);
  check(`${label} 首屏就绪 < 500ms`, ready < 500, `${Math.round(ready)}ms`);
  await p.shot(`${label}-feed-0`);
  const began = Date.now();
  let taps = 0;
  while (taps < 20 && await p.page.evaluate(() => PLAY.feedDay().income) === 0) {
    await p.page.waitForTimeout(900);
    await p.tap('feed', 0, 936);
    taps += 1;
    if (taps === 6) { await p.page.waitForTimeout(120); await p.shot(`${label}-feed-cup`); }
  }
  const sec = (Date.now() - began) / 1000;
  await p.page.waitForTimeout(250);
  await p.shot(`${label}-feed-paid`);
  const income = await p.page.evaluate(() => PLAY.feedDay().income);
  check(`${label} Feed 单击做完一单收到金币`, taps === 8 && income >= 20 && sec < 16, `${taps} 次点按 ${sec.toFixed(1)} 秒 收入 ${income}`);
}

const state = (p) => p.page.evaluate(() => {
  const d = PLAY.day();
  return { n: d.n, t: d.t, over: d.over, fever: d.fever, seats: d.customers.length, queue: d.queue, crow: Boolean(d.crow), burnt: d.oven.state, late: d.waiting().some((c) => c.patience / c.max < 0.28), income: d.income, orders: d.orders, lost: d.lost, taps: d.taps, fevers: d.fevers, combo: d.bestCombo, stars: d.stars() };
});

// 用真实触摸狂点一整天。pause 是两次点按之间的间隔。
async function dayRun(p, label, pause) {
  const done = new Set();
  const once = async (key, when) => { if (when && !done.has(key)) { done.add(key); await p.shot(`${label}-${key}`); } };
  const began = Date.now();
  let s = await state(p);
  let max = 0;
  while (!s.over && Date.now() - began < 130000) {
    max = Math.max(max, s.seats);
    await once('open', s.t > 0.5);
    await once('busy', s.seats === 3 && s.t > 14);
    await once('cut' /* 'd1-cut' */, s.fever > 5.3);
    await once('cut', s.fever > 5.3);
    await once('fever', s.fever > 0 && s.fever < 5);
    await once('late', s.late);
    await once('crow', s.crow);
    await once('sprint', s.t > 82);
    const at = await p.page.evaluate(() => PLAY.target());
    if (at) await p.tap('detail', at.x, at.y);
    await p.page.waitForTimeout(pause);
    s = await state(p);
  }
  const sec = (Date.now() - began) / 1000;
  check(`${label} 第 ${s.n} 天打到收摊`, s.over && sec < 112 && max <= 3, `${sec.toFixed(1)} 秒 收入 ${s.income} ${s.stars} 星 出单 ${s.orders} 气跑 ${s.lost} 狂点 ${s.taps} 爆单 ${s.fevers} 连击 ${s.combo}`);
  await p.page.waitForTimeout(2600);
  await p.shot(`${label}-result`);
  return s;
}

async function fps(p, label) {
  const slow = await p.context.newCDPSession(p.page);
  await slow.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const value = await p.page.evaluate(() => new Promise((done) => {
    let n = 0;
    const from = performance.now();
    const step = (now) => { n += 1; if (now - from > 2000) done((n * 1000) / (now - from)); else requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }));
  await slow.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log('  ', label, `CPU 降速 4 倍时 rAF ${value.toFixed(0)} 次/秒（桌面浏览器，不代表真机）`);
}

const NEXT = [0, 1172];
const main = await open({ w: 390, h: 844 });
await checkZones(main, 'feed', '390x844');
await checkZones(main, 'detail', '390x844');
await feedRun(main, '390x844');
// 滑动、长按不能触发业务动作
await main.page.waitForTimeout(1500);
const cdp = await main.context.newCDPSession(main.page);
const feedState = () => main.page.evaluate(() => { const d = PLAY.feedDay(); return JSON.stringify([d.prog, d.stock, d.tray, d.income]); });
const before = await feedState();
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 190, y: 560 }] });
for (let i = 1; i < 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 190, y: 560 - i * 20 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 190, y: 560 }] });
await main.page.waitForTimeout(800);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
check('Feed 滑动和长按不触发玩法', before === await feedState());
await main.tap('feed', 0, 884 + 118 + 54);
await main.page.waitForFunction(() => PLAY.day());
await main.page.waitForTimeout(450);
await main.shot('d1-opening');
check('Feed 赚的钱带进详情当本金', await main.page.evaluate(() => PLAY.session.save.coins === PLAY.feedDay().income));
await main.page.waitForTimeout(300);
await main.page.evaluate(() => HOST.hide());
const paused = await main.page.evaluate(() => PLAY.day().t);
await main.page.waitForTimeout(1200);
const still = await main.page.evaluate(() => PLAY.day().t);
await main.page.evaluate(() => HOST.show());
await main.page.waitForTimeout(500);
const resumed = await main.page.evaluate(() => PLAY.day().t);
check('切后台暂停、回来接着走', still === paused && resumed > still && resumed < still + 1);
await fps(main, '详情');
const first = await dayRun(main, 'd1', 70);
await main.page.evaluate(() => { HOST.hide(); HOST.show(); });
await main.tap('detail', ...NEXT);
await main.page.waitForTimeout(400);
await main.shot('d1-shop');
const coins = await main.page.evaluate(() => PLAY.session.save.coins);
const card = await main.page.evaluate(() => PLAY.cards()[0]);
await main.tap('detail', card.x + card.w / 2, card.y + card.h / 2);
await main.page.waitForTimeout(150);
const bought = await main.page.evaluate(() => [PLAY.session.save.up.brewer, PLAY.session.save.coins]);
check('收摊能买设备并扣钱', first.stars > 0 && bought[0] === 1 && bought[1] < coins, `${coins} → ${bought[1]}`);
await main.tap('detail', ...NEXT);
await main.page.waitForTimeout(400);
const second = await main.page.evaluate(() => [PLAY.day().n, PLAY.day().stats.taps.coffee, PLAY.day().over]);
check('开第二天，设备已生效', second[0] === 2 && second[1] === 8 && !second[2], JSON.stringify(second));
await main.page.waitForTimeout(3600);
const archive = JSON.parse(await main.page.evaluate(() => HOST.store));
check('进度写进云档', archive.v === 2 && archive.day === 2 && archive.up.brewer === 1, JSON.stringify(archive));
await main.page.evaluate(() => HOST.go('feed'));
await main.page.waitForTimeout(300);
await main.page.evaluate(() => HOST.go('detail'));
await main.page.waitForTimeout(300);
check('切回详情还是同一天', await main.page.evaluate(() => PLAY.day().n === 2 && PLAY.day().t > 1));
const played = await main.page.evaluate(() => HOST.played);
const silent = ['bgm', 'rush', 'coffee', 'milk', 'unit', 'pour', 'serve', 'coin', 'yay', 'ring', 'fever', 'star', 'buy', 'done'].filter((n) => !played[`${n}.mp3`]);
check('关键操作都有声音真的播出来', silent.length === 0, silent.join(' '));
check('全程无报错、无外链请求', main.errors.length + main.outside.length === 0, [...main.errors, ...main.outside].slice(0, 3).join(' | '));
await main.context.close();

// 读一份第 6 天的云档：全菜单、加冰、烤箱、乌鸦都在场
const late = await open({ w: 390, h: 844, start: 'detail', store: JSON.stringify({ v: 2, day: 6, coins: 900, up: { brewer: 1, frother: 1, tray: 1, shade: 1, beans: 1 }, stars: [3, 2, 2, 1, 2] }) });
await late.page.waitForFunction(() => PLAY.day() && PLAY.day().n === 6);
await dayRun(late, 'd6', 90);
await late.tap('detail', ...NEXT);
await late.page.waitForTimeout(400);
await late.shot('d6-shop');
check('第 6 天无报错', late.errors.length === 0, late.errors[0] || '');
await late.context.close();

for (const size of [{ w: 360, h: 640, dpr: 3 }, { w: 430, h: 932, dpr: 3 }, { w: 393, h: 786, noArea: true }]) {
  const label = `${size.w}x${size.h}${size.noArea ? '-无快照' : ''}`;
  const p = await open(size);
  await checkZones(p, 'feed', label);
  await checkZones(p, 'detail', label);
  await p.shot(`${label}-feed-0`);
  await p.context.close();
  const d = await open({ ...size, start: 'detail' });
  await d.page.waitForFunction(() => PLAY.day() && PLAY.day().t > 2.2);
  await d.shot(`${label}-detail-cold`);
  check(`${label} 详情冷启动`, d.errors.length === 0, d.errors[0] || '');
  await d.context.close();
}

const sim = await open({ w: 390, h: 761, official: true });
await checkZones(sim, 'feed', '官方模拟器 390x761');
await sim.page.setViewportSize({ width: 390, height: 844 });
await checkZones(sim, 'detail', '官方模拟器 390x844');
await sim.context.close();

// 首屏出来后断网：详情和声音都在包里，不能白屏
const off = await open({ w: 390, h: 844 });
await off.page.waitForTimeout(1200);
await off.context.setOffline(true);
await off.tap('feed', 0, 884 + 118 + 54);
await off.page.waitForFunction(() => PLAY.day() && PLAY.day().t > 1, null, { timeout: 5000 });
check('断网进详情照常', off.errors.length === 0, off.errors[0] || '');
await browser.close();
server.close();
console.log(failed ? `\n${failed} 项没过` : '\n全部通过', '截图在', OUT);
process.exit(failed ? 1 : 0);
