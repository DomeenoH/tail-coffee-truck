// 模拟抖音宿主，用真实触摸把 Feed 一单和详情的几局打完，截图留证。
// 它不能代替官方 check / preview 和真机，只负责在没登录 CLI 时尽早发现问题。
// 用法：npm i --no-save playwright-core && node tools/playtest.mjs [截图目录] [--six]
// 浏览器默认 /usr/bin/chromium，可用环境变量 CHROMIUM 指定。
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '../project');
const args = process.argv.slice(2);
const OUT = path.resolve(args.find((arg) => arg !== '--six') || '/tmp/tail-shots');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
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

async function open({ w, h, dpr = 2, start = 'feed', noArea = false, official = false, store = null, block = null, slowCore = false }) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  const outside = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => { if (!block) console.log('   没加载到', r.url().replace(URL_BASE, ''), r.failure().errorText); });
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon') && !(block && m.text().includes('Failed to load resource'))) errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(URL_BASE)) outside.push(r.url()); });
  if (slowCore) await page.route('**/assets/art/calm.png', async (r) => {
    await new Promise((resolve) => setTimeout(resolve, 900));
    await r.continue();
  });
  if (block) await page.route(block, (r) => r.abort());
  await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
  await page.addInitScript(host, { areas: areas(w, h, official), start, noArea, store });
  await page.goto(URL_BASE, { waitUntil: slowCore ? 'domcontentloaded' : 'load' });
  await page.waitForFunction(() => window.HOST.readyAt > 0);
  await page.evaluate(async () => {
    const [stage, bench, shared, panels, menu] = await Promise.all(['stage', 'bench', 'session', 'panels', 'menu'].map((n) => import(`/src/${n}.js`)));
    const layout = (scene) => stage.makeLayout(innerWidth, innerHeight, 1, window.HOST.zones && window.HOST.zones[scene], scene);
    const all = (scene, day) => { const r = bench.benchRects(layout(scene), day); return [...r.tray, ...r.keys, ...r.machines]; };
    window.PLAY = {
      layout, all, session: shared.session, panels, menu, cards: panels.cardRects,
      day: () => shared.session.detailDay,
      feedDay: () => shared.session.feedDay,
      // 眼下该点的位置；没单可做就补料。
      target() {
        const day = shared.session.detailDay;
        const h = day.hint() || { act: 'pump', station: day.stock.coffee <= day.stock.milk ? 'coffee' : 'milk' };
        const r = all('detail', day).find((b) => b.act === h.act && (h.at === undefined || b.at === h.at)
          && (!h.station || b.station === h.station) && (!h.kind || b.kind === h.kind));
        return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : null;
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
    const day = { phase: 'serve', stats: { tray: 4 }, plan: { menu: ['americano', 'latte', 'cocoa', 'strong'] } };
    const list = s === 'feed'
      ? [{ act: '主按钮', x: -212, y: g.buttons, w: 424, h: 106 }, { act: '入口', x: -160, y: g.buttons + 118, w: 320, h: 108 }]
      : [...PLAY.all(s, day), ...PLAY.all(s, { ...day, phase: 'prep' }), ...Object.entries(PLAY.panels.endRects).map(([act, r]) => ({ ...r, act })), { ...PLAY.panels.rerollRect, act: '洗牌' }, { ...PLAY.panels.homeRect, act: '回菜单' },
        ...PLAY.menu.menuRects({ hard: 3, run: { on: false } }, true), ...PLAY.menu.upRects(), ...PLAY.menu.dexRects(), PLAY.menu.buyRect, PLAY.menu.backRect,
        ...PLAY.cards(['quick', 'keep', 'greed']).map((c) => ({ act: c.key, ...c })), { act: '顶栏', x: -g.w / 2, y: 0, w: g.w, h: 100 }];
    if (s === 'detail') {
      for (const tray of [5, 6]) list.push(...PLAY.all(s, { ...day, stats: { tray } }).filter((r) => r.act === 'serve'));
    }
    list.push({ act: '顾客区', x: -g.w / 2, y: g.bubble, w: g.w, h: g.counter - g.bubble });
    const out = [];
    for (const r of list) {
      const b = { l: g.ox + r.x * g.k, t: g.oy + r.y * g.k, r: g.ox + (r.x + r.w) * g.k, b: g.oy + (r.y + r.h) * g.k };
      if (Math.min(b.r - b.l, b.b - b.t) < 40) out.push(`${r.act} 太小 ${Math.round(Math.min(b.r - b.l, b.b - b.t))}`);
      if (s === 'detail' && b.r > innerWidth - 43.5) out.push(`${r.act} 进了右侧 44`);
      // 静音键：官方模拟器 390x844 里量到的位置，快照的避让区没有报它。
      if (s === 'detail' && window.HOST.zones) {
        const { bottom } = window.HOST.zones.detail.safeArea;
        const m = { l: innerWidth - 46, t: bottom - 46, r: innerWidth - 10, b: bottom - 10 };
        if (b.r > m.l && b.l < m.r && b.b > m.t && b.t < m.b) out.push(`${r.act} 压到静音键`);
      }
      const z = window.HOST.zones && window.HOST.zones[s];
      if (!z) continue;
      if (b.l < z.safeArea.left - 0.5 || b.r > z.safeArea.right + 0.5 || b.t < z.safeArea.top - 0.5 || b.b > z.safeArea.bottom + 0.5) out.push(`${r.act} 出安全区`);
      for (const a of z.avoidAreas) if (b.r > a.left && b.l < a.right && b.b > a.top && b.t < a.bottom) out.push(`${r.act} 压到原生控件`);
    }
    return out;
  }, scene);
  check(`${label} ${scene} 控件避让与大小`, bad.length === 0, bad.join('；'));
}

// 固定时钟，在独立画布用真实贴图和缺图降级各画一次。与空托盘比较能抓到回弹越界。
async function checkPour(p, label, withArt) {
  const issue = await p.page.evaluate(async (expectArt) => {
    const { hasArt } = await import('/src/art.js');
    if (hasArt('drinks') !== expectArt) return '饮品贴图状态不符';
    const { drawBench, benchRects } = await import('/src/bench.js');
    const { createDay } = await import('/src/day.js');
    for (const scene of ['feed', 'detail']) {
      const g = PLAY.layout(scene);
      const day = createDay({ n: 4, rand: () => 0.5, ...(scene === 'detail' ? { cards: ['tray'], up: { tray: 1 } } : {}) });
      day.phase = 'serve';
      const { tray } = benchRects(g, day);
      const canvas = document.createElement('canvas');
      const w = canvas.width = Math.ceil(g.trayMaxW) + 20;
      const h = canvas.height = g.trayH + 20;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.translate(w / 2, 10 - g.trayY);
      const render = (left) => {
        ctx.clearRect(-w / 2, g.trayY - 10, w, h);
        drawBench(ctx, g, day, 0, { press: {}, shake: {}, pour: tray.map(() => left) });
        return new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer);
      };
      const blank = render(0);
      day.tray = tray.map((r) => ({ kind: day.plan.menu[r.at % 4] }));
      for (const left of [1, 0.75, 0.4, 0.23, 0.15, 0.1, 0]) {
        const pixels = render(left);
        const seen = new Set();
        for (let i = 0; i < pixels.length; i++) {
          if (pixels[i] === blank[i]) continue;
          const x = i % w;
          const y = Math.floor(i / w);
          const slot = tray.find((r) => x >= Math.floor(w / 2 + r.x) && x < Math.ceil(w / 2 + r.x + r.w));
          if (!slot || y < 10 || y >= h - 10) return `${scene} 剩余 ${left} 时越界 (${x}, ${y})`;
          seen.add(slot.at);
        }
        if (seen.size !== tray.length) return `${scene} 剩余 ${left} 时有空格`;
      }
      day.tray.fill(null);
      if (render(0.4).some((pixel, i) => pixel !== blank[i])) return `${scene} 有残影`;
    }
    return '';
  }, withArt);
  check(`${label} 四种饮品注液、收尾、回弹均在格内，移走后清空`, !issue, issue);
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
  check(`${label} Feed 单击做完一单收到金币`, taps === 7 && income >= 20 && sec < 16, `${taps} 次点按 ${sec.toFixed(1)} 秒 收入 ${income}`);
}

