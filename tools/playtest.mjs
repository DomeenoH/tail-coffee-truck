// 模拟抖音宿主，用真实触摸把 Feed 一单和详情一整局打完，截图留证。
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.json': 'application/json' };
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

function host({ areas: zones, start, noArea }) {
  const on = {};
  const events = {};
  let scene = start;
  window.HOST = {
    calls: [],
    played: {},
    store: null,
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

async function open({ w, h, dpr = 2, start = 'feed', noArea = false, official = false }) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  const outside = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(URL_BASE)) outside.push(r.url()); });
  await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
  await page.addInitScript(host, { areas: areas(w, h, official), start, noArea });
  await page.goto(URL_BASE);
  await page.waitForFunction(() => window.HOST.readyAt > 0);
  await page.evaluate(async () => {
    const [stage, bench, rules, shared, shop] = await Promise.all(['stage', 'bench', 'rules', 'session', 'shop'].map((n) => import(`/src/${n}.js`)));
    window.PLAY = {
      day: () => shared.session.detailDay,
      feedDay: () => shared.session.feedDay,
      best: () => shared.session.best,
      next: (order) => rules.nextAct(order),
      layout: (scene) => stage.makeLayout(innerWidth, innerHeight, 1, window.HOST.zones && window.HOST.zones[scene], scene),
      crowAt: shop.crowAt,
      rects: (g) => bench.buttonRects(g),
    };
  });
  // 设计坐标 → 屏幕触摸
  const tap = async (scene, x, y) => {
    const g = await page.evaluate((s) => { const { k, ox, oy } = PLAY.layout(s); return { k, ox, oy }; }, scene);
    await page.touchscreen.tap(g.ox + x * g.k, g.oy + y * g.k);
  };
  const shot = (name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
  return { page, context, errors, outside, tap, shot };
}

