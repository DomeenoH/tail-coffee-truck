// 两个场景共享的进度：模块只执行一次，切页不会丢。
export const session = { feedDay: null, detailDay: null, best: 0 };

// Feed 里做到一半的那单，进详情后接着做。
export function takeFeedOrder() {
  return session.feedDay ? session.feedDay.handOver() : null;
}
