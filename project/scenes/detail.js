// 详情：主菜单 → 一局三段（备料、出餐、结算选卡）连打六局 → 打烊，回去买升级再来。
import { COLORS, surface, title } from '../src/skin.js';
import { hasArt, loadNpc } from '../src/art.js';
import { createDay } from '../src/day.js';
import { INK, at, backOut, clamp, text } from '../src/draw.js';
import { drawClose, drawDrive } from '../src/drive.js';
import { glyph } from '../src/glyphs.js';
import { backRect, buyRect, dexRects, drawDex, drawMenu, drawUpgrades, menuRects, upRects } from '../src/menu.js';
import { rollNpc } from '../src/npcs.js';
import { cardRects, drawEnd, drawPick, endRects, homeRect, rerollRect } from '../src/panels.js';
import { COMBOS, EVENTS, UPGRADES, combosOf, priceOf, statsFor } from '../src/rogue.js';
import { buyUpgrade, meet, pickCard, reroll, session, settle, startRun, takeFeedGift } from '../src/session.js';
import { createShop, inside } from '../src/shop.js';
import { buzz, play, tempo } from '../src/sound.js';

const OPENING = 1.5;
// 有天气或新组合要看清，多停一会儿；动手就消失。
const READING = 2.8;
// 结算刚弹出时手还在狂点，先锁一会儿，免得误选。
const LOCK = 1.2;
// 选完先看清选中的卡，再合幕、换局、小车开过去。整段不到一秒。
const PICK = 0.18;
const CLOSE = 0.2;
const DRIVE = 0.62;
// 幕布还盖着机器时的点按不算，免得没看见就开始计时。
const BLIND = 0.3;
// 来回搓：手指每划过这么远算一下，且有最快频率，不比连点占便宜。
const RUB = { far: 55, gap: 0.11 };