// 所有可点控件换算到屏幕上，逐个核对有没有压到避让区、够不够大。
async function checkZones(p, scene, label) {
  const bad = await p.page.evaluate((s) => {
    const g = PLAY.layout(s);
    const list = s === 'feed'
      ? [{ act: '操作', x: -g.w / 2, y: g.counter, w: g.w, h: g.buttons + 108 - g.counter }, { act: '入口', x: -150, y: g.buttons + 116, w: 300, h: 112 }]
      : PLAY.rects(g);
    list.push({ act: '顾客区', x: -g.w / 2, y: g.bubble, w: g.w, h: g.counter - g.bubble });
    const out = [];
    for (const r of list) {
      const b = { l: g.ox + r.x * g.k, t: g.oy + r.y * g.k, r: g.ox + (r.x + r.w) * g.k, b: g.oy + (r.y + r.h) * g.k };
      if (Math.min(b.r - b.l, b.b - b.t) < 44) out.push(`${r.act} 太小 ${Math.round(Math.min(b.r - b.l, b.b - b.t))}`);
      if (s === 'detail' && b.r > innerWidth - 44) out.push(`${r.act} 进了右侧 44`);
      const z = window.HOST.zones && window.HOST.zones[s];
      if (!z) continue;
      if (b.l < z.safeArea.left || b.r > z.safeArea.right || b.t < z.safeArea.top || b.b > z.safeArea.bottom) out.push(`${r.act} 出安全区`);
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
  let steps = 0;
  while (await p.page.evaluate(() => PLAY.feedDay().cups) === 0 && Date.now() - began < 30000) {
    const go = await p.page.evaluate(() => { const c = PLAY.feedDay().current(); return Boolean(c && !c.order.busy && PLAY.next(c.order)); });
    if (go) { await p.page.waitForTimeout(700); await p.tap('feed', 0, 900); steps += 1; await p.page.waitForTimeout(330); if (steps === 3) await p.shot(`${label}-feed-pour`); }
    await p.page.waitForTimeout(40);
  }
  const sec = (Date.now() - began) / 1000;
  await p.page.waitForTimeout(350);
  await p.shot(`${label}-feed-served`);
  const income = await p.page.evaluate(() => PLAY.feedDay().income);
  check(`${label} Feed 单击做完一单收到金币`, steps === 6 && income >= 20 && sec < 16, `${steps} 次点按 ${sec.toFixed(1)} 秒 收入 ${income}`);
}

async function detailRun(p, label, { fast = false, shots = true } = {}) {
  const state = () => p.page.evaluate(() => {
    const d = PLAY.day();
    const c = d.current();
    const g = PLAY.layout('detail');
    const waiting = d.waiting();
    const other = waiting.find((w) => w.id !== d.selected);
    return {
      t: d.t, over: d.over, n: d.customers.length, busy: c ? Boolean(c.order.busy) : true, next: c ? PLAY.next(c.order) : null,
      sel: d.selected, other: other ? { id: other.id, x: g.slotX(other.slot), y: g.bubble + 50 } : null,
      crowAt: d.crow ? PLAY.crowAt(g, d.crow.t / d.crow.dur + 0.02) : null,
      crow: d.crow && !d.crow.hit ? d.crow.t / d.crow.dur : null, bones: d.bones, income: d.income, cups: d.cups, lost: d.lost, best: d.bestCombo, rain: d.rain, rects: PLAY.rects(g),
    };
  });
  const seen = { max: 0, switched: false, shooed: false };
  const began = Date.now();
  let s = await state();
  const done = new Set();
  const once = async (key, when) => { if (shots && when && !done.has(key)) { done.add(key); await p.shot(`${label}-detail-${key}`); } };
  while (!s.over && Date.now() - began < 130000) {
    seen.max = Math.max(seen.max, s.n);
    await once('open', s.t > 0.5);
    await once('mid', s.n === 3 && s.t > 25);
    await once('rain', s.rain > 0 && s.rain < 8);
    await once('dusk', s.t > 88);
    if (s.crow > 0.25) await once('crow', true);
    if (s.crow && !seen.shooed) {
      await p.tap('detail', s.crowAt.x, s.crowAt.y);
      seen.shooed = await p.page.evaluate(() => PLAY.day().shooed > 0);
      if (seen.shooed) await p.shot(`${label}-detail-shoo`);
    }
    if (!seen.switched && s.other) {
      await p.tap('detail', s.other.x, s.other.y);
      seen.switched = (await state()).sel === s.other.id;
      s = await state();
    }
    const r = s.rects.find((b) => b.act === s.next);
    if (r && !s.busy) { if (!fast) await p.page.waitForTimeout(620); await p.tap('detail', r.x + r.w / 2, r.y + r.h / 2); }
    await p.page.waitForTimeout(50);
    s = await state();
  }
  const sec = (Date.now() - began) / 1000;
  await p.page.waitForTimeout(2600);
  await p.shot(`${label}-detail-result`);
  check(`${label} 详情一整天到结算`, s.over && sec < 112, `${sec.toFixed(1)} 秒 收入 ${s.income} 出杯 ${s.cups} 走人 ${s.lost} 最高连击 ${s.best} 骨头 ${s.bones}`);
  check(`${label} 同屏不超过 3 位、点客人能切换、点乌鸦能赶走`, seen.max <= 3 && seen.switched && seen.shooed, `最多 ${seen.max} 位`);
  await p.page.evaluate(() => { HOST.hide(); HOST.show(); });
  await p.page.waitForTimeout(400);
  check(`${label} 结算页切后台回来还在`, await p.page.evaluate(() => PLAY.day().over));
  await p.tap('detail', 0, 938);
  await p.page.waitForTimeout(500);
  const again = await state();
  check(`${label} 再来一天`, !again.over && again.t < 2 && again.income === 0, `t=${again.t.toFixed(2)}`);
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

const main = await open({ w: 390, h: 844 });
await checkZones(main, 'feed', '390x844');
await checkZones(main, 'detail', '390x844');
await feedRun(main, '390x844');
// 滑动、长按不能触发业务动作
await main.page.waitForTimeout(1500);
const cdp = await main.context.newCDPSession(main.page);
const before = await main.page.evaluate(() => JSON.stringify(PLAY.feedDay().waiting().map((c) => [c.id, c.order.i, Boolean(c.order.busy)])));
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 190, y: 560 }] });
for (let i = 1; i < 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 190, y: 560 - i * 20 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 190, y: 560 }] });
await main.page.waitForTimeout(800);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
const after = await main.page.evaluate(() => JSON.stringify(PLAY.feedDay().waiting().map((c) => [c.id, c.order.i, Boolean(c.order.busy)])));
check('Feed 滑动和长按不触发玩法', before === after);
await fps(main, 'Feed');
// 做到一半点入口进详情，接着做同一单
await main.tap('feed', 0, 900);
await main.page.waitForTimeout(1200);
const half = await main.page.evaluate(() => PLAY.feedDay().current().id);
await main.tap('feed', 0, 884 + 116 + 56);
await main.page.waitForFunction(() => PLAY.day());
await main.page.waitForTimeout(300);
const carried = await main.page.evaluate(() => { const c = PLAY.day().customers[0]; return { id: c.id, i: c.order.i }; });
check('入口进详情，半杯咖啡接着做', carried.id === half && carried.i === 1, JSON.stringify(carried));
// 点错：不推进、有提示
const wrong = await main.page.evaluate(() => { const d = PLAY.day(); const g = PLAY.layout('detail'); const n = PLAY.next(d.current().order); const r = PLAY.rects(g).find((b) => b.act !== n && b.act !== 'serve'); return { x: r.x + r.w / 2, y: r.y + r.h / 2, i: d.current().order.i }; });
await main.tap('detail', wrong.x, wrong.y);
await main.page.waitForTimeout(260);
await main.shot('390x844-detail-wrong');
check('点错不推进', (await main.page.evaluate(() => PLAY.day().current().order.i)) === wrong.i);
// 切后台：时间停住；回来继续
await main.page.evaluate(() => HOST.hide());
const paused = await main.page.evaluate(() => PLAY.day().t);
await main.page.waitForTimeout(1500);
const still = await main.page.evaluate(() => PLAY.day().t);
await main.page.evaluate(() => HOST.show());
await main.page.waitForTimeout(500);
const resumed = await main.page.evaluate(() => PLAY.day().t);
check('切后台暂停、回来接着走', still === paused && resumed > still && resumed < still + 1, `${paused.toFixed(2)} → ${resumed.toFixed(2)}`);
await fps(main, '详情');
await detailRun(main, '390x844');
await main.page.waitForTimeout(3500);
const archive = await main.page.evaluate(() => [HOST.store, PLAY.best()]);
check('最好成绩写进云档', JSON.parse(archive[0] || '{}').best === archive[1], archive[0]);
const played = await main.page.evaluate(() => HOST.played);
const need = ['bgm', 'brew', 'froth', 'pour', 'lid', 'paw', 'serve', 'coin', 'yay', 'wrong', 'ring', 'crow', 'poof', 'done'];
const silent = need.filter((n) => !played[`${n}.mp3`]);
check('每一步都有声音真的播出来', silent.length === 0, silent.join(' '));
// 详情 ↔ Feed 往返
await main.page.evaluate(() => HOST.go('feed'));
await main.page.waitForTimeout(300);
await main.shot('390x844-feed-back');
await main.page.evaluate(() => HOST.go('detail'));
await main.page.waitForTimeout(300);
check('切回详情还是同一天', await main.page.evaluate(() => !PLAY.day().over && PLAY.day().t > 1));
check('全程无报错、无外链请求', main.errors.length + main.outside.length === 0, [...main.errors, ...main.outside].slice(0, 3).join(' | '));
await main.context.close();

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
await off.tap('feed', 0, 884 + 116 + 56);
await off.page.waitForFunction(() => PLAY.day() && PLAY.day().t > 1, null, { timeout: 5000 });
check('断网进详情照常', off.errors.length === 0, off.errors[0] || '');
await browser.close();
server.close();
console.log(failed ? `\n${failed} 项没过` : '\n全部通过', '截图在', OUT);
process.exit(failed ? 1 : 0);