const state = (p) => p.page.evaluate(() => {
  const d = PLAY.day();
  return { n: d.n, phase: d.phase, left: d.left, t: d.t, over: d.over, passed: d.passed(), fever: d.fever, seats: d.waiting().length, boss: d.customers.some((c) => c.boss && c.state === 'wait'), late: d.waiting().some((c) => c.patience / c.max < 0.28), income: d.income, served: d.served, lost: d.lost, taps: d.taps, combo: d.bestCombo, stock: { ...d.stock } };
});

// 用真实触摸打一局：先狂搓，开门后按提示出餐。pause 是两次点按之间的间隔。
async function roundRun(p, label, pause) {
  const done = new Set();
  const once = async (key, when) => { if (when && !done.has(key)) { done.add(key); await p.shot(`${label}-${key}`); } };
  await p.page.waitForTimeout(500);
  await p.shot(`${label}-opening`);
  await p.page.waitForTimeout(1500);
  await p.shot(`${label}-forecast`);
  const began = Date.now();
  let s = await state(p);
  let ready = null;
  while (!s.over && Date.now() - began < 130000) {
    if (s.phase === 'serve' && !ready) ready = s.stock;
    await once('prep', s.phase === 'prep' && s.left < 7);
    await once('fever-cut', s.fever > 3.3);
    await once('fever', s.fever > 0 && s.fever < 2.6);
    await once('busy', s.phase === 'serve' && s.seats === 3);
    await once('late', s.late && !s.fever);
    await once('boss', s.boss);
    const at = await p.page.evaluate(() => PLAY.target());
    if (at) await p.tap('detail', at.x, at.y);
    await p.page.waitForTimeout(pause);
    s = await state(p);
  }
  const sec = (Date.now() - began) / 1000;
  check(`${label} 第 ${s.n} 局打完`, s.over && sec < 75, `${sec.toFixed(1)} 秒 ${s.passed ? '过关' : '没过'} 备料 ${JSON.stringify(ready)} 送走 ${s.served} 气跑 ${s.lost} 收入 ${s.income} 搓 ${s.taps} 连击 ${s.combo}`);
  await p.page.waitForTimeout(1500);
  await p.shot(`${label}-result`);
  return s;
}

