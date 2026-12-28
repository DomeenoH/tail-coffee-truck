// 四位特殊客人：群友的真实人设，不和随机顾客混着抽。
// 星遂、雪碧澄的投稿没有文字设定，所以台词只写普通顾客会说的话，不要补身世和性格。
// chance：每局有多大可能来一位，最多一位。familiar：瑞凛第几次见面起算混熟。
export const NPC = { chance: 0.5, familiar: 3 };

export const NPCS = {
  shixian: {
    name: '时闲', weight: 1, tag: '咖啡当水喝', love: ['strong', 'americano'], cups: 2,
    hello: ['今天第 24 杯', '晚饭？喝咖啡'], praise: ['续上了！', '当水喝正好'], urge: ['咖啡要断了！'], grumble: ['换一家续杯'],
  },
  xingsui: {
    name: '星遂', weight: 1,
    hello: ['你好，点单'], praise: ['谢谢，好喝', '味道不错'], urge: ['请快一点！'], grumble: ['来不及了'],
  },
  xuebicheng: {
    name: '雪碧澄', weight: 1,
    hello: ['老板，来一份'], praise: ['收到，辛苦啦', '下次还点这个'], urge: ['我的好了吗？'], grumble: ['先不要了'],
  },
  ruilin: {
    name: '瑞凛', weight: 2, tag: '有点怕生', shy: true,
    hello: ['那、那个……', '我、我想点单'], praise: ['谢、谢谢……'], urge: ['还、还没好吗'], grumble: ['打、打扰了……'],
    familiar: {
      tag: '熟客', shy: false, warm: true,
      hello: ['我又来啦！', '今天也加油呀'], praise: ['太好喝啦！', '我帮你喊人来！'], urge: ['要帮忙吗！'], grumble: ['下次再聊呀！'],
    },
  },
};

// 第 visit 次见面时的样子。
export function npcAt(id, visit) {
  const { familiar, ...base } = NPCS[id];
  return { id, ...base, ...(familiar && visit >= NPC.familiar ? familiar : {}) };
}

// 这一局谁来，按 weight 抽。返回 null 就是没有。met 是见过几次。
export function rollNpc(rand, met, sure = false) {
  if (!sure && rand() >= NPC.chance) return null;
  const pool = Object.keys(NPCS).flatMap((id) => Array(NPCS[id].weight).fill(id));
  const id = pool[Math.floor(rand() * pool.length)];
  return npcAt(id, (met[id] || 0) + 1);
}
