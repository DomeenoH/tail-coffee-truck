// 店面：两个场景共用的画面、反馈和点按。规则在 day.js，这里把发生的事变成看得见听得见的东西。
import { paper, ribbon, title } from './skin.js';
import { createAmbient } from './ambient.js';
import { balloon, money } from './art.js';
import { benchRects, drawBench, drawPointer, itemIcon } from './bench.js';
import { INK, at, backOut, box, clamp, easeInOut, heart, lerp, line, shape, star, text, wave } from './draw.js';
import { ENTRANCE, drawEntrance } from './entrance.js';
import { guide, recovery } from './guide.js';
import { KINDS } from './day.js';
import { createFx } from './fx.js';
import { drawGuest, drawPlate } from './guests.js';
import { drawHeat, drawHud } from './hud.js';
import { drawForecast } from './panels.js';
import { buzz, play, tempo } from './sound.js';
import { alarm, counter, daylight, truckBack, truckFront } from './stage.js';
import { drawTail } from './tail.js';

const PRAISE = ['好喝！', '太快了！', '还要还要', '续命了', '明天还来', '神速！'];
const GRUMBLE = ['不等了！', '太慢了！', '差评！'];
const URGE = ['快点快点！', '我要迟到了！', '还没好吗！', '好了没！'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const CUT = 1.15;
const POUR = 0.42;
const mid = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

export function createShop(scene) {
  const feed = scene === 'feed';
  const fx = createFx();
  const air = createAmbient();
  // 主菜单上轮流来探头的顾客。
  const crowd = Array.from({ length: 3 }, (_, i) => ({ slot: i, id: i, kind: KINDS[i * 3], t: -0.4 * i, stay: 5 + i * 1.7, mood: 'calm' }));
  let hello = null;
  let helloIn = 1.6;
  let nextPal = 0;
  const anim = { press: {}, shake: {}, pour: {} };
  let g = null;
  let day = null;
  let t = 0;
  let quake = 0;
  let shown = 0;
  let bump = 0;
  let cheer = 0;
  let work = 0;
  let speech = null;
  let teaching = false;
  let cut = 0;
  let entrance = null;
  // 横幅自己的时钟：横幅出来时 t 停住，它照走。
  let clock = 0;
  let pokes = 0;
  let reveal = 1.1;

  // 只有爆单暂停模拟。登场和顾客走入同步，不改变输入路径。
  const frozen = () => cut > 0;
  const guidance = () => {
    if (feed || !day || day.over || day.ending) return null;
    return speech || (teaching ? guide(day) : null);
  };
  const rects = () => benchRects(g, day);
  const machine = (station) => mid(rects().machines.find((r) => r.station === station));
  const trayAt = (i) => mid(rects().tray[i]);
  const purse = () => (feed ? { x: g.w * 0.3, y: g.counter + 26 } : { x: g.w / 2 - 65, y: 26 });
  const press = (key) => { anim.press[key] = 1; };
  const refuse = (key) => { anim.shake[key] = 1; play('wrong'); buzz(); };
  const hurried = () => day.waiting().some((c) => c.patience / c.max < 0.3);

  const react = {
    arrive(c) {
      if (c.npc) { entrance = { npc: c.npc, age: 0 }; play('clash'); } else if (t > 0.5) play('ring');
      if (c.npc) { c.shout = pick(c.npc.hello); c.shoutAt = t + 0.3; c.nice = true; }
    },
    pump(station) {
      const m = machine(station);
      press(station);
      play(station);
      buzz();
      work = 0.35;
      quake = Math.max(quake, day.fever > 0 ? 5 : 2);
      fx.puff(m.x + (Math.random() - 0.5) * 90, m.y - 50, station === 'coffee' ? '#8a5430' : '#fffdf6', day.fever > 0 ? 3 : 2);
    },
    unit({ station, amount }) {
      speech = null;
      const m = machine(station);
      play('unit');
      fx.splash(`splash-${station}`, m.x, m.y + 24, 72);
      fx.sparks(m.x, m.y, '#ffe37a', 6);
      const r = rects().machines.find((b) => b.station === station);
      for (let i = 0; i < Math.min(amount, 4); i++) fx.toss(station === 'coffee' ? 'beans' : 'foam', m.x + (i - (amount - 1) / 2) * 34, m.y - 10, r.x + r.w / 2 - 46, r.y + r.h - 40, 54, { lift: 120 + i * 18, dur: 0.36 + i * 0.05 });
      if (amount > 1) fx.say(`+${amount}`, m.x, m.y - 60, { size: 54, color: '#ffe37a', dur: 0.7 });
    },
    cup({ at: i, kind, free, twin }) {
      speech = null;
      anim.pour[i] = 1;
      press(kind);
      play('pour');
      buzz();
      const p = trayAt(i);
      fx.ring(p.x, p.y);
      if (free) { fx.sparks(p.x, p.y, '#ffe37a', 8); fx.say(twin ? '×2' : '免费', p.x, p.y - 40, { size: 36, color: '#ffe37a', dur: 0.8 }); }
    },
    dump(i) { speech = null; play('poof'); const p = trayAt(i); fx.puff(p.x, p.y, '#a58a78', 6); },
    serve({ customer, cup, at: i }) {
      speech = null;
      const from = trayAt(i);
      play('serve');
      buzz();
      const x = customer.boss ? 0 : g.slotX(customer.slot);
      fx.sparks(from.x, from.y, '#fff6d8', 5);
      fx.toss(cup.kind, from.x, from.y, x, g.counter - 46, 76, {
        drink: true, lift: 54, dur: 0.3,
        onLand() { fx.ring(x, g.counter - 46); fx.hearts(x, g.head - 40); },
      });
    },
    paid({ customer, amount, combo, luck }) {
      if (teaching && day.served === 1) speech = { str: '送完一单，自动收钱', left: 1.45 };
      const to = purse();
      const x = g.slotX(customer.slot);
      play(`combo${Math.min(8, Math.max(1, combo))}`);
      play('coin');
      fx.splash('coins', x, g.counter - 6, 84);
      fx.coins(x, g.counter, to.x, to.y, Math.min(14, 3 + Math.floor(amount / 14)), () => { bump = 1; });
      fx.say(`+${amount}`, x, g.counter - 40, { size: Math.min(86, 44 + amount / 8), color: luck > 2 ? '#ff7ac0' : '#ffe37a', dur: 0.9 });
      cheer = 0.9;
      customer.word = pick(customer.npc ? customer.npc.praise : PRAISE);
      if (combo > 1) {
        const heat = ['#ffe37a', '#ffb23c', '#ff7a3c', '#ff4a6a', '#d46bff'][Math.min(4, Math.floor(combo / 4))];
        fx.say(`×${combo}`, g.w * 0.08, g.sill - 150, { size: 52 + Math.min(combo, 16) * 3.4, color: heat, dur: 0.9, rise: 44 });
        // 每 5 连击放一次彩带。
        if (combo % 5 === 0) { fx.ring(g.w * 0.08, g.sill - 162); fx.confetti(g); play('star'); quake = 9; }
        quake = Math.max(quake, Math.min(8, combo * 0.8));
      }
    },
    hurry(c) { play('hurry'); c.shout = pick(c.npc ? c.npc.urge : URGE); c.shoutAt = t; c.nice = false; },
    angry(c) { play('sad'); c.word = pick(c.npc ? c.npc.grumble : GRUMBLE); quake = 10; },
    count() { play('hurry'); quake = 4; },
    open() { play('ring'); quake = 8; for (const x of [-1, 1]) fx.puff(x * g.w * 0.36, g.counter - 6, '#fff6e2', 6); },
    boss() { play('fever'); quake = 14; },
    fever() { play('fever'); tempo('rush'); quake = 12; cut = CUT; },
    deny(data) {
      const { why, station, kind, at: i } = data;
      if (why === 'lack') { refuse(kind); anim.shake[station] = 1; }
      if (why === 'tray') {
        refuse('tray0');
        for (let k = 1; k < day.stats.tray; k++) anim.shake[`tray${k}`] = 1;
      }
      if (why === 'nobody') refuse(`tray${i}`);
      speech = recovery(day, data);
    },
    over() { tempo('bgm'); },
  };

  function rectFor(h) {
    if (!h) return null;
    const r = rects();
    return [...r.tray, ...r.keys, ...r.machines].find((b) => b.act === h.act
      && (h.at === undefined || b.at === h.at) && (!h.station || b.station === h.station) && (!h.kind || b.kind === h.kind)) || null;
  }

  function perform(b) {
    if (b.act === 'serve') return day.serve(b.at);
    if (b.act === 'make') return day.make(b.kind);
    return day.pump(b.station);
  }

  function drawCustomer(ctx, c) {
    const home = c.boss ? 0 : g.slotX(c.slot);
    const side = c.slot === 1 ? -1 : 1;
    const out = side * (g.right + 100);
    const ratio = c.patience / c.max;
    let x = home;
    let lift = 0;
    let mood = ratio < 0.3 ? 'angry' : ratio < 0.55 ? 'tired' : 'calm';
    if (c.state === 'in') {
      x = lerp(out, home, easeInOut(c.st / 0.45));
      lift = Math.abs(wave(c.st, 20)) * 18;
    } else if (c.state !== 'wait') {
      mood = c.state;
      const k = clamp((c.st - 0.45) / 0.42);
      x = lerp(home, out, k * k);
    }
    drawGuest(ctx, g, c, x, lift, { t: t + c.id * 0.7, mood, blink: (t + c.slot * 1.3) % 3.4 < 0.13, look: 0 });
  }

  function drawBubble(ctx, c) {
    const ratio = c.patience / c.max;
    const h = g.bubbleH;
    const w = c.boss ? g.w - 40 : g.bubbleW;
    const s = c.state === 'in' ? backOut(c.st / 0.45 - 0.1) : 1;
    if (s <= 0) return;
    const late = !feed && ratio < 0.3;
    const x = (c.boss ? 0 : g.slotX(c.slot)) + (late ? wave(t, 48) * 5 : 0);
    const color = ratio > 0.55 ? '#6cbf63' : ratio > 0.3 ? '#f7b23b' : '#ee4f3f';
    at(ctx, x, g.bubble + h / 2, s, s, 0, () => {
      const face = late && wave(t, 14) > 0 ? '#ffd5cc' : '#fffaf0';
      if (!balloon(ctx, late ? 'bubble-late' : 'bubble', -w / 2, -h / 2, w, h + 15)) {
        shape(ctx, [[-13, h / 2 - 5], [0, h / 2 + 15], [13, h / 2 - 5]], face, INK, 5);
        box(ctx, -w / 2, -h / 2, w, h, 20, face, late ? '#c9301f' : INK, late ? 7 : 5);
      }
      const n = c.items.length;
      const gap = Math.min(c.boss ? 74 : 50, (w - 28) / n);
      c.items.forEach((item, i) => {
        const ix = (i - (n - 1) / 2) * gap;
        ctx.globalAlpha = item.done ? 0.3 : 1;
        itemIcon(ctx, item, ix, -10, n > 2 && !c.boss ? 0.84 : 1);
        ctx.globalAlpha = 1;
        if (item.done) line(ctx, [[ix - 14, -8], [ix - 3, 4], [ix + 16, -20]], '#3f9b4a', 9);
      });
      if (feed) return;
      const bar = w - 48;
      box(ctx, -bar / 2, h / 2 - 24, bar, 14, 7, '#d9c6ae');
      box(ctx, -bar / 2, h / 2 - 24, Math.max(14, bar * ratio), 14, 7, color);
    });
    if (c.shout && t > c.shoutAt && t - c.shoutAt < 1.5) text(ctx, c.shout, x, g.counter - 24, 32, '#ffffff', { outline: c.nice ? '#8a4a2c' : '#c9301f', width: 10, max: g.w / 3 });
  }

  function drawWord(ctx, c) {
    const s = backOut(clamp(c.st * 7)) * (1 - clamp((c.st - 0.6) * 5));
    if (s <= 0 || !c.word) return;
    const good = c.state === 'happy';
    at(ctx, g.slotX(c.slot), g.bubble + g.bubbleH - 34, s, s, 0, () => text(ctx, c.word, 0, 0, 44, good ? '#ffe37a' : '#ffffff', { outline: good ? INK : '#c9301f', width: 11, max: g.w / 3 }));
  }

  function drawKeeper(ctx, idle) {
    const panic = !feed && !idle && hurried();
    const reply = idle && hello ? Math.sin(clamp((hello.age - 0.38) / 0.84) * Math.PI) : 0;
    const mood = cheer > 0 || reply > 0.2 ? 'happy' : panic ? 'sad' : work > 0 ? 'work' : 'calm';
    // 往下站一点，围裙以下藏在车沿后面。
    drawTail(ctx, -g.w * 0.22, g.sill + g.tail * 0.13, g.tail, { t, mood, lean: reply && hello.slot === 1 ? -reply : reply });
    if (reply > 0.05) {
      star(ctx, -g.w * 0.035, g.sill - 128 - 20 * reply, reply * 18, '#ffe37a', t * 2);
      star(ctx, -g.w * 0.005, g.sill - 120, reply * 10, '#fff6e2', -t);
    }
  }

  function drawSpeech(ctx, note) {
    if (!note) return;
    const w = g.w * 0.5;
    at(ctx, g.w * 0.225, g.sill - 60, 1, 1, wave(t, 6) * 0.02, () => {
      shape(ctx, [[-w / 2 + 4, -14], [-w / 2 - 18, 4], [-w / 2 + 4, 12]], '#fffaf0', INK, 5);
      paper(ctx, -w / 2, -31, w, 62, 22);
      text(ctx, note.str, 0, 1, 30, INK, { max: w - 24 });
    });
  }

  function drawBanner(ctx) {
    if (!cut) return;
    ctx.fillStyle = `rgba(36,18,12,${(0.5 * clamp((CUT - cut) * 8) * clamp(cut * 8)).toFixed(3)})`;
    ctx.fillRect(g.left - 20, g.top - 20, g.right - g.left + 40, g.bottom - g.top + 40);
    drawCut(ctx);
  }

  // 爆单开场：尾巴冲出来催。
  function drawCut(ctx) {
    const age = CUT - cut;
    const x = lerp(-g.w, -g.w * 0.16, backOut(clamp(age * 5))) + (cut < 0.2 ? (0.2 - cut) * -3000 : 0);
    const band = clamp(age * 8) * clamp(cut * 8);
    ctx.save();
    ctx.globalAlpha *= band;
    ribbon(ctx, g.left, g.sill - 40, g.right - g.left, 230, { top: '#e66037', bottom: '#b72f22' });
    // 线条从两端向内收，给文字和店长留出中间位置。
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const edge = side < 0 ? g.left : g.right;
      const y = g.sill + i * 54;
      const length = 40 + 32 * (1 + wave(clock, 15, i));
      line(ctx, [[edge, y], [edge - side * length, y + (1.5 - i) * 12]], '#ffb750', 6);
    }
    star(ctx, g.w * 0.38, g.sill + 2, 16 + wave(clock, 14) * 6, '#fff0b0', clock * 4);
    ctx.restore();
    drawTail(ctx, x, g.sill + 190, 216, { t: clock, mood: 'happy', show: 0.86 });
    at(ctx, g.w * 0.17, g.sill + 72, backOut(clamp(age * 6)) * clamp(cut * 8), backOut(clamp(age * 6)), -0.08, () => {
      title(ctx, '爆单', 0, -36, 84, { width: 18 });
      text(ctx, '快点呐', 0, 46, 60, '#ffffff', { outline: INK, width: 15 });
    });
  }

  // 只用菜单自己的时钟。客人先招呼，店长再探身回应。
  function greet(c) {
    hello = { slot: c.slot, age: 0 };
    c.stay = Math.max(c.stay, c.t + 1.6);
    nextPal = (c.slot + 1) % crowd.length;
    helloIn = 5.4;
  }

  function tickCrowd(dt) {
    if (hello && (hello.age += dt) >= 1.3) hello = null;
    helloIn -= dt;
    if (helloIn <= 0 && crowd[nextPal].t > 0.45) greet(crowd[nextPal]);
    for (const c of crowd) {
      c.t += dt;
      if (c.t < c.stay) continue;
      const free = KINDS.filter((kind) => !crowd.some((other) => other.kind === kind));
      Object.assign(c, { kind: pick(free), t: -0.3 - Math.random(), stay: 4.5 + Math.random() * 4, mood: Math.random() < 0.3 ? 'happy' : 'calm' });
    }
  }

  // 点在没有功能的地方也有回应：店长蹦一下，顾客冒爱心，车灯闪，天上飞鸟，木板留爪印。
  function poke(p, guest) {
    const pal = guest || (!day && p.y > g.head - 90 && p.y < g.counter && crowd.find((c) => c.t > 0.3 && Math.abs(p.x - g.slotX(c.slot)) < g.w / 6));
    if (pal) {
      play('tap');
      fx.hearts(pal.boss ? 0 : g.slotX(pal.slot), g.head - 30);
      if (!day) greet(pal);
      return false;
    }
    const hit = air.poke(p, g);
    play(hit === 'lamp' ? 'hurry' : hit === 'tail' ? 'yay' : 'tap');
    if (hit !== 'tail') return false;
    cheer = 0.9;
    pokes += 1;
    fx.hearts(-g.w * 0.22, g.sill - 130);
    if (pokes % 8 === 0) { fx.confetti(g); play('star'); }
    return false;
  }

  return {
    poke,
    get day() { return day; },
    get layout() { return g; },
    get sky() { return day ? day.event : null; },
    get fx() { return fx; },
    get entrance() { return entrance; },
    get frozen() { return frozen(); },
    get guidance() { return guidance(); },
    rectFor,
    setLayout(next) { g = next; },
    close() { hello = null; helloIn = 1.6; day = null; speech = null; cheer = 0; quake = 0; cut = 0; entrance = null; fx.clear(); },
    open(next, wait = 1.1, teach = false) { hello = null; teaching = teach; reveal = wait; day = next; shown = 0; speech = null; cheer = 0; quake = 0; cut = 0; entrance = null; fx.clear(); },
    emit(type, data) { if (day && react[type]) react[type](data); },
    shake: () => (quake > 0.2 ? [wave(clock, 71) * quake, wave(clock, 83, 1) * quake] : [0, 0]),
    tick(dt) {
      clock += dt;
      quake *= Math.exp(-dt * 9);
      if (frozen()) { cut = Math.max(0, cut - dt); return; }
      if (entrance && (entrance.age += dt) >= ENTRANCE) entrance = null;
      t += dt;
      cheer -= dt;
      work -= dt;
      if (g) air.tick(dt, g, day && day.event);
      bump = Math.max(0, bump - dt * 5);
      if (speech && (speech.left -= dt) <= 0) speech = null;
      if (speech && speech.cup && day.wants(speech.cup)) speech = null;
      for (const group of Object.values(anim)) {
        const decay = group === anim.pour ? 1 / POUR : 7;
        for (const key of Object.keys(group)) group[key] = Math.max(0, group[key] - dt * decay);
      }
      fx.tick(dt);
      if (!day) { tickCrowd(dt); return; }
      day.tick(dt);
      // 钱数滚上去，不是一下跳过去。
      if (shown < day.income) shown = Math.min(day.income, shown + Math.max(1, Math.ceil((day.income - shown) * dt * 9)));
      if (!feed && !day.over) tempo(day.fever > 0 || day.phase === 'serve' || (day.started && day.left <= 3) ? 'rush' : 'bgm');
    },
    // 主菜单的背景：车、店长、轮流来探头的顾客。
    drawIdle(ctx) {
      air.back(ctx, g, t, null, false);
      truckBack(ctx, g, t);
      drawKeeper(ctx, true);
      truckFront(ctx, g);
      for (const c of crowd) {
        if (c.t < 0) continue;
        const up = backOut(clamp(c.t * 2.4)) * clamp((c.stay - c.t) * 4);
        const waveHi = hello && hello.slot === c.slot ? Math.sin(clamp(hello.age / 0.94) * Math.PI) : 0;
        const x = g.slotX(c.slot);
        const look = waveHi * (c.slot === 1 ? 1 : -1);
        drawGuest(ctx, g, c, x, waveHi * 12, {
          t: t + c.id, mood: waveHi > 0.1 ? 'happy' : c.mood,
          blink: (t + c.id) % 3.7 < 0.12, look, down: (1 - up) * 230,
        });
        if (waveHi > 0.05) heart(ctx, x + look * 42, g.counter - 250 - 22 * waveHi, 18 * waveHi, '#ff826d', '#fff6e2', 4);
      }
      counter(ctx, g, 260);
      air.front(ctx, g, t);
    },
    draw(ctx) {
      air.back(ctx, g, t, day.event, work > 0);
      truckBack(ctx, g, t);
      drawKeeper(ctx);
      truckFront(ctx, g);
      if (entrance && !day.over) drawEntrance(ctx, g, entrance.npc, entrance.age, t);
      const note = !day.started && day.t < reveal ? null : guidance();
      drawSpeech(ctx, note);
      day.customers.forEach((c) => drawCustomer(ctx, c));
      counter(ctx, g);
      day.customers.forEach((c) => { if (c.npc && (c.state === 'wait' || c.state === 'happy')) drawPlate(ctx, g, c, g.slotX(c.slot)); });
      air.front(ctx, g, t, day.event);
      if (!feed && !day.event) daylight(ctx, g, (day.n - 1) / 6);
      if (!feed && day.phase === 'prep') drawForecast(ctx, g, day, t, reveal);
      day.customers.forEach((c) => (c.state === 'in' || c.state === 'wait' ? drawBubble : drawWord)(ctx, c));
      drawBench(ctx, g, day, t, anim);
      if (feed) {
        const p = purse();
        paper(ctx, p.x - 62, p.y - 22, 124, 44, 22);
        money(ctx, p.x - 38, p.y, 16);
        text(ctx, String(shown), p.x + 14, p.y + 1, 31, INK);
      } else {
        drawHeat(ctx, g, day, t);
        drawHud(ctx, g, day, t, shown, bump);
      }
      if (note && note.target) {
        const r = rectFor(note.target);
        if (r) drawPointer(ctx, r, t);
      }
      if (!feed && !day.over) {
        if (day.fever > 0) alarm(ctx, g, 0.8 + wave(t, 16) * 0.2, '255,190,40');
        else if (hurried()) alarm(ctx, g, 0.75 + wave(t, 12) * 0.25, '225,40,25');
      }
    },
    // 横幅压在粒子上面，不然冻住的粒子会盖住字。
    drawFx(ctx) { fx.draw(ctx); drawBanner(ctx); },
    // Feed 的大按钮：替玩家点眼下最该点的那个。
    step() { const h = day.hint(); return h && !h.clear ? perform(h) : false; },
    onMachine: (p) => rects().machines.some((b) => inside(p, b)),
    rub(p) { if (frozen()) return; const m = rects().machines.find((b) => inside(p, b)); if (m) day.pump(m.station); },
    tap(p) {
      if (frozen()) {
        // 只有点横幅本身才提前收起；狂点机器不算，免得一闪就没。
        if (p.y > g.sill - 40 && p.y < g.sill + 190) cut = 0;
        return false;
      }
      const r = rects();
      const hit = [...r.tray, ...r.keys, ...r.machines].find((b) => inside(p, b));
      if (hit) return perform(hit);
      const c = day.waiting().find((w) => (w.boss || Math.abs(p.x - g.slotX(w.slot)) < g.w / 6) && p.y > g.bubble && p.y < g.counter);
      const ready = c ? day.tray.findIndex((cup) => cup && day.wants(cup) === c) : -1;
      if (ready >= 0) return day.serve(ready);
      return poke(p, c);
    },
  };
}