async function pick(p, i) {
  const r = await p.page.evaluate((k) => PLAY.cards(PLAY.session.save.run.offer)[k], i);
  await p.tap('detail', r.x + r.w / 2, r.y + r.h / 2);
  await p.page.waitForTimeout(600);
  return r.key;
}

async function fps(p, label, minimum, phase, event) {
  const slow = await p.context.newCDPSession(p.page);
  try {
    await slow.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    // 首帧只用来定起点。浏览器仍在回调时，游戏主循环也必须在目标场景继续推进。
    const { value, active } = await p.page.evaluate(([phase, event]) => new Promise((done) => {
      const day = PLAY.day();
      const start = day.t;
      const here = () => day === PLAY.day() && day.phase === phase && day.event === event && !day.over;
      const ready = here();
      let n = 0;
      requestAnimationFrame((from) => {
        function step(now) {
          n += 1;
          if (now - from < 2000) return requestAnimationFrame(step);
          done({ value: n * 1000 / (now - from), active: ready && here() && day.t > start });
        }
        requestAnimationFrame(step);
      });
    }), [phase, event]);
    check(`${label} CPU 降速 4 倍时 rAF 至少 ${minimum} 次/秒`, active && value >= minimum,
      `${value.toFixed(1)} 次/秒${active ? '' : '，目标场景未运行'}（桌面浏览器，不代表真机）`);
  } finally {
    await slow.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await slow.detach();
  }
}

const NEXT = [-100, 1144];
// 从主菜单点「开张」或「继续」，等这一局摆好。
async function start(p) {
  await p.page.waitForFunction(() => PLAY.session.shop && !PLAY.day());
  await p.page.waitForTimeout(1000);
  await p.tap('detail', 0, 826);
  await p.page.waitForFunction(() => PLAY.day());
}

async function finish() {
  await browser.close();
  server.close();
  console.log(failed ? `\n${failed} 项没过` : '\n全部通过', '截图在', OUT);
  process.exit(failed ? 1 : 0);
}

// 单独跑一整轮。只读提示、点屏幕，不指定订单、强化、天气或初始存档。
if (args.includes('--six')) {
  const size = { w: 390, h: 844, start: 'detail' };
  const p = await open(size);
  await start(p);
  const cards = [];
  let income = 0;
  for (let n = 1; n <= 6; n++) {
    const s = await roundRun(p, `six-${n}`, 28);
    const passed = s.n === n && s.over && s.passed && s.income > 0;
    check(`连续开店过关 ${n}`, passed);
    if (!passed) await finish();
    income += s.income;
    if (n === 6) break;
    const offer = await p.page.evaluate(() => PLAY.session.save.run.offer);
    const prefer = ['keep', 'quick', 'overheat', 'third', 'bulk', 'fresh', 'overtime', 'blaze', 'calm', 'sweet'];
    const want = prefer.find((key) => offer.includes(key));
    cards.push(await pick(p, Math.max(0, offer.indexOf(want))));
    await p.page.waitForFunction((next) => PLAY.day().n === next, n + 1, { timeout: 3000 });
    check(`第 ${n} 次选卡带到下一局`, offer.length === 3 && await p.page.evaluate(
      (keys) => PLAY.day().cards.join() === keys.join(), cards), cards.join());
  }
  // 结算写档有节流，等到云端收到通关结果再读取。
  await p.page.waitForFunction(() => HOST.store && JSON.parse(HOST.store).best.wins === 1, null, { timeout: 6000 });
  const raw = await p.page.evaluate(() => HOST.store);
  const { best, hard, run, bones, seen } = JSON.parse(raw);
  check('六局结算写入成绩、骨头、难度和图鉴', best.round === 6 && best.score >= income && hard === 1
    && !run.on && run.round === 1 && !run.cards.length && bones > 0 && cards.every((key) => seen.includes(key))
    && !p.errors.length && !p.outside.length, JSON.stringify({ best, hard, bones, seen }));
  await p.context.close();

  const reopened = await open({ ...size, store: raw });
  await start(reopened);
  await reopened.page.waitForTimeout(1000);
  await reopened.shot('six-reopen');
  check('重开保留通关奖励和新难度，清空上一轮的卡', await reopened.page.evaluate((last) => {
    const { save } = PLAY.session;
    const d = PLAY.day();
    return d.n === 1 && !d.started && !d.cards.length && d.hard === 1 && save.best.wins === 1
      && save.best.score === last.best.score && save.bones === last.bones && save.seen.join() === last.seen.join();
  }, { best, bones, seen }) && !reopened.errors.length && !reopened.outside.length);
  await finish();
}