export function createScene(app) {
  const shop = createShop('detail');
  session.shop = shop;
  const rubs = new Map();
  const press = {};
  // menu、up（升级）、dex（图鉴）、play、pick（选卡）、end（打烊）
  let phase = 'menu';
  let report = null;
  let picked = null;
  let chosen = 'grinder';
  let looking = 'quick';
  let hard = null;
  let combo = null;
  // 合幕之后做什么。
  let after = null;
  let leaving = 0;
  let drive = DRIVE;
  let age = 0;
  let t = 0;
  let bump = 0;
  let loads = 0;

  const save = () => session.save;
  const level = () => Math.min(hard === null ? save().hard : hard, save().hard);
  const canBuy = () => Object.keys(UPGRADES).some((key) => { const price = priceOf(save().up, key); return price !== null && price <= save().bones; });
  const turn = (next) => { phase = next; age = 0; };
  const leave = (action) => { after = action; leaving = 0.001; };

  function newDay(show = true) {
    const { run, met, up } = save();
    const npc = rollNpc(Math.random, met, statsFor(run.cards).vip);
    if (npc) loadNpc(npc.id);
    const day = createDay({ n: run.round, cards: run.cards, stock: run.stock, up, event: run.event, hard: run.hard, npc, npcReady: (id) => hasArt(`npc-${id}`), emit });
    session.detailDay = day;
    loads = session.loads;
    turn(run.offer ? 'pick' : 'play');
    report = null;
    picked = null;
    drive = show ? 0 : DRIVE;
    if (show) play('engine');
    rubs.clear();
    const first = run.round === 1 && !save().best.round && !save().best.score;
    shop.open(day, run.event || combo ? READING * 0.92 : OPENING * 0.75, first);
  }

  function toMenu(page = 'menu') {
    session.detailDay = null;
    shop.close();
    tempo('bgm');
    drive = 0;
    play('engine');
    turn(page);
  }

  function emit(type, data) {
    shop.emit(type, data);
    if (type === 'arrive' && data.npc) { meet(data.npc.id); app.writeSave(); }
    if (type !== 'over') return;
    report = settle(session.detailDay);
    app.writeSave();
    turn(report.kind === 'next' ? 'pick' : 'end');
    if (report.unlocked) hard = null;
    if (app.board && phase === 'end') app.board.submit(report);
    rubs.clear();
    shop.fx.clear();
    play(report.kind === 'lose' ? 'sad' : 'done');
    if (report.kind === 'win' || (phase === 'end' && report.record)) shop.fx.confetti(shop.layout);
  }

  // 一行提示：图标、名字、效果。
  function drawNote(ctx, y, key, name, str, color) {
    at(ctx, 0, y, 1, 1, 0, () => {
      surface(ctx, -262, -52, 524, 104, 30, { top: COLORS.darkTop, bottom: COLORS.darkBottom, shine: false });
      glyph(ctx, key, -208, 0, 84);
      text(ctx, name, -152, -20, 44, color, { align: 'left', outline: INK, width: 11 });
      text(ctx, str, -152, 26, 32, '#fffdf6', { align: 'left', outline: INK, width: 9, max: 400 });
    });
  }

  function drawOpening(ctx) {
    const { day } = shop;
    const k = day.started ? 1 : age / (day.event || combo ? READING : OPENING);
    const s = backOut(clamp(k * 6)) * (1 - clamp((k - 0.86) * 8));
    if (s <= 0) return;
    at(ctx, 0, 460, s, s, 0, () => {
      title(ctx, `第 ${day.n} 局`, 0, -92, 92, { width: 18 });
      if (day.event) drawNote(ctx, 14, day.event, EVENTS[day.event].name, EVENTS[day.event].text, '#9fe0ff');
      if (combo) drawNote(ctx, day.event ? 128 : 14, COMBOS[combo].need[1], COMBOS[combo].name, COMBOS[combo].text, '#ff9fb8');
    });
  }

  function choose(p) {
    if (picked || age < LOCK) return;
    const { run } = save();
    if (run.rolls && inside(p, rerollRect)) {
      reroll();
      press.reroll = 1;
      age = 0.3;
      play('ring');
      app.writeSave();
      return;
    }
    const card = cardRects(run.offer).find((r) => inside(p, r));
    if (!card) return;
    picked = card.key;
    age = LOCK;
    const had = combosOf(run.cards);
    combo = combosOf([...run.cards, picked]).find((key) => !had.includes(key)) || null;
    play(combo ? 'fever' : 'buy');
    buzz();
    shop.fx.sparks(0, card.y + card.h / 2, '#ffe37a', combo ? 26 : 14);
    if (combo) shop.fx.confetti(shop.layout);
  }

  function start(level_) {
    startRun(level_);
    combo = null;
    app.writeSave();
    newDay();
  }

  function tapMenu(p) {
    const hit = menuRects(save(), app.board).find((r) => inside(p, r));
    if (!hit) { shop.poke(p); return; }
    press[hit.act] = 1;
    play('tap');
    buzz();
    if (hit.act === 'start') { play('ring'); leave(() => { if (save().run.on) newDay(); else start(level()); }); }
    if (hit.act === 'up' || hit.act === 'dex') turn(hit.act);
    if (hit.act === 'board') app.board.open();
    if (hit.act === 'easier') hard = Math.max(0, level() - 1);
    if (hit.act === 'harder') hard = Math.min(save().hard, level() + 1);
  }

  function tapPage(p) {
    if (inside(p, backRect)) { play('tap'); turn('menu'); return; }
    const hit = (phase === 'up' ? upRects() : dexRects()).find((r) => inside(p, r));
    if (hit) {
      play('tap');
      if (phase === 'up') chosen = hit.key; else looking = hit.key;
      return;
    }
    if (phase !== 'up' || priceOf(save().up, chosen) === null || !inside(p, buyRect)) return;
    press.buy = 1;
    if (!buyUpgrade(chosen)) { play('wrong'); buzz(); return; }
    const r = upRects().find((u) => u.key === chosen);
    play('buy');
    buzz();
    bump = 1;
    press[`bought-${chosen}`] = 1;
    shop.fx.sparks(r.x + r.w / 2, r.y + 60, '#ffe37a', 16);
    shop.fx.hearts(r.x + r.w / 2, r.y + 20);
    if (priceOf(save().up, chosen) === null) { play('star'); shop.fx.confetti(shop.layout); }
    app.writeSave();
  }

  return {
    shop,
    get phase() { return phase; },
    mount() {
      const day = session.detailDay;
      if (day && day.started) return;
      if (takeFeedGift() && day) newDay(false);
    },
    unmount() { rubs.clear(); },
    tick(dt) {
      t += dt;
      age += dt;
      bump = Math.max(0, bump - dt * 4);
      for (const key of Object.keys(press)) press[key] = Math.max(0, press[key] - dt * 6);
      // 云档晚到、这一局还没动手，就按存档重新开。
      if (phase === 'play' && loads !== session.loads && !shop.day.started) newDay(false);
      drive = Math.min(DRIVE, drive + dt);
      if (picked && !leaving && age > LOCK + PICK) leave(() => { pickCard(picked); app.writeSave(); newDay(); });
      if (leaving && (leaving += dt) > CLOSE) { leaving = 0; after(); }
      shop.tick(dt);
    },
    draw(ctx) {
      const { layout: g, day } = shop;
      const data = save();
      if (day) shop.draw(ctx); else shop.drawIdle(ctx);
      const view = { save: data, board: app.board, t, age, press, bump };
      if (phase === 'menu') drawMenu(ctx, g, { ...view, hard: level(), canBuy: canBuy() });
      if (phase === 'up') drawUpgrades(ctx, g, { ...view, picked: chosen });
      if (phase === 'dex') drawDex(ctx, g, { ...view, picked: looking });
      if (phase === 'pick') drawPick(ctx, g, { day, run: data.run, report, age, t, picked, first: !data.seen.length, pressed: press.reroll || 0 });
      if (phase === 'end') drawEnd(ctx, g, { report, best: data.best, age, t, pressed: press.next || 0, ready: age > LOCK, board: app.board });
      shop.drawFx(ctx);
      if (leaving) drawClose(ctx, g, clamp(leaving / CLOSE));
      else drawDrive(ctx, g, drive / DRIVE, t);
      if (phase === 'play') drawOpening(ctx);
    },
    pointer(type, p, event) {
      const id = event.pointerId;
      if (type === 'pointermove') {
        const rub = rubs.get(id);
        if (!rub) return;
        rub.far += Math.hypot(p.x - rub.x, p.y - rub.y);
        rub.x = p.x;
        rub.y = p.y;
        if (rub.far < RUB.far || t - rub.at < RUB.gap) return;
        rub.far = 0;
        rub.at = t;
        shop.rub(p);
        return;
      }
      if (type !== 'pointerdown') { rubs.delete(id); return; }
      if (!app.canTap(event) || leaving || drive < BLIND) return;
      if (phase === 'menu') tapMenu(p);
      else if (phase === 'up' || phase === 'dex') tapPage(p);
      else if (phase === 'play') {
        // 还没动手时，点左上角回主菜单，这一轮留着。
        if (!shop.day.started && inside(p, homeRect)) { play('tap'); leave(toMenu); return; }
        if (shop.onMachine(p)) rubs.set(id, { x: p.x, y: p.y, far: 0, at: t });
        shop.tap(p);
      } else if (phase === 'pick') choose(p);
      else if (age > LOCK) {
        if (inside(p, endRects.next)) { play('tap'); press.next = 1; const again = report.hard; leave(() => start(again)); }
        else if (inside(p, endRects.up)) { play('tap'); leave(() => toMenu('up')); }
      }
    },
  };
}
