// 排行榜：一轮结束提交一次总收入，打开面板时才读榜，不轮询。
import { CARDS } from '../project/src/rogue.js';

const BOARD = 1;
const LIMIT = 50;
const LIMITED = 307044;
const WAITS = [3000, 9000];
const TABS = [['all', '总榜'], ['week', '本周']];
const WHY = {
  not_logged_in: '登录 B 站后才能上榜',
  user_denied: '没同意授权，这次没上榜',
  unsupported: '这里连不上排行榜，请在 B 站里打开',
};

const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });
const reason = (error) => WHY[error.type] || (error.code === LIMITED ? '排行榜太挤了，过一会儿再试' : '排行榜没连上，过一会儿再试');
const offline = () => Object.assign(new Error('没有 Toy SDK'), { type: 'unsupported' });

function make(tag, name, str = '') {
  const node = document.createElement(tag);
  node.className = name;
  node.textContent = str;
  return node;
}

function row({ rank, nickname, avatar, score, scoreNote }) {
  const node = make('li', `row top${rank}`);
  const face = make('span', 'face');
  if (avatar) {
    const img = document.createElement('img');
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => img.remove();
    img.src = avatar;
    face.append(img);
  }
  const who = make('span', 'who');
  who.append(make('b', '', nickname), make('small', '', scoreNote));
  node.append(make('span', 'rank', String(rank)), face, who, make('span', 'score', String(score)));
  return node;
}

export function createBoard(toy) {
  const cache = {};
  let pending = null;
  let state = '';
  let tab = 'all';
  let sending = false;

  const panel = make('div', 'board');
  const card = make('div', 'card');
  const tabs = make('div', 'tabs');
  const list = make('ol', 'list');
  const mine = make('div', 'mine');
  const send = make('button', 'send');
  const again = make('button', 'again', '刷新');
  const close = make('button', 'close', '×');
  close.setAttribute('aria-label', '关闭排行榜');
  const buttons = TABS.map(([key, name]) => {
    const button = make('button', 'tab', name);
    button.onclick = () => { tab = key; show(); };
    tabs.append(button);
    return button;
  });
  card.append(make('h2', '', '排行榜'), close, tabs, list, mine, send, again);
  panel.append(card);
  document.body.append(panel);
  close.onclick = () => panel.classList.remove('open');
  panel.onclick = (event) => { if (event.target === panel) close.onclick(); };
  again.onclick = () => { delete cache[tab]; show(); };
  send.onclick = async () => { await push(); show(); };

  // 只有限流才自动重试，隔得越来越久；别的原因留给玩家自己点。
  async function push() {
    if (sending || !pending) return;
    sending = true;
    state = '成绩上传中…';
    for (let i = 0; pending; i++) {
      const job = pending;
      try {
        if (!toy) throw offline();
        const { score } = await toy.submitScore({ board: BOARD, score: job.score, scoreNote: job.scoreNote });
        for (const key of Object.keys(cache)) delete cache[key];
        state = `已上榜，你的最高分 ${score}`;
        if (pending === job) pending = null;
      } catch (error) {
        state = reason(error);
        if (error.code !== LIMITED || i >= WAITS.length) break;
        await sleep(WAITS[i]);
      }
    }
    sending = false;
  }

  async function fetchTab(period) {
    if (!toy) throw offline();
    const query = { board: BOARD, period, limit: LIMIT, withScoreNote: true };
    const info = await toy.getRankInfo(query).catch(async (error) => {
      // 旧版宿主没有参与人数。
      if (error.type !== 'unsupported') throw error;
      return { list: await toy.getRankList(query), total: 0 };
    });
    const me = await toy.getMyRank({ board: BOARD, period }).catch((error) => ({ error }));
    return { ...info, me };
  }

  function drawMine({ me, total }) {
    const people = total ? `，共 ${total} 人` : '';
    if (me.error) mine.textContent = reason(me.error);
    else mine.textContent = me.ranked ? `我：第 ${me.rank} 名，${me.score} 分${people}` : `我还没上榜${people}`;
  }

  async function show() {
    const want = tab;
    buttons.forEach((button, i) => button.classList.toggle('on', TABS[i][0] === want));
    send.hidden = !pending;
    if (pending) send.textContent = `上传这次的 ${pending.score} 分`;
    mine.textContent = '';
    if (!cache[want]) {
      list.replaceChildren(make('li', 'tip', '读取中…'));
      try {
        cache[want] = await fetchTab(want);
      } catch (error) {
        if (want === tab) list.replaceChildren(make('li', 'tip', reason(error)));
        return;
      }
      if (want !== tab) return;
    }
    const data = cache[want];
    list.replaceChildren(...(data.list.length ? data.list.map(row) : [make('li', 'tip', '还没有人上榜，第一名等你')]));
    drawMine(data);
  }

  return {
    status: () => state,
    submit({ score, round, cards }) {
      if (score <= 0) { state = ''; return; }
      if (!pending || score > pending.score) pending = { score, scoreNote: [`第 ${round} 局`, ...cards.map((key) => CARDS[key].name)].join(' · ') };
      push();
    },
    open() { panel.classList.add('open'); show(); },
  };
}