const main = await open({ w: 390, h: 844 });
await checkZones(main, 'feed', '390x844');
await checkZones(main, 'detail', '390x844');
await feedRun(main, '390x844');
await checkPour(main, '有图', true);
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
await main.page.waitForTimeout(1200);
await main.shot('menu');
// 点没有功能的地方也有回应，但不会开局
for (const [x, y] of [[-120, 330], [0, 60], [278, 340], [0, 640], [-240, 1150]]) { await main.tap('detail', x, y); await main.page.waitForTimeout(120); }
await main.shot('menu-poke');
check('主菜单：乱点有回应，不会误开局', await main.page.evaluate(() => PLAY.day() === null));
await start(main);
await main.page.waitForTimeout(450);
check('Feed 做过一单，第一局多两份料', await main.page.evaluate(() => PLAY.day().stock.coffee === 1 && PLAY.day().stock.milk === 1));
await main.page.waitForTimeout(300);
await main.page.evaluate(() => HOST.hide());
const paused = await main.page.evaluate(() => PLAY.day().t);
await main.page.waitForTimeout(1200);
const still = await main.page.evaluate(() => PLAY.day().t);
await main.page.evaluate(() => HOST.show());
await main.page.waitForTimeout(500);
const resumed = await main.page.evaluate(() => PLAY.day().t);
check('切后台暂停、回来接着走', still === paused && resumed > still && resumed < still + 1);
await fps(main, '详情备料', 43, 'prep', null);
// 按住机器来回搓，也能一直出料；备料时间从第一下开始算
const idle = await main.page.evaluate(() => PLAY.day().left === PLAY.day().stats.prep);
const box = await main.page.evaluate(() => { const g = PLAY.layout('detail'); const r = PLAY.all('detail', PLAY.day())[0]; return { x: g.ox + (r.x + r.w / 2) * g.k, y: g.oy + (r.y + r.h / 2) * g.k, d: r.w * 0.3 * g.k }; });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y }] });
for (let i = 0; i < 24; i++) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + (i % 2 ? box.d : -box.d), y: box.y }] });
  await main.page.waitForTimeout(40);
}
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
const rubbed = await main.page.evaluate(() => PLAY.day().taps);
check('按住来回搓有效，且没动手不计时', idle && rubbed >= 5 && rubbed <= 14, `约 1 秒 ${rubbed} 下`);
const first = await roundRun(main, 'r1', 60);
check('第 1 局能过关并出三张卡', first.passed && await main.page.evaluate(() => PLAY.session.save.run.offer.length === 3));
await main.page.evaluate(() => HOST.go('feed'));
await main.page.waitForTimeout(300);
await main.page.evaluate(() => HOST.go('detail'));
await main.page.waitForTimeout(1400);
const picking = pick(main, 0);
await main.page.waitForTimeout(330);
await main.shot('drive-close');
await main.page.waitForTimeout(230);
await main.shot('drive-van');
const key = await picking;
const next = await main.page.evaluate(() => [PLAY.day().n, PLAY.day().cards, PLAY.day().over]);
check('点卡直接开第 2 局，强化生效', next[0] === 2 && next[1][0] === key && !next[2], JSON.stringify(next));
await main.page.waitForTimeout(3600);
const archive = JSON.parse(await main.page.evaluate(() => HOST.store));
check('进度写进云档', archive.v === 3 && archive.run.round === 2 && archive.run.cards[0] === key, JSON.stringify(archive));
const played = await main.page.evaluate(() => HOST.played);
const silent = ['bgm', 'rush', 'coffee', 'milk', 'unit', 'pour', 'serve', 'coin', 'ring', 'fever', 'buy', 'done', 'engine', 'combo1', 'combo2'].filter((n) => !played[`${n}.mp3`]);
check('关键操作都有声音真的播出来', silent.length === 0, silent.join(' '));
check('全程无报错、无外链请求', main.errors.length + main.outside.length === 0, [...main.errors, ...main.outside].slice(0, 3).join(' | '));
await main.context.close();

// 读一份打到第 6 局的云档：四种饮品，压轴大胃王
const saved = (round, cards) => JSON.stringify({ v: 3, run: { round, cards, stock: { coffee: 0, milk: 0 }, score: 1500, offer: null }, best: { round: round - 1, score: 1500, wins: 0 } });
const late = await open({ w: 390, h: 844, start: 'detail', store: saved(6, ['third', 'calm', 'extra', 'quick', 'fresh']) });
await start(late);
await late.page.waitForFunction(() => PLAY.day().n === 6);
const last = await roundRun(late, 'r6', 60);
const end = await late.page.evaluate(() => [PLAY.session.save.run.round, PLAY.session.save.best.wins]);
check('第 6 局结束后回到第 1 局', end[0] === 1 && end[1] === (last.passed ? 1 : 0), JSON.stringify(end));
await late.tap('detail', ...NEXT);
await late.page.waitForTimeout(500);
check('再来一轮', await late.page.evaluate(() => PLAY.day().n === 1 && !PLAY.day().over) && late.errors.length === 0, late.errors[0] || '');
await late.context.close();

