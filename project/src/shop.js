// 店面：两个场景共用的画面、反馈和点按。规则在 day.js，这里把发生的事变成看得见听得见的东西。
import { drawAnimal } from './animals.js';
import { benchRects, drawBench, drawPiles, drawPointer, itemIcon, pileRects } from './bench.js';
import { INK, at, backOut, box, clamp, coin, easeInOut, ell, lerp, line, shape, text, wave } from './draw.js';
import { createFx } from './fx.js';
import { drawHeat, drawHud } from './hud.js';
import { CROW, progress } from './rules.js';
import { buzz, play, tempo } from './sound.js';
import { alarm, awning, counter, daylight, lights, sill, skirt } from './stage.js';
import { drawTail } from './tail.js';

const PRAISE = ['好喝！', '太快了！', '还要还要', '续命了', '明天还来', '神速！'];
const GRUMBLE = ['不等了！', '太慢了！', '差评！'];
const URGE = ['快点快点！', '我要迟到了！', '还没好吗！', '好了没！'];
const LACK = { coffee: '没咖啡了，狂点！', milk: '没奶泡了，狂点！' };
const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const CUT = 1.15;
const mid = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

export function crowAt(g, crow) {
  const u = crow.hit ? crow.from : crow.t / CROW.flight;
  const k = u < CROW.grab ? u / CROW.grab : (1 - u) / (1 - CROW.grab);
  const to = { x: g.slotX(crow.slot) - 20, y: g.counter - 20 };
  return { x: lerp(g.left - 90, to.x, k), y: lerp(g.sill - 60, to.y, easeInOut(k)) - Math.sin(k * Math.PI) * 40, right: u < CROW.grab };
}

