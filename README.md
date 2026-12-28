# 尾巴咖啡车

抖音小站里的狂搓出餐游戏。先搓料，再开门，过关挑强化，一轮六局。

![备料、出餐、大胃王、选强化](docs/preview.jpg)

## 怎么玩

1. 备料：看预告，连点或来回搓两台机器，12 秒内攒料。
2. 出餐：点饮品做一杯，点杯子递给最急的客人。
3. 结算：过关挑一张强化卡，直接开下一局。

一局最多气跑 2 位，超了就从第 1 局重来。第 6 局有大胃王。
偶尔会来有名字的熟客：时闲、星遂、雪碧澄、瑞凛。瑞凛怕生，多见几次就熟了。
Feed 里跟着大按钮一下一下点，就能做完一杯。

## 目录

```text
project/            小站工程，打包的就是它
  main.js           画布、安全区、生命周期、首屏就绪
  scenes/           Feed 和详情
  src/rules.js      所有玩法数字，调手感改这里
  src/day.js        一局三段的模拟，不碰画面
  src/shop.js       把发生的事变成画面、声音和震动
  src/bench.js      台面和点按区域
  src/npcs.js       四位特殊客人：台词、偏好、出现概率
  src/guests.js     顾客和名字牌怎么画；没图时用 animals.js 顶上
  src/art.js        图片加载和九宫格；frames.js 是生成的，不要手改
  src/panels.js     预告板、选卡、打烊和通关
  src/session.js    一轮的进度；archive.js 存云档
assets/art/         官方原图，不进包
assets/art/gen/     换图用的 prompt（PROMPTS.md）和生成的原图，不进包
tools/              生成立绘、字体、音频，数值试跑，自测
tests/              规则单测
```

## 改完之后

```sh
npm test                                  # 规则单测
node tools/balance.mjs                    # 三种手速各打很多轮
npm i --no-save playwright-core && npm run playtest
python3 tools/build_art.py                # 换了 assets/art 里的图
python3 tools/build_font.py <字体.ttf>    # 改了文案，不跑会缺字
python3 tools/build_audio.py              # 改了声音
```

```sh
douyin-interact-bridge-cli check project --json
douyin-interact-bridge-cli pack project --out tail-coffee-truck.zip
douyin-interact-bridge-cli preview tail-coffee-truck.zip --json --no-open \
  --port 0 --selftest-browser auto --actions tools/selftest-actions.json
```

每个作品只能投稿一次，真机验完再投。

## 还没做

- 真机验收：手感、帧率、声音、振动、发热。
- Live2D 没接：包里是自定义的 `rig.json`，要另写播放器，现在用官方立绘。

## 版权

尾巴形象和美术归多米诺所有，保留所有权利。
字体 Resource Han Rounded 用 SIL OFL 1.1，许可在 `project/fonts/`。