// 手慢的人：看忙起来和催单的画面
const slow = await open({ w: 390, h: 844, start: 'detail', store: saved(4, ['quick', 'third', 'sweet']) });
await start(slow);
await slow.page.waitForFunction(() => PLAY.day().n === 4);
await roundRun(slow, 'r4', 330);
await slow.context.close();

// 故意不出餐：气跑超了就打烊
const lazy = await open({ w: 390, h: 844, start: 'detail', store: saved(3, ['quick', 'keep']) });
await start(lazy);
await lazy.page.waitForFunction(() => PLAY.day().n === 3);
await lazy.page.waitForTimeout(300);
await lazy.tap('detail', -130, 1000);
await lazy.page.waitForFunction(() => PLAY.day().over, null, { timeout: 60000 });
await lazy.page.waitForTimeout(1500);
await lazy.shot('lose');
check('没过就打烊，从第 1 局重来', await lazy.page.evaluate(() => PLAY.session.save.run.round === 1 && PLAY.session.save.run.cards.length === 0) && lazy.errors.length === 0);
await lazy.tap('detail', 172, 1144);
await lazy.page.waitForTimeout(1300);
await lazy.shot('lose-upgrade');
// 读一次实际绘制的文字，检查跳转结果，随后恢复画布方法。
const pageText = async (p) => p.page.evaluate(async () => {
  const ctx = document.querySelector('canvas').getContext('2d');
  const labels = [];
  const draw = ctx.fillText;
  ctx.fillText = function (str, ...args) { labels.push(str); draw.call(this, str, ...args); };
  try { await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); }
  finally { delete ctx.fillText; }
  return labels;
});
check('打烊点升级直达磨豆机', (await pageText(lazy)).includes('磨豆机'));
await lazy.tap('detail', -218, 62);
await lazy.page.waitForTimeout(600);
check('从升级页返回主菜单', (await pageText(lazy)).includes('开张'));
await lazy.context.close();

// 局外成长：买升级、看图鉴、调难度、五种天气、洗牌、凑组合、回主菜单
const grown = { bones: 168, up: { stool: 3, tray: 1, shuffle: 1 }, hard: 2, seen: ['quick', 'fresh', 'blaze', 'overheat'] };
const rich = await open({ w: 390, h: 844, start: 'detail', store: JSON.stringify({ ...JSON.parse(saved(1, [])), ...grown }) });
await rich.page.waitForTimeout(1500);
await rich.tap('detail', -100, 990);
await rich.page.waitForTimeout(700);
await rich.shot('upgrades');
await rich.tap('detail', 0, 1016);
await rich.page.waitForTimeout(400);
await rich.shot('upgrades-bought');
const bought = await rich.page.evaluate(() => [PLAY.session.save.bones, PLAY.session.save.up.grinder]);
check('买永久升级：扣骨头、升一级', bought[0] === 138 && bought[1] === 1, JSON.stringify(bought));
await rich.tap('detail', -212, 66);
await rich.page.waitForTimeout(300);
await rich.tap('detail', 100, 990);
await rich.page.waitForTimeout(700);
await rich.shot('dex');
await rich.tap('detail', -212, 66);
await rich.page.waitForTimeout(300);
await rich.tap('detail', -154, 1130);
await start(rich);
await rich.page.waitForTimeout(500);
const began = await rich.page.evaluate(() => { const d = PLAY.day(); return [d.hard, d.stats.taps.coffee, d.stats.tray, PLAY.session.save.run.rolls]; });
check('难度、升级带进这一轮', JSON.stringify(began) === '[1,7,5,1]', JSON.stringify(began));
await rich.tap('detail', -220, 26);
await rich.page.waitForTimeout(1200);
check('没动手时能回主菜单，这一轮留着', await rich.page.evaluate(() => PLAY.day() === null && PLAY.session.save.run.on));
await rich.page.waitForTimeout(3300);
check('局外进度写进云档', await rich.page.evaluate(() => { const s = JSON.parse(HOST.store); return s.up.grinder === 1 && s.bones === 138 && s.run.on; }));
await rich.context.close();

