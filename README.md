# 尾巴咖啡车 🐾

抖音小站解压出餐小游戏。小动物在咖啡车前排队，你亲手萃取、打奶泡、
倒奶、盖盖、贴爪印，递出去收金币。店长尾巴是一只白毛棕耳、
红琥珀眼的小狗，穿着围裙在车窗后面陪你。

![Feed、下雨天出餐、收摊结算](docs/preview.jpg)

## 怎么玩

- Feed：点大按钮（或直接点工作台）一步步做完一杯，递出收金币。
  点别的客人可以换单。点「帮尾巴出餐」进详情，做到一半的那杯会跟过去。
- 详情：一天从 11:00 到 18:00，实际 95 秒。看客人头顶的气泡做咖啡，
  绿条是耐心，变红了就先救他。

| 饮品 | 售价 | 步骤 |
|---|---|---|
| 美式 | 15 | 萃取 → 盖盖 → 贴爪印 → 递出 |
| 拿铁 | 20 | 萃取 → 打奶泡 → 倒奶 → 盖盖 → 贴爪印 → 递出 |
| 加浓拿铁 | 24 | 萃取 ×2 → 打奶泡 → 倒奶 → 盖盖 → 贴爪印 → 递出 |
| 热可可 | 18 | 打奶泡 → 倒奶 → 盖盖 → 贴爪印 → 递出 |

- 做得快、连击高，小费就多。客人等不及走掉，连击清零。
- 制作中可以先点好下一步，做完会自动接上。点错不扣分，尾巴会提醒你。
- 乌鸦会来偷骨头，点它赶走。下太阳雨时客人在棚下躲雨，耐心掉得慢一半。
- 收入 420 得 S，300 得 A，190 得 B。最好成绩存在抖音云档里。
- 备注（少糖、去冰、多奶泡、加一份骨头）目前是点单信息和杯子外观，
  不增加步骤。

## 现在到哪一步了

官方 CLI 1.3.1 已通过：`check` errors 为空，`pack` 出 ZIP（约 512 KB），
无头模拟器自检（1 倍和 2 倍像素比）做完 Feed 一单、进详情、返回再进，
详情冷启动也正常。

自测脚本已通过（本机 Chromium + 模拟宿主，`npm run playtest`）：Feed 做完一单、
详情一整天到结算再重开、切后台、断网、三种机型的安全区、每步都有声音。

还没验证，投稿前必须补：

- [ ] 真机（抖音 41.6.0 以上）扫码：帧率、声音、振动、安全区、切后台。

## 发布流程

安装 CLI 见[官方指南](https://creator.douyin.com/doubridge/interact_bridge_cli/install.md)。

```sh
douyin-interact-bridge-cli login
douyin-interact-bridge-cli check project --json
douyin-interact-bridge-cli pack project --out tail-coffee-truck.zip
douyin-interact-bridge-cli preview project
douyin-interact-bridge-cli preview project --scene detail
```

官方无头自检（用例在 `tools/selftest-actions.json`）：

```sh
douyin-interact-bridge-cli preview tail-coffee-truck.zip --json --no-open \
  --port 0 --selftest-browser auto --actions tools/selftest-actions.json
```

`check` 剩 3 条警告，都不挡打包：振动在模拟器里是空实现；
两条是画布对象跨函数传递，静态分析跟不到。

每个作品只能投稿一次，真机验完再投。

## 给维护者

纯 Canvas 2D，没有框架和构建步骤，画面全部用代码画。

```text
project/            小站工程，check / pack 的对象
  main.js           画布、安全区、生命周期、首屏就绪、主循环
  scenes/feed.js    Feed：只认独立单击，外加详情入口
  scenes/detail.js  详情：开摊、结算、再来一天
  src/rules.js      所有数字：菜单、耐心、间隔、小费、评级
  src/day.js        一天的模拟，不碰画布和声音，可单测
  src/shop.js       把模拟里发生的事变成画面、声音和点按
  src/stage.js      两页布局、安全区计算、背景
  src/bench.js      咖啡机、杯子、奶泡壶、按钮
  src/animals.js    八位客人      src/tail.js  尾巴
  src/fx.js         粒子和飘字    src/sound.js 声音和振动
  src/archive.js    云档          src/draw.js  画图小工具
tools/              字体、音频、数值、自测脚本
tests/              规则单测
```

- 调数值：改 `src/rules.js`，跑 `npm test` 和 `npm run balance`
  （不同手速的机器人各开 200 天，看评级分布）。
- 改文案：字体是按源码用字裁的，改完要重跑 `tools/build_font.py`，
  否则新字会缺。
- 改声音：平台禁止运行时合成，改 `tools/build_audio.py` 后重新生成 MP3。
- 完整自测：`npm i --no-save playwright-core && npm run playtest`。
- 平台限制：别用 `clip`、`filter`、高级混合模式、`shadowBlur`、
  WebP、WOFF2、外链。
- `douyin-interact-bridge-sdk.js` 取自官方 CLI 1.3.1，不要手改，
  `check` 时会换成 CLI 自带的版本。
- 字体是 Resource Han Rounded（SIL OFL 1.1，许可证在 `project/fonts/`），
  音效和音乐是本仓库原创合成。

体验规格见 [GAME-SPEC.md](GAME-SPEC.md)，平台要点见
[DOUYIN-XIAOZHAN.md](DOUYIN-XIAOZHAN.md)，
用 OpenHands 迭代的 prompt 见 [OPENHANDS_PROMPT.md](OPENHANDS_PROMPT.md)。
仓库是公开的，只放非敏感内容。

## 路线图

- [ ] 第一单：玩法和官方 check / pack 已完成，等真机验收
- [ ] 更多事件：流浪猫讨骨头、熟客隐藏菜单（太阳雨已做）
- [ ] 升级：双头萃取机、自动打奶泡、帮手、更大的车
- [ ] 多地点：桥下酒馆、公园、兽聚
- [ ] 成就爪印、每日最佳顾客
