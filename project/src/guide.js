// 指示只读取当前局势，不能替玩家做杯、递杯或倒掉。
import { MENU } from './rules.js';

const ingredient = { coffee: '咖啡', milk: '奶泡' };
function instruction(target) {
  if (target.clear) return '满了，点多余的杯子';
  if (target.act === 'serve') return '点亮起的杯子递出';
  if (target.act === 'make') return `照订单点${MENU[target.kind].name}`;
  return `连点或搓出${ingredient[target.station]}`;
}

export function guide(day) {
  if (day.served || day.over || day.ending) return null;
  const target = day.hint();
  // 学过的机器不再指，只报还缺的数量。全部备齐就收起。
  if (day.phase === 'prep' && target && day.prepared[target.station]) {
    const s = target.station;
    return { str: `${ingredient[s]}还差${day.forecast.need[s] - day.stock[s]}份` };
  }
  return target ? { target, str: instruction(target) } : null;
}

export function recovery(day, { why, station, at }) {
  if (why === 'lack') return { str: `缺${ingredient[station]}，搓这里补`, target: { act: 'pump', station }, left: 1.6 };
  if (why === 'nobody') return { str: '没人要，再点这杯倒掉', target: { act: 'serve', at }, cup: day.tray[at], left: 1.5 };
  const target = day.hint() || { act: 'serve', at: 0, clear: true };
  return { str: target.clear ? instruction(target) : '满了，先递亮起的杯子', target, left: 1.6 };
}