for (const event of ['rain', 'snow', 'bloom', 'night', 'feast']) {
  const store = JSON.parse(saved(4, ['quick', 'blaze', 'auto']));
  Object.assign(store.run, { event, rolls: 1, on: true });
  const w = await open({ w: 390, h: 844, start: 'detail', store: JSON.stringify(store) });
  await start(w);
  await w.page.waitForTimeout(1500);
  await w.shot(`sky-${event}-open`);
  await w.page.evaluate(() => { const d = PLAY.day(); d.started = true; d.left = 0.01; d.stock = { coffee: 12, milk: 12 }; });
  await w.page.waitForTimeout(3800);
  await w.shot(`sky-${event}`);
  if (event === 'night') {
    await fps(w, '夜市出餐', 35, 'serve', 'night');
    await w.page.evaluate(() => { const d = PLAY.day(); d.served = d.orders.length; d.results = d.orders.map(() => true); });
    await w.page.waitForFunction(() => PLAY.session.save.run.offer);
    await w.page.waitForTimeout(1500);
    const old = await w.page.evaluate(() => PLAY.session.save.run.offer.join());
    await w.tap('detail', 212, 394);
    await w.page.waitForTimeout(100);
    const now = await w.page.evaluate(() => [PLAY.session.save.run.offer.join(), PLAY.session.save.run.rolls]);
    check('洗牌换掉三张，次数用掉', now[0] !== old && now[1] === 0, JSON.stringify([old, now]));
    await w.page.evaluate(() => { PLAY.session.save.run.offer = ['overheat', 'keep', 'greed']; });
    await w.page.waitForTimeout(1500);
    await w.shot('pick-combo');
    await w.tap('detail', 0, 574);
    await w.page.waitForTimeout(2200);
    await w.shot('combo-open');
    check('凑齐组合，下一局生效', await w.page.evaluate(() => PLAY.day().stats.combos.includes('nova') && PLAY.day().stats.burst === 3));
  }
  check(`天气 ${event} 正常`, w.errors.length === 0 && await w.page.evaluate((e) => PLAY.day().event === e || PLAY.day().n === 5, event), w.errors[0] || '');
  await w.context.close();
}

// 新手路径，零存档。固定第一单，以便复现缺奶和全盘美式。
{
  const p = await open({ w: 360, h: 640, start: 'detail' });
  await p.page.evaluate(() => { window.origRandom = Math.random; Math.random = () => 0.9; });
  await start(p);
  await p.page.evaluate(() => { Math.random = window.origRandom; });
  await p.page.waitForTimeout(1600);
  const note = () => p.page.evaluate(() => PLAY.session.shop.guidance);
  const pump = async (x) => { for (let i = 0; i < 8; i++) await p.tap('detail', x, 1010); };
  const coffee = (await note()).target.station;
  await p.shot('teach-coffee');
  await pump(-130);
  const milk = (await note()).target.station;
  await p.shot('teach-milk');
  await pump(130);
  const shortage = await note();
  check('各搓一份收手指，保留精确缺口', coffee === 'coffee' && milk === 'milk' && !shortage?.target && shortage?.str === '咖啡还差5份');
  await p.shot('teach-shortage');
  await p.page.evaluate(() => {
    const d = PLAY.day();
    d.orders[0].items = [{ kind: 'latte', done: false }];
    d.left = 0.01;
    d.stock = { coffee: 9, milk: 0 };
  });
  await p.page.waitForFunction(() => PLAY.day().customers[0]?.state === 'wait');
  await p.tap('detail', 135, 900);
  check('缺奶泡时指向奶缸', (await note()).target.station === 'milk');
  await p.shot('teach-lack');
  await p.page.evaluate(() => { PLAY.day().stock.milk = 1; });
  for (let i = 0; i < 4; i++) await p.tap('detail', -135, 900);
  await p.tap('detail', 135, 900);
  const full = await note();
  await p.shot('teach-full');
  await p.tap('detail', -205, 790);
  const confirm = await note();
  await p.shot('teach-confirm');
  check('满盘先清格，首次点按不倒杯', full.target.clear && confirm.target.at === 0 && confirm.str.includes('倒掉') && await p.page.evaluate(() => PLAY.day().tray.every(Boolean)));
  await p.tap('detail', -205, 790);
  const make = await note();
  await p.shot('teach-make');
  await p.tap('detail', 135, 900);
  const serve = await note();
  await p.shot('teach-serve');
  await p.tap('detail', -205, 790);
  const paid = await note();
  await p.shot('teach-paid');
  await p.page.waitForTimeout(1600);
  check('倒杯后按单做拿铁、递杯、自动收钱，教学收起', make.target.kind === 'latte' && serve.target.at === 0 && paid.str.includes('自动收钱') && !(await note()) && p.errors.length === 0);
  await p.context.close();
}

// 横幅期间不该变的东西：时间、耐心、库存、进度、台面、爆单剩余。
const snapshot = () => { const d = PLAY.day(); return JSON.stringify([d.t, d.left, d.fever, d.heat, d.taps, d.stock, d.prog, d.tray, d.customers.map((c) => [c.st, c.patience])]); };

