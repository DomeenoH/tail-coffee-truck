# 尾巴咖啡车

狂搓出餐游戏，抖音小站和 B 站 Toy 各一版。先搓料，再开门，过关挑强化，一轮六局；打烊拿骨头买永久升级。

![主菜单、备料、夜市出餐、选强化](docs/preview.jpg)

## 怎么玩

从主菜单开张：

1. 备料：看预告，连点或来回搓两台机器，12 秒内攒料。
2. 出餐：点饮品做一杯，点杯子递给最急的客人。
3. 结算：过关挑一张强化卡，直接开下一局。有些卡两张能凑成组合。

第 2 局起会变天气，规则跟着变。打烊后用骨头买永久升级，通关能解锁更高难度。

一局最多气跑 2 位，超了就从第 1 局重来。第 6 局有大胃王。
偶尔会来有名字的熟客：时闲、星遂、雪碧澄、瑞凛。瑞凛怕生，多见几次就熟了。
Feed 里跟着大按钮一下一下点，就能做完一杯。

## 目录

```text
project/            小站工程，打包的就是它
  main.js           画布、安全区、生命周期、首屏就绪
  scenes/           Feed 和详情
  src/platform.js   抖音的宿主能力；B 站版换成 bili/platform.js
  src/rules.js      基础玩法数字，调手感改这里
  src/rogue.js      强化卡、组合、天气、永久升级、难度
  src/menu.js       主菜单、升级页、图鉴；glyphs.js 画图标
  src/ambient.js    天气、飞鸟、热气，和乱点时的小回应
  src/day.js        一局三段的模拟，不碰画面
  src/shop.js       把发生的事变成画面、声音和震动
  src/bench.js      台面和点按区域
  src/npcs.js       四位特殊客人：台词、偏好、出现概率
  src/guests.js     顾客和名字牌怎么画；没图时用 animals.js 顶上
  src/art.js        图片加载和九宫格；frames.js 是生成的，不要手改
  src/entrance.js   特殊客人登场；drive.js 是换局的小车转场
  src/panels.js     预告板、选卡、打烊和通关
  src/session.js    一轮的进度；archive.js 存云档
bili/               B 站版：平台层、排行榜、页面
assets/cover/       两个平台的封面，不进包
assets/art/         官方原图，不进包
assets/art/gen/     换图用的 prompt（PROMPTS.md）和生成的原图，不进包
tools/              生成立绘、字体、音频，数值试跑，自测
tests/              规则单测
```

## 改完之后

```sh
npm test                                  # 规则单测
node tools/balance.mjs 300 0.5 2          # 试跑：轮数、升级比例、难度
npm i --no-save playwright-core && npm run playtest
npm run playtest -- --six                 # 零存档连打六局，重开后检查通关奖励
python3 tools/build_art.py                # 换了 assets/art 里的图
python3 tools/build_font.py <字体.ttf>    # 改了文案，不跑会缺字
python3 tools/build_audio.py              # 改了声音
node tools/build_cover.mjs <字体.ttf>     # 改了封面
```

```sh
douyin-interact-bridge-cli check project --json
mkdir -p dist
douyin-interact-bridge-cli pack project --out dist/tail-coffee-truck.zip
douyin-interact-bridge-cli preview dist/tail-coffee-truck.zip --json --no-open \
  --port 0 --selftest-browser auto --dpr both --actions tools/selftest-actions.json \
  --evidence dist/preview-feed >dist/preview.json 2>dist/preview.log
douyin-interact-bridge-cli preview dist/tail-coffee-truck.zip --json --no-open \
  --port 0 --selftest-browser auto --dpr both --scene detail \
  --evidence dist/preview-detail >dist/detail.json 2>dist/detail.log
node tools/verify_preview.mjs dist/preview.json dist/preview.log dist/detail.json
```

CLI 1.3.1 的自检会快速点按。Feed 用例在同一个大按钮内交替落点，避免宿主把两下判成双击。开张后等车幕打开再点机器。

核对脚本分别检查两档像素比的 12 步操作和播放请求，确认第七下触发收款，进入详情后首次萃取成功。它还会核对日志时间、画面对比和详情冷启动报告的构建来源。只跑 Feed 时可省略最后一个参数。CLI 升级若改变日志格式，需要重新核对。真机声音和振动仍要扫码体验。

每个作品只能投稿一次，真机验完再投。

## B 站版

```sh
npm i --no-save esbuild playwright-core
node tools/build_bili.mjs                 # 出 dist/tail-coffee-truck-bili.zip
node tools/playtest_bili.mjs              # 用模拟的 Toy SDK 自测
```

在 [Toy 发布平台](https://www.bilibili.com/toy/publish) 上传 ZIP，封面用 `assets/cover/bili.png`。
要先有发布权限；提交就会进审核，页面地址发布后不能改。
排行榜只有在 B 站里打开才连得上，平台预览页不能写成绩。

## 还没做

- B 站真实环境：登录、授权弹窗、排行榜和云存储只用模拟的 SDK 测过。
- 真机验收：手感、帧率、声音、振动、发热。
- Live2D 没接：包里是自定义的 `rig.json`，要另写播放器，现在用官方立绘。

## 版权

尾巴形象和美术归多米诺所有，保留所有权利。
字体 Resource Han Rounded 用 SIL OFL 1.1，许可在 `project/fonts/`。