export function createShop(scene) {
  const feed = scene === 'feed';
  const fx = createFx();
  const anim = { press: {}, shake: {} };
  let g = null;
  let day = null;
  let t = 0;
  let quake = 0;
  let shown = 0;
  let bump = 0;
  let cheer = 0;
  let work = 0;
  let speech = null;
  let guide = false;
  let cut = 0;

  const say = (str, left = 1.4) => { speech = { str, left }; };
  const rects = () => benchRects(g, day);
  const machine = (station) => mid(rects().machines.find((r) => r.station === station));
  const trayAt = (i) => mid(rects().tray[i]);
  const purse = () => (feed ? { x: g.w * 0.3, y: g.counter + 26 } : { x: 0, y: 26 });
  const press = (key) => { anim.press[key] = 1; };
  const refuse = (key) => { anim.shake[key] = 1; play('wrong'); buzz(); };
  const hurried = () => day.waiting().some((c) => c.patience / c.max < 0.3);

  const react = {
    arrive() { if (t > 0.5) play('ring'); },
    pump(station) {
      const m = machine(station);
      press(station);
      play(station);
      buzz();
      work = 0.35;
      quake = Math.max(quake, day.fever > 0 ? 5 : 2);
      fx.puff(m.x + (Math.random() - 0.5) * 90, m.y - 50, station === 'coffee' ? '#8a5430' : '#fffdf6', day.fever > 0 ? 3 : 2);
    },
    unit(station) {
      const m = machine(station);
      play('unit');
      fx.sparks(m.x, m.y, '#ffe37a', 6);
      fx.say('+1', m.x, m.y - 60, { size: 46, color: '#ffe37a', dur: 0.6 });
    },
    cup({ at: i, kind }) { press(`tray${i}`); press(kind); play('pour'); buzz(); },
    ice(i) { press(`tray${i}`); press('ice'); play('ice'); buzz(); },
    bake() { press('oven'); play('tap'); },
    scrape() { press('oven'); play('poof'); },
    baked() { play('baked'); say('饼干好了，快拿！'); },
    burnt() { play('burnt'); say('啊！糊了！'); quake = 7; },
    dump(i) { play('poof'); const p = trayAt(i); fx.puff(p.x, p.y, '#a58a78', 6); },
    serve({ customer, at: i }) {
      const from = trayAt(i);
      play('serve');
      buzz();
      fx.sparks(from.x, from.y, '#fff6d8', 5);
      fx.hearts(g.slotX(customer.slot), g.head - 40);
    },
    paid({ customer, combo }) {
      play('yay');
      cheer = 0.9;
      customer.word = pick(PRAISE);
      if (combo > 1) {
        const size = 40 + Math.min(combo, 12) * 3;
        fx.say(`${combo} 连击！`, g.w * 0.24, g.sill - 112, { size, color: '#ff8a5c', dur: 0.9, rise: 44 });
        quake = Math.max(quake, Math.min(8, combo * 0.8));
      }
    },
    collect(pile) {
      const to = purse();
      const x = g.slotX(pile.slot);
      play('coin');
      buzz();
      fx.coins(x, g.counter, to.x, to.y, Math.min(7, 3 + Math.floor(pile.amount / 12)), () => { shown = day.income; bump = 1; });
      fx.say(`+${pile.amount}`, x, g.counter - 40, { size: 46, color: '#ffe37a', dur: 0.8 });
    },
    hurry(c) { play('hurry'); c.shout = pick(URGE); c.shoutAt = t; },
    angry(c) { play('sad'); c.word = pick(GRUMBLE); say('别走啊！！'); quake = 10; },
    fever() { play('fever'); quake = 12; cut = CUT; },
    feverEnd() { say('呼……继续！'); },
    peak() { play('hurry'); say('高峰来了！！', 2); },
    sprint() { play('hurry'); say('最后 20 秒，冲！', 2.2); },
    crow() { play('crow'); say('乌鸦偷钱！点它！', 2); },
    grab() { play('tap'); },
    stolen(loot) { play('sad'); fx.say(`被偷 ${loot}`, g.left + 150, g.sill, { size: 42, color: '#ff9c8a' }); },
    shoo() {
      const p = crowAt(g, day.crow);
      play('poof');
      buzz();
      fx.feathers(p.x, p.y);
      cheer = 0.8;
      say('钱还我！');
    },
    deny({ why, station, kind, at: i }) {
      if (why === 'lack') { refuse(kind); anim.shake[station] = 1; say(LACK[station]); }
      if (why === 'full') { refuse(station); say('存满了，快出杯！'); }
      if (why === 'tray') { refuse('tray0'); say('台面满了，先递出去！'); }
      if (why === 'nobody') { refuse(`tray${i}`); say('没人点，再点一下倒掉'); }
      if (why === 'ice') { refuse('ice'); say('没有能加冰的杯子'); }
      if (why === 'baking') refuse('oven');
    },
    over() { tempo('bgm'); play('done'); },
  };

  function rectFor(h) {
    if (!h) return null;
    if (h.act === 'collect') return pileRects(g, day).find((r) => r.id === h.id);
    const r = rects();
    return [...r.tray, ...r.keys, ...r.machines].find((b) => b.act === h.act
      && (h.at === undefined || b.at === h.at) && (!h.station || b.station === h.station) && (!h.kind || b.kind === h.kind)) || null;
  }

  function perform(b) {
    if (b.act === 'collect') return day.collect(b.id);
    if (b.act === 'serve') return day.serve(b.at);
    if (b.act === 'make') return day.make(b.kind);
    if (b.act === 'ice') return day.ice();
    if (b.act === 'bake') return day.bake();
    return day.pump(b.station);
  }

  function drawCustomer(ctx, c) {
    const home = g.slotX(c.slot);
    const side = c.slot === 1 ? -1 : 1;
    const out = side * (g.right + 100);
    const ratio = c.patience / c.max;
    let x = home;
    let y = g.head;
    let mood = ratio < 0.3 ? 'angry' : ratio < 0.55 ? 'tired' : 'calm';
    if (c.state === 'in') {
      x = lerp(out, home, easeInOut(c.st / 0.45));
      y -= Math.abs(wave(c.st, 20)) * 18;
    } else if (c.state !== 'wait') {
      mood = c.state;
      const k = clamp((c.st - 0.45) / 0.42);
      x = lerp(home, out, k * k);
    }
    drawAnimal(ctx, c.kind, x, y, g.animal, { t: t + c.id * 0.7, mood, blink: (t + c.slot * 1.3) % 3.4 < 0.13, look: 0 });
  }

  function drawBubble(ctx, c) {
    const ratio = c.patience / c.max;
    const { bubbleW: w, bubbleH: h } = g;
    const s = c.state === 'in' ? backOut(c.st / 0.45 - 0.1) : 1;
    if (s <= 0) return;
    const late = !feed && ratio < 0.3;
    const x = g.slotX(c.slot) + (late ? wave(t, 48) * 5 : 0);
    const color = ratio > 0.55 ? '#6cbf63' : ratio > 0.3 ? '#f7b23b' : '#ee4f3f';
    at(ctx, x, g.bubble + h / 2, s, s, 0, () => {
      const face = late && wave(t, 14) > 0 ? '#ffd5cc' : '#fffaf0';
      shape(ctx, [[-13, h / 2 - 5], [0, h / 2 + 15], [13, h / 2 - 5]], face, INK, 5);
      box(ctx, -w / 2, -h / 2, w, h, 20, face, late ? '#c9301f' : INK, late ? 7 : 5);
      const n = c.items.length;
      const gap = Math.min(54, (w - 20) / n);
      c.items.forEach((item, i) => {
        const ix = (i - (n - 1) / 2) * gap;
        ctx.globalAlpha = item.done ? 0.3 : 1;
        itemIcon(ctx, item, ix, -9, n > 2 ? 0.88 : 1.02);
        ctx.globalAlpha = 1;
        if (item.done) line(ctx, [[ix - 14, -8], [ix - 3, 4], [ix + 16, -20]], '#3f9b4a', 9);
      });
      if (feed) return;
      box(ctx, -w / 2 + 10, h / 2 - 22, w - 20, 14, 7, '#e2d3c0');
      box(ctx, -w / 2 + 10, h / 2 - 22, Math.max(14, (w - 20) * ratio), 14, 7, color);
    });
    if (c.shout && t - c.shoutAt < 1.3) text(ctx, c.shout, x, g.head + 54, 34, '#ffffff', { outline: '#c9301f', width: 10, max: g.w / 3 });
  }

  function drawWord(ctx, c) {
    const s = backOut(clamp(c.st * 7)) * (1 - clamp((c.st - 0.6) * 5));
    if (s <= 0 || !c.word) return;
    const good = c.state === 'happy';
    at(ctx, g.slotX(c.slot), g.bubble + g.bubbleH - 34, s, s, 0, () => text(ctx, c.word, 0, 0, 44, good ? '#ffe37a' : '#ffffff', { outline: good ? INK : '#c9301f', width: 11, max: g.w / 3 }));
  }

  function drawKeeper(ctx) {
    const panic = !feed && hurried();
    const mood = cheer > 0 ? 'happy' : panic ? 'panic' : work > 0 ? 'work' : 'calm';
    drawTail(ctx, -g.w * 0.24, g.sill + 4, g.tail, { t, mood });
  }

  function drawSpeech(ctx) {
    if (!speech) return;
    const w = g.w * 0.5;
    at(ctx, g.w * 0.225, g.sill - 60, 1, 1, wave(t, 6) * 0.02, () => {
      shape(ctx, [[-w / 2 + 4, -14], [-w / 2 - 18, 4], [-w / 2 + 4, 12]], '#fffaf0', INK, 5);
      box(ctx, -w / 2, -31, w, 62, 22, '#fffaf0', INK, 5);
      text(ctx, speech.str, 0, 1, 30, INK, { max: w - 24 });
    });
  }

  // 爆单开场：尾巴冲出来指着你催。只是画面，不挡点按。
  function drawCut(ctx) {
    if (cut <= 0) return;
    const age = CUT - cut;
    const x = lerp(-g.w, -g.w * 0.16, backOut(clamp(age * 5))) + (cut < 0.2 ? (0.2 - cut) * -3000 : 0);
    const band = clamp(age * 8) * clamp(cut * 8);
    ctx.fillStyle = `rgba(201,48,31,${(0.82 * band).toFixed(3)})`;
    ctx.fillRect(g.left - 20, g.sill - 60, g.right - g.left + 40, 280);
    drawTail(ctx, x, g.sill + 220, 380, { t, mood: 'angry' });
    at(ctx, g.w * 0.25, g.sill + 80, backOut(clamp(age * 6)) * clamp(cut * 8), backOut(clamp(age * 6)), -0.08, () => {
      text(ctx, '爆单！', 0, -36, 84, '#ffe37a', { outline: INK, width: 18 });
      text(ctx, '给我点！！', 0, 46, 60, '#ffffff', { outline: INK, width: 15 });
    });
  }

  function drawCrow(ctx) {
    const { crow } = day;
    if (!crow) return;
    const p = crowAt(g, crow);
    const away = crow.hit ? crow.t : 0;
    const flap = wave(t, crow.hit ? 42 : 20);
    if (!crow.hit) ell(ctx, p.x, p.y, 66 + wave(t, 12) * 6, 66 + wave(t, 12) * 6, 'rgba(255,90,60,.35)', '#ffe37a', 6);
    at(ctx, p.x - away * 420, p.y - away * 420, p.right ? 1.15 : -1.15, 1.15, away * 8, () => {
      shape(ctx, [[-26, 4], [-58, -8], [-54, 6], [-62, 16], [-28, 16]], '#4b4358', INK, 5);
      ell(ctx, 0, 4, 34, 26, '#4b4358', INK, 5);
      ell(ctx, 27, -14, 21, 20, '#4b4358', INK, 5);
      shape(ctx, [[43, -20], [66, -9], [43, -3]], '#f7b04b', INK, 4.5);
      ell(ctx, 30, -17, 7.5, 8.5, '#ffffff');
      ell(ctx, 32, -16, 3.8, 4.6, '#2c2433');
      shape(ctx, [[-14, 2], [-34, -46 * flap, -8, -58 * flap], [12, -30 * flap, 14, 2]], '#655a76', INK, 5);
      if (crow.loot) coin(ctx, 66, 8, 19);
    });
  }

  return {
    get day() { return day; },
    get layout() { return g; },
    get fx() { return fx; },
    say,
    rectFor,
    setLayout(next) { g = next; },
    open(next, teach = false) { day = next; guide = teach; shown = day.income; speech = null; cheer = 0; quake = 0; cut = 0; fx.clear(); },
    emit(type, data) { if (day && react[type]) react[type](data); },
    shake: () => (quake > 0.2 ? [wave(t, 71) * quake, wave(t, 83, 1) * quake] : [0, 0]),
    tick(dt) {
      t += dt;
      cheer -= dt;
      work -= dt;
      cut = Math.max(0, cut - dt);
      quake *= Math.exp(-dt * 9);
      bump = Math.max(0, bump - dt * 5);
      if (speech && (speech.left -= dt) <= 0) speech = null;
      for (const group of Object.values(anim)) for (const key of Object.keys(group)) group[key] = Math.max(0, group[key] - dt * 7);
      day.tick(dt);
      fx.tick(dt);
      if (!feed && !day.over) tempo(day.fever > 0 || day.peak || day.sprint ? 'rush' : 'bgm');
    },
    draw(ctx) {
      lights(ctx, g, t);
      awning(ctx, g);
      drawKeeper(ctx);
      skirt(ctx, g);
      sill(ctx, g);
      drawSpeech(ctx);
      day.customers.forEach((c) => drawCustomer(ctx, c));
      counter(ctx, g);
      if (!feed) daylight(ctx, g, progress(day.t));
      day.customers.forEach((c) => (c.state === 'in' || c.state === 'wait' ? drawBubble : drawWord)(ctx, c));
      drawBench(ctx, g, day, t, anim);
      drawPiles(ctx, g, day, t);
      if (feed) {
        const p = purse();
        box(ctx, p.x - 62, p.y - 22, 124, 44, 22, '#fff6e2', INK, 5);
        coin(ctx, p.x - 38, p.y, 16);
        text(ctx, String(shown), p.x + 14, p.y + 1, 31, INK);
      } else {
        drawHeat(ctx, g, day, t);
        drawHud(ctx, g, day, t, shown, bump);
      }
      drawCrow(ctx);
      drawCut(ctx);
      if (guide && day.orders < 2 && !day.over) {
        const r = rectFor(day.hint());
        if (r) drawPointer(ctx, r, t);
      }
      if (!feed && !day.over) {
        if (day.fever > 0) alarm(ctx, g, 0.8 + wave(t, 16) * 0.2, '255,190,40');
        else if (hurried()) alarm(ctx, g, 0.75 + wave(t, 12) * 0.25, '225,40,25');
      }
    },
    drawFx(ctx) { fx.draw(ctx); },
    // Feed 的大按钮：替玩家点眼下最该点的那个。
    step() { const h = day.hint(); return h ? perform(h) : false; },
    tap(p) {
      if (day.crow && !day.crow.hit) {
        const c = crowAt(g, day.crow);
        if (Math.hypot(p.x - c.x, p.y - c.y) < 90) return day.shoo();
      }
      const r = rects();
      const hit = [...pileRects(g, day).reverse(), ...r.tray, ...r.keys, ...r.machines].find((b) => inside(p, b));
      if (hit) return perform(hit);
      const c = day.waiting().find((w) => Math.abs(p.x - g.slotX(w.slot)) < g.w / 6 && p.y > g.bubble && p.y < g.counter);
      const ready = c ? day.tray.findIndex((cup) => cup && day.wants(cup) === c) : -1;
      return ready >= 0 ? day.serve(ready) : false;
    },
  };
}