// 爆单横幅：备料和出餐都要冻住；点机器不会把它点没，点横幅才收起
for (const phase of ['prep', 'serve']) {
  const f = await open({ w: 390, h: 844, start: 'detail', store: saved(4, []) });
  await start(f);
  await f.page.waitForTimeout(700);
  await f.page.evaluate((to) => { const d = PLAY.day(); d.started = true; d.stock = { coffee: 9, milk: 9 }; if (to === 'serve') d.left = 0.01; }, phase);
  await f.page.waitForTimeout(phase === 'serve' ? 2600 : 300);
  await f.page.waitForFunction(() => !PLAY.session.shop.frozen);
  await f.page.evaluate(() => { const d = PLAY.day(); d.heat = 0.999; d.pump('coffee'); });
  const at = await f.page.evaluate(snapshot);
  await f.page.waitForTimeout(250);
  await f.shot(`freeze-fever-${phase}`);
  for (let i = 0; i < 4; i++) await f.tap('detail', -130, 1100);
  const held = await f.page.evaluate(snapshot) === at && await f.page.evaluate(() => PLAY.session.shop.frozen);
  if (phase === 'prep') await f.tap('detail', 0, 460); else await f.page.waitForTimeout(1300);
  const freed = await f.page.evaluate(() => !PLAY.session.shop.frozen);
  const taps = await f.page.evaluate(() => PLAY.day().taps);
  await f.tap('detail', -130, 1100);
  const back = await f.page.evaluate((n) => PLAY.day().taps > n && PLAY.day().fever > 2, taps);
  check(`爆单横幅 ${phase}：整局冻住，结束后接着搓`, held && freed && back && f.errors.length === 0, JSON.stringify([held, freed, back, f.errors[0]]));
  await f.context.close();
}

// 特殊客人：真的走一遍出场、不耐烦、暴怒、开心。固定抽取，单杯订单补一杯以便递出后继续观察表情。
async function meetNpc(id, label, { store, block = null, round = 4 } = {}) {
  const p = await open({ w: 390, h: 844, store: store || saved(round, []), block });
  await p.page.waitForTimeout(700);
  await p.page.evaluate(async (who) => {
    const { NPC, NPCS } = await import('/src/npcs.js');
    NPC.chance = 1;
    for (const [key, npc] of Object.entries(NPCS)) npc.weight = key === who ? 1 : 0;
  }, id);
  await p.page.evaluate(() => HOST.go('detail'));
  await start(p);
  await p.page.waitForTimeout(600);
  // 跳到特殊客人那一单，备好料
  const order = await p.page.evaluate(() => {
    const d = PLAY.day();
    const i = d.orders.findIndex((o) => o.npc);
    if (d.orders[i].items.length === 1) d.orders[i].items.push({ ...d.orders[i].items[0] });
    d.results = Array(i).fill(true);
    d.served = i;
    d.next = i;
    Object.assign(d, { started: true, phase: 'serve', stock: { coffee: 20, milk: 20 } });
    return { npc: d.orders[i].npc, items: d.orders[i].items.map((item) => item.kind) };
  });
  await p.page.waitForFunction(() => PLAY.day().customers[0]);
  const seen = await p.page.evaluate(() => {
    const [c] = PLAY.day().customers;
    // 单独检查这位客人的表情。恢复满耐心后，避免同品订单被另一位更急的客人接走。
    PLAY.day().spawnIn = 60;
    window.guest = c;
    return { kind: c.kind, name: c.npc && c.npc.name, tag: c.npc && c.npc.tag, shout: c.shout };
  });
  const seated = () => p.page.waitForFunction(() => window.guest.state === 'wait');
  if (block) { await seated(); return { ...p, order, seen }; }
  const showing = () => p.page.evaluate(() => Boolean(PLAY.session.shop.entrance));
  const show = { on: await showing() };
  const before = await p.page.evaluate(() => [PLAY.day().t, PLAY.day().taps]);
  await p.page.waitForTimeout(250);
  await p.shot(`${label}-boss`);
  await seated();
  await p.tap('detail', -130, 1100);
  const key = await p.page.evaluate(() => {
    const d = PLAY.day();
    PLAY.session.shop.rub({ x: 130, y: 1100 });
    const r = PLAY.all('detail', d).find((b) => b.kind === guest.items[0].kind);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  });
  await p.tap('detail', key.x, key.y);
  show.cooking = await p.page.evaluate(() => Boolean(PLAY.day().tray[0]) && guest.patience < guest.max);
  await p.tap('detail', -200, 790);
  show.live = await p.page.evaluate(([time, taps]) => {
    const d = PLAY.day();
    return !PLAY.session.shop.frozen && !!PLAY.session.shop.entrance && d.t > time
      && d.taps === taps + 2 && d.prog.milk > 0 && !d.tray[0] && guest.items[0].done;
  }, before);
  await p.page.waitForFunction(() => !PLAY.session.shop.entrance);
  show.ended = !(await showing());
  await p.shot(`${label}-calm`);
  for (const [mood, ratio] of [['tired', 0.45], ['angry', 0.2]]) {
    await p.page.evaluate((k) => { guest.patience = guest.max * k; }, ratio);
    await p.page.waitForTimeout(200);
    await p.shot(`${label}-${mood}`);
  }
  await p.page.evaluate(() => { guest.patience = guest.max; });
  while (await p.page.evaluate(() => guest.state === 'wait')) {
    const at = await p.page.evaluate(() => {
      const d = PLAY.day();
      const i = d.tray.findIndex((cup) => cup && d.wants(cup) === guest);
      const kind = guest.items.find((item) => !item.done).kind;
      const r = PLAY.all('detail', d).find((b) => (i >= 0 ? b.act === 'serve' && b.at === i : b.act === 'make' && b.kind === kind));
      return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    });
    await p.tap('detail', at.x, at.y);
    await p.page.waitForTimeout(90);
  }
  await p.page.waitForTimeout(160);
  await p.shot(`${label}-happy`);
  const end = await p.page.evaluate(() => ({ state: guest.state, word: guest.word }));
  await p.page.waitForTimeout(3300);
  return { ...p, order, seen, end, show, met: JSON.parse(await p.page.evaluate(() => HOST.store)).met };
}
for (const [id, name] of [['shixian', '时闲'], ['xingsui', '星遂'], ['xuebicheng', '雪碧澄'], ['ruilin', '瑞凛']]) {
  const r = await meetNpc(id, `npc-${id}`);
  check(`${name} 出场、送走、记下见面`, r.seen.kind === `npc-${id}` && r.seen.name === name && r.end.state === 'happy' && r.met[id] === 1 && r.errors.length === 0, JSON.stringify([r.seen, r.order.items, r.end, r.met]));
  check(`${name} 登场期间计时、点搓、做杯、递杯`, r.show.on && r.show.live && r.show.cooking && r.show.ended, JSON.stringify(r.show));
  if (id === 'shixian') check('时闲只点加浓和美式，至少两杯', r.order.items.length >= 2 && r.order.items.every((k) => k === 'strong' || k === 'americano'));
  if (id === 'ruilin') check('瑞凛第一次怕生', r.seen.tag === '有点怕生');
  await r.context.close();
}
const again = await meetNpc('ruilin', 'npc-ruilin-warm', { store: JSON.stringify({ ...JSON.parse(saved(4, [])), met: { ruilin: 2 } }) });
check('瑞凛第三次变熟客', again.seen.tag === '熟客' && again.met.ruilin === 3, JSON.stringify([again.seen, again.end, again.met]));
await again.context.close();
const gone = await meetNpc('ruilin', 'npc-missing', { block: '**/npc-*.png' });
check('特殊客人缺图，换成随机顾客', gone.seen.kind.startsWith('guest-') && !gone.seen.name && gone.errors.length === 0, gone.seen.kind);
await gone.context.close();

