// 店面：两个场景共用的画面、反馈和点按。规则在 day.js，这里把发生的事变成看得见听得见的东西。
import { drawAnimal } from './animals.js';
import { benchScene, buttonRects, drawActionButton, drawButtons, drawTrack, drinkIcon } from './bench.js';
import { INK, at, backOut, bone, box, clamp, coin, easeInOut, ell, lerp, line, shape, star, text, textWidth, wave } from './draw.js';
import { createFx } from './fx.js';
import { ACT, DAY, MENU, NOTES, clockText, nextAct, progress } from './rules.js';
import { buzz, play } from './sound.js';
import { awning, counter, daylight, lights, rainfall, sill, skirt } from './stage.js';
import { drawPaws, drawTail } from './tail.js';

const PRAISE = ['好好喝！', '尾巴最棒', '暖到爪爪', '香喷喷～', '好幸福呀', '明天还来', '呼噜呼噜', '转圈圈！'];
const GRUMBLE = ['等太久啦', '下次再来', '腿站酸了'];
const LINES = {
  brew: '来，萃取咖啡～', froth: '打点绵绵奶泡', pour: '慢慢倒奶～', lid: '盖好盖子', paw: '贴个小爪印！', serve: '递给客人吧！',
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const inside = (p, r, pad = 0) => p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad;

const jar = (g) => ({ x: g.w * 0.45, y: g.base + 4 });

// 乌鸦的路线：左边飞进来，扑到骨头罐上，再原路飞走。
export function crowAt(g, u) {
  const j = jar(g);
  const from = { x: g.left - 90, y: g.sill - 40 };
  const grab = { x: j.x - 20, y: j.y - 78 };
  const k = u < 0.5 ? u * 2 : 2 - u * 2;
  return { x: lerp(from.x, grab.x, k), y: lerp(from.y, grab.y, easeInOut(k)) - Math.sin(k * Math.PI) * 40, right: u < 0.5 };
}

export function createShop(scene) {
  const feed = scene === 'feed';
  const fx = createFx();
  const anim = { press: {}, shake: {} };
  let g = null;
  let day = null;
  let t = 0;
  let idle = 0;
  let slosh = 0;
  let sloshV = 0;
  let shown = 0;
  let cheer = 0;
  let oops = 0;
  let speech = null;
  let quake = 0;
  let boneShake = 0;
  let wet = 0;
  let buttons = [];

  const slotX = (c) => g.slotX(c.slot);
  const purse = () => (feed ? { x: g.w * 0.27, y: g.counter + 34 } : { x: -2, y: 28 });
  const say = (str, dur = 1.6) => { speech = { str, left: dur }; };
  const bench = () => ({ x: -g.w * 0.21, y: g.base });

  const react = {
    arrive: () => { if (t > 0.5) play('ring'); },
    start({ act }) {
      play(act);
      idle = 0;
      if (act === 'lid' || act === 'paw') sloshV += 3;
      if (act === 'pour') sloshV += 2;
    },
    done({ act, customer }) {
      if (customer.id !== day.selected) return;
      const b = bench();
      sloshV += act === 'brew' ? 3 : 4;
      if (act === 'brew') fx.puff(b.x, b.y - 130);
      if (act === 'froth') fx.puff(g.w * 0.26, b.y - 100, 'rgba(255,255,255,.95)', 9);
      if (act === 'pour') fx.puff(b.x, b.y - 90, '#fff7ea', 5);
      if (act === 'lid') fx.sparks(b.x, b.y - 120, '#fff6d8', 6);
      if (act === 'paw') fx.sparks(b.x, b.y - 54, '#ffb3a6', 9);
    },
    served({ customer, price, tip, combo }) {
      const x = slotX(customer);
      const to = purse();
      const gain = price + tip;
      play('coin');
      play('yay');
      buzz();
      cheer = 1.5;
      fx.hearts(x, g.head - 60);
      fx.sparks(x, g.counter - 30, '#ffe28a', 10);
      customer.word = pick(PRAISE);
      fx.coins(x, g.counter - 40, to.x, to.y, Math.min(8, 3 + Math.floor(gain / 5)), () => { shown = day.income; quake = 1; });
      fx.say(`+${price}`, x, g.counter - 6, { size: 46, color: '#ffe28a', dur: 1.2 });
      if (tip) fx.say(`小费 +${tip}`, x, g.counter + 34, { size: 30, color: '#fff1c9', dur: 1.3 });
      if (combo > 1 && !feed) fx.say(`${combo} 连击！`, g.w * 0.24, g.sill - 118, { size: 34 + Math.min(combo, 10) * 2, color: '#ffb3a6', dur: 1.1, rise: 40 });
      say(combo > 1 ? pick(['漂亮！再来一杯', '客人好开心呀', '尾巴摇起来～']) : '谢谢惠顾，汪！');
    },
    angry(c) {
      play('sad');
      oops = 1.4;
      say('呜，下位快一点', 1.8);
      c.word = pick(GRUMBLE);
    },
    crow() { play('crow'); say('乌鸦！快点它！', 2.4); },
    grab() { boneShake = 1; play('tap'); },
    stolen() { fx.say('骨头 -1', g.w / 2 - 90, 78, { size: 30, color: '#ffd9d2' }); boneShake = 1; oops = 1; say('呜，骨头没了'); },
    shoo() {
      const p = crowAt(g, day.crow.from);
      play('poof');
      buzz();
      fx.feathers(p.x, p.y);
      fx.say('赶跑啦！', p.x, p.y - 30, { size: 38, color: '#ffe28a' });
      say('骨头保住啦！');
      cheer = 1.2;
    },
    rain: () => say('下太阳雨啦～', 2.6),
    rainEnd: () => say('雨停啦～'),
    over() {},
  };

  // 前两杯一直亮着下一步，之后只在愣住 2.2 秒时才提醒。
  const guided = () => day.cups < 2 || idle > 2.2;

  function drawBubble(ctx, c) {
    const on = c.id === day.selected;
    const ratio = c.patience / c.max;
    const w = g.bubbleW;
    const h = g.bubbleH;
    const enter = c.state === 'in' ? backOut(c.st / 0.6 - 0.2) : 1;
    if (enter <= 0) return;
    const hurry = ratio < 0.3 ? wave(t, 26) * 3 : 0;
    const s = enter * (on ? 1.04 + wave(t, 5) * 0.012 : 0.93);
    at(ctx, slotX(c) + hurry, g.bubble + h / 2 + wave(t, 2.6, c.slot * 2) * 3, s, s, 0, () => {
      const y = -h / 2;
      if (on) box(ctx, -w / 2 - 6, y - 6, w + 12, h + 12, 28, '#ffcf5c');
      shape(ctx, [[-13, h / 2 - 5], [0, h / 2 + 17], [13, h / 2 - 5]], '#fffaf0', INK, 5);
      box(ctx, -w / 2, y, w, h, 22, '#fffaf0', INK, 5);
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(-11, h / 2 - 8, 22, 6);
      const { name } = MENU[c.order.drink];
      if (feed) {
        // Feed 的气泡窄：名字独占一行，图标和备注放下面。
        const label = c.order.note && NOTES[c.order.note];
        text(ctx, name, 0, y + 25, 30, INK, { max: w - 16 });
        drinkIcon(ctx, c.order.drink, label ? -w / 2 + 28 : 0, y + 66, 0.82);
        if (label) {
          box(ctx, -w / 2 + 50, y + 52, w - 58, 28, 9, c.order.note === 'bone' ? '#ffe0a8' : '#d7ecdf');
          text(ctx, c.order.note === 'bone' ? '加骨头' : label, 21, y + 67, 23, '#5a4a36', { max: w - 64 });
        }
        drawPatience(ctx, w, h, ratio);
        return;
      }
      drinkIcon(ctx, c.order.drink, -w / 2 + 32, y + (h - 24) / 2 + 2, 0.98);
      const tx = -w / 2 + 60;
      const room = w - 68;
      text(ctx, name, tx, y + (c.order.note ? 27 : 40), 30, INK, { align: 'left', max: room });
      if (c.order.note) {
        const label = NOTES[c.order.note];
        const tw = Math.min(room, textWidth(ctx, label, 21) + 14);
        box(ctx, tx - 3, y + 45, tw, 26, 9, c.order.note === 'bone' ? '#ffe0a8' : '#d7ecdf');
        text(ctx, label, tx + 4, y + 59, 21, '#5a4a36', { align: 'left', max: tw - 12 });
      }
      drawPatience(ctx, w, h, ratio);
    });
  }

  function drawPatience(ctx, w, h, ratio) {
    const color = ratio > 0.55 ? '#7fc28d' : ratio > 0.3 ? '#f7bf4f' : '#ee6f62';
    box(ctx, -w / 2 + 11, h / 2 - 21, w - 22, 12, 6, '#eadccb');
    box(ctx, -w / 2 + 11, h / 2 - 21, Math.max(12, (w - 22) * ratio), 12, 6, color);
  }

  // 走之前说一句：夸夸或者抱怨。
  function drawWord(ctx, c) {
    const s = backOut(clamp(c.st * 5)) * (1 - clamp((c.st - 0.85) * 6));
    if (s <= 0) return;
    const happy = c.state === 'happy';
    at(ctx, slotX(c), g.bubble + g.bubbleH - 30, s, s, wave(t, 8) * 0.03, () => {
      shape(ctx, [[-11, 24], [0, 44], [11, 24]], happy ? '#fff0ea' : '#ece6f0', INK, 5);
      box(ctx, -g.bubbleW / 2, -28, g.bubbleW, 56, 24, happy ? '#fff0ea' : '#ece6f0', INK, 5);
      text(ctx, c.word, 0, 1, 30, happy ? '#d9553f' : '#6b5a74', { max: g.bubbleW - 18 });
    });
  }

  function drawCustomer(ctx, c) {
    const home = slotX(c);
    const side = c.slot === 1 ? -1 : 1;
    const out = side * (g.right + 100);
    let x = home;
    let y = g.head;
    let mood = c.patience / c.max < 0.35 ? 'tired' : 'calm';
    if (c.state === 'in') {
      x = lerp(out, home, easeInOut(c.st / 0.6));
      y -= Math.abs(wave(c.st, 16)) * 16;
    } else if (c.state === 'happy' || c.state === 'angry') {
      mood = c.state;
      const k = clamp((c.st - (c.state === 'happy' ? 0.75 : 0.45)) / 0.5);
      x = lerp(home, out, k * k);
    }
    const blink = (t + c.slot * 1.3) % 3.4 < 0.13;
    drawAnimal(ctx, c.kind, x, y, g.animal, { t: t + c.id * 0.7, mood, blink, look: c.id === day.selected ? 0 : -side });
  }

  function drawTailCorner(ctx) {
    const c = day.current();
    const busy = Boolean(c && c.order.busy);
    const mood = cheer > 0 ? 'happy' : oops > 0 ? 'oops' : busy ? 'work' : 'calm';
    const x = -g.w * 0.23;
    drawTail(ctx, x, g.tail, g.tailScale, { t, mood, blink: t % 4.1 < 0.14, look: c ? [0.3, -1, 1][c.slot] : 0 });
    return { x, busy };
  }

  function drawSpeech(ctx) {
    const c = day.current();
    const want = c && nextAct(c.order);
    const str = speech ? speech.str : want ? LINES[want] : '等下一位客人～';
    const w = g.w * 0.45;
    const x = g.w * 0.245;
    const y = g.sill - 62;
    at(ctx, x, y, 1, 1, wave(t, 2) * 0.012, () => {
      shape(ctx, [[-w / 2 + 4, -14], [-w / 2 - 20, 4], [-w / 2 + 4, 12]], '#fffaf0', INK, 5);
      box(ctx, -w / 2, -31, w, 62, 24, '#fffaf0', INK, 5);
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(-w / 2 + 2, -11, 8, 20);
      text(ctx, str, 0, 1, 29, INK, { max: w - 26 });
    });
  }

  function pill(ctx, x, y, w, shake) {
    box(ctx, x - w / 2 + (shake || 0), y - 25, w, 50, 25, '#fff6e2', INK, 5);
  }

  function drawPurse(ctx) {
    const p = purse();
    const s = 1 + quake * 0.14;
    at(ctx, p.x, p.y, s, s, 0, () => {
      pill(ctx, 0, 0, feed ? 128 : 164);
      coin(ctx, feed ? -40 : -54, 0, 18, quake * 6);
      text(ctx, String(shown), 14, 2, 34, INK, { max: 90 });
    });
  }

  function drawHud(ctx) {
    const cx = -g.w / 2 + 84;
    pill(ctx, cx, 28, 168);
    text(ctx, clockText(day.t), cx, 21, 31, day.t > DAY.seconds - 14 ? '#cf5748' : INK);
    box(ctx, cx - 64, 38, 128, 8, 4, '#eadccb');
    box(ctx, cx - 64, 38, Math.max(8, 128 * progress(day.t)), 8, 4, '#f3a24f');
    drawPurse(ctx);
    const bx = g.w / 2 - 82;
    pill(ctx, bx, 28, 150, wave(t, 50) * 6 * boneShake);
    bone(ctx, bx - 36, 28, 0.62, -0.5);
    text(ctx, String(day.bones), bx + 24, 30, 34, INK);
    if (day.combo > 1) {
      const s = 1 + quake * 0.2;
      at(ctx, g.w / 2 - 62, 92, s, s, 0.06, () => {
        star(ctx, -46, 0, 18, '#ffcf5c', t * 1.5);
        text(ctx, `${day.combo} 连击`, 12, 0, 30, '#fff1c9', { outline: '#b4553f', width: 8 });
      });
    }
  }

  function drawJar(ctx) {
    const j = jar(g);
    const dx = wave(t, 50) * 5 * boneShake;
    ell(ctx, j.x, j.y + 4, 36, 9, 'rgba(120,68,42,.22)');
    for (const [x, y, r] of [[-10, -62, 1.2], [8, -68, 1.75], [2, -56, 0.6]]) bone(ctx, j.x + x + dx, j.y + y, 0.6, r);
    box(ctx, j.x - 29 + dx, j.y - 52, 58, 54, 14, 'rgba(226,243,240,.82)', INK, 5);
    text(ctx, '骨头', j.x + dx, j.y - 25, 21, INK);
  }

  function drawCrow(ctx) {
    const { crow } = day;
    if (!crow) return;
    const u = crow.hit ? crow.from : crow.t / crow.dur;
    const p = crowAt(g, u);
    const away = crow.hit ? crow.t : 0;
    const flap = wave(t, crow.hit ? 40 : 17);
    const s = 1.12 * (1 - away * 0.35);
    if (!crow.hit) ell(ctx, p.x, p.y, 62 + wave(t, 8) * 4, 62 + wave(t, 8) * 4, 'rgba(255,240,170,.42)', '#fff6d8', 5);
    at(ctx, p.x + (p.right ? -1 : 1) * away * 420, p.y - away * 380, p.right ? s : -s, s, away * 7, () => {
      shape(ctx, [[-26, 4], [-58, -8], [-54, 6], [-62, 16], [-28, 16]], '#4b4358', INK, 5);
      ell(ctx, 0, 4, 34, 26, '#4b4358', INK, 5);
      ell(ctx, 27, -14, 21, 20, '#4b4358', INK, 5);
      shape(ctx, [[43, -20], [66, -9], [43, -3]], '#f7b04b', INK, 4.5);
      ell(ctx, 30, -17, 7.5, 8.5, '#ffffff');
      ell(ctx, 32, -16, 3.8, 4.6, '#2c2433');
      line(ctx, [[21, -28], [36, -25]], INK, 4.5);
      shape(ctx, [[-14, 2], [-34, -46 * flap, -8, -58 * flap], [12, -30 * flap, 14, 2]], '#655a76', INK, 5);
      if (crow.grabbed && !crow.hit) bone(ctx, 62, 6, 0.75, 0.3);
    });
  }

  const actionRect = () => ({ x: -g.w / 2 + 8, y: g.buttons, w: g.w - 16, h: 108 });

  function tapAct(act) {
    const result = day.tap(act);
    if (result === 'idle') return;
    anim.press[act] = 1;
    idle = 0;
    if (result === 'wrong') {
      const c = day.current();
      anim.shake[act] = 1;
      oops = 0.8;
      play('wrong');
      buzz();
      const { hint } = ACT[nextAct(c.order)] || ACT.serve;
      say(hint);
      const r = buttons.find((b) => b.act === act);
      if (r) fx.say(hint, clamp(r.x + r.w / 2, -g.w / 2 + 130, g.w / 2 - 130), r.y - 4, { size: 34, dur: 1.1, rise: 36 });
      return;
    }
    if (result === 'queued') play('tap');
    buzz();
  }

  return {
    get day() { return day; },
    get layout() { return g; },
    get fx() { return fx; },
    actionRect,
    setLayout(next) { g = next; buttons = feed ? [] : buttonRects(g); },
    open(next) { day = next; shown = day.income; speech = null; cheer = 0; oops = 0; idle = 0; fx.clear(); },
    // day 的事件都从这里进来
    emit(type, data) { if (day) react[type](data); },
    say,
    tick(dt) {
      t += dt;
      idle += dt;
      sloshV += (-slosh * 190 - sloshV * 7) * dt;
      slosh = clamp(slosh + sloshV * dt, -1, 1);
      cheer = Math.max(0, cheer - dt);
      oops = Math.max(0, oops - dt);
      quake = Math.max(0, quake - dt * 4);
      boneShake = Math.max(0, boneShake - dt * 2);
      wet += ((day.rain > 0 ? 1 : 0) - wet) * Math.min(1, dt * 3);
      if (speech && (speech.left -= dt) <= 0) speech = null;
      for (const key of Object.keys(anim.press)) anim.press[key] = Math.max(0, anim.press[key] - dt * 6);
      for (const key of Object.keys(anim.shake)) anim.shake[key] = Math.max(0, anim.shake[key] - dt * 3);
      day.tick(dt);
      fx.tick(dt);
    },
    drawWorld(ctx) {
      lights(ctx, g, t);
      const tail = drawTailCorner(ctx);
      skirt(ctx, g);
      drawSpeech(ctx);
      awning(ctx, g);
      sill(ctx, g);
      drawPaws(ctx, tail.x, g.sill - 14, g.tailScale, t, tail.busy);
      const order = [...day.customers].sort((a, b) => (a.state === 'wait') - (b.state === 'wait'));
      order.forEach((c) => drawCustomer(ctx, c));
      rainfall(ctx, g, t, wet);
      counter(ctx, g);
      // 天色只染街景，气泡、工作台和按钮保持清楚。
      if (!feed) daylight(ctx, g, progress(day.t));
      order.forEach((c) => (c.state === 'in' || c.state === 'wait' ? drawBubble : drawWord)(ctx, c));
    },
    drawWork(ctx) {
      const c = day.current();
      const order = c && c.order;
      if (!feed) drawJar(ctx);
      benchScene(ctx, g, order, t, slosh, c ? slotX(c) : 0);
      drawTrack(ctx, g, order, t);
      const want = order && nextAct(order);
      if (feed) {
        drawActionButton(ctx, actionRect(), order, want, t, Math.max(0, ...Object.values(anim.press)));
        drawPurse(ctx);
      } else {
        drawButtons(ctx, g, buttons, order, guided() ? want : null, t, anim);
        drawHud(ctx);
      }
      drawCrow(ctx);
    },
    drawFx(ctx) { fx.draw(ctx); },
    // 返回是否点中了东西
    tap(p) {
      fx.ring(p.x, p.y);
      if (day.crow && !day.crow.hit) {
        const c = crowAt(g, day.crow.t / day.crow.dur);
        if (Math.hypot(p.x - c.x, p.y - c.y) < 88) return day.shoo();
      }
      for (const c of day.waiting()) {
        const w = g.w / 3;
        if (!inside(p, { x: slotX(c) - w / 2, y: g.bubble - 8, w, h: g.counter - g.bubble })) continue;
        if (day.select(c.id)) { play('tap'); buzz(); sloshV += 3; say(`先做${MENU[c.order.drink].name}！`, 1.3); }
        return true;
      }
      if (feed) {
        const c = day.current();
        const area = { x: -g.w / 2, y: g.counter, w: g.w, h: g.buttons + 108 - g.counter };
        if (!c || !nextAct(c.order) || !inside(p, area)) return false;
        tapAct(nextAct(c.order));
        return true;
      }
      const hit = buttons.find((r) => inside(p, r, 5));
      if (hit) tapAct(hit.act);
      return Boolean(hit);
    },
  };
}