// 店长立绘故意延迟 900ms。首屏先能点，图片到达不能重置第一下。
{
  const p = await open({ w: 390, h: 844, slowCore: true });
  const ready = await p.page.evaluate(() => HOST.readyAt);
  await p.tap('feed', 0, 936);
  const early = await p.page.evaluate(async () => !(await import('/src/art.js')).hasArt('calm') && PLAY.feedDay().taps === 1);
  await p.page.waitForFunction(async () => (await import('/src/art.js')).hasArt('calm'));
  await p.shot('feed-late-art');
  check('慢图首屏 500ms 内就绪，第一下不丢', ready < 500 && early && !p.errors.length
    && await p.page.evaluate(() => PLAY.feedDay().taps === 1), `${Math.round(ready)}ms`);
  await p.context.close();
}

// 图片一张都加载不出来，也能照常做单
const bare = await open({ w: 390, h: 844, block: '**/assets/art/**' });
await feedRun(bare, '缺图');
await checkPour(bare, '缺图', false);
await bare.tap('feed', 0, 884 + 118 + 54);
await start(bare);
const plain = await roundRun(bare, '缺图', 60);
check('缺图也能打完第 1 局', plain.passed && bare.errors.length === 0, bare.errors[0] || '');
await bare.context.close();

for (const size of [{ w: 360, h: 640, dpr: 3 }, { w: 430, h: 932, dpr: 3 }, { w: 393, h: 786, noArea: true }]) {
  const label = `${size.w}x${size.h}${size.noArea ? '-无快照' : ''}`;
  const p = await open(size);
  await checkZones(p, 'feed', label);
  await checkZones(p, 'detail', label);
  await p.shot(`${label}-feed-0`);
  await p.context.close();
  const d = await open({ ...size, start: 'detail' });
  await d.page.waitForFunction(() => PLAY.session.shop);
  await start(d);
  await d.page.waitForTimeout(2600);
  await d.shot(`${label}-detail-cold`);
  check(`${label} 详情冷启动`, d.errors.length === 0, d.errors[0] || '');
  await d.context.close();
}

const sim = await open({ w: 390, h: 761, official: true });
await checkZones(sim, 'feed', '官方模拟器 390x761');
await sim.page.setViewportSize({ width: 390, height: 844 });
await checkZones(sim, 'detail', '官方模拟器 390x844');
await sim.context.close();

// 首屏出来后断网。这里连包内文件也一起断了，比真机更严：没到的图和声音可以缺，但要能接着玩
const off = await open({ w: 390, h: 844 });
await off.page.waitForTimeout(1200);
await off.context.setOffline(true);
await off.tap('feed', 0, 884 + 118 + 54);
await start(off);
await off.page.waitForTimeout(900);
await off.tap('detail', -130, 1000);
const broken = off.errors.filter((e) => !e.includes('Failed to load resource'));
check('断网进详情照常能搓', broken.length === 0 && await off.page.evaluate(() => PLAY.day().taps > 0), broken[0] || '');
await finish();
