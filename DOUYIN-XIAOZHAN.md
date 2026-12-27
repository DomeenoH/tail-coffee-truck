# 抖音小站平台规范要点

这是平台事实，不是设计参考。来源：本机已验通的三个小站项目
（洗车 3D 探针、模拟经营、WebGL 探针，均为 check/pack 0 错误、
真机出画验通）、douyin-interact-bridge-cli 1.3.1 本机实测、
抖音小站官方门户公开信息。官方完整文档以
creator.douyin.com/doubridge 为准；与本文冲突时以官方和 CLI
实际校验结果为准。

## 形态：Feed + 详情两页

- 作品在抖音推荐流（Feed）里直接能点着玩，点入口进详情页
  玩完整版。两页是同一个工程的两个场景。
- Feed 首屏只有独立单击：上下滑是切视频、双击是点赞、
  长按是菜单。所以 Feed 禁拖动、禁长按、禁弹窗、禁规则说明，
  打开约半秒内就要有能点的东西，点一下立刻有反馈。
- 复杂手势（拖动、长按、连点节奏）全部放详情页。
- 详情入口可以自绘（主题文案，如「帮尾巴出餐」），
  也可以用宿主主按钮，由 openplay.json 决定。

## 工程结构（平台必需的最小骨架）

```text
project/
  index.html                      入口页
  openplay.json                   小站配置
  douyin-interact-bridge-sdk.js   官方 bridge SDK（包内文件）
  main.js                         入口脚本（module）
  scenes/
    feed.js                       Feed 场景
    detail.js                     详情场景（detail 分包）
  fonts/                          子集字体等包内资源
```

- `openplay.json` 实测字段：
  `{"detailEntry": "scenes/detail.js", "orientation": "portrait",
  "feedOrientation": "portrait", "customDetailEntryButton": true}`。
  detailEntry 让 CLI 把详情场景打进 detail 分包，Feed 首屏
  上报后预加载，冷启动进详情直接加载。
- `index.html` 要点：viewport 含 `viewport-fit=cover`、
  `user-scalable=no`；`<meta name="openplay-orientation"
  content="portrait">`；先引 bridge SDK，再以 module 引 main.js。
- 容器里 DOM 没有布局（getBoundingClientRect 不可用），
  画面靠 Canvas 渲染；具体用 Canvas 2D、Three.js、LayaAir、
  Cocos 都行，CLI template 四种引擎都支持，选型自由。
- 资源全部放包内，不引用外链：断网不裂图、不白屏。
  中文字体用子集 TTF 放 fonts/，经 dy.loadFont 加载。

## Bridge API（全局 dy，SDK 提供）

- `dy.deferFeedReady()`：返回 ready 回调，首个场景画好后调用
  上报首屏就绪。没上报会被判首屏失败。
- `dy.enterDetail()`：从 Feed 进详情。
- `dy.onLifecycleChange(cb)`：回调含 visible 和 scene
  （'feed' / 'detail'），切页和切后台都靠它暂停/恢复。
- `dy.watchSafeArea(cb)` / `dy.getSafeArea()` /
  `dy.refreshSafeArea()`：安全区快照，含 safeArea 和
  avoidAreas（抖音原生按钮等避让区）。所有可点控件和关键
  文字必须避开 avoidAreas；详情页右侧另留约 44pt 空白，
  防和左滑进主页冲突。无快照时的兜底比例（本机项目惯例）：
  Feed 左右各留 20%、上 15%、下到 75%；详情左右各 12%、
  上 15%、下到 90%。
- `dy.loadFont(path)`：加载包内字体，返回 family 名。
- `dy.setPreferredFramesPerSecond(60)`：目标帧率。
- `dy.onWindowResize` / `dy.onTouchStart`：尺寸变化与触摸。
- `dy.disposePlatform({sceneOnly})`：切离详情时清理场景临时资源。

## CLI 工作流（douyin-interact-bridge-cli）

```sh
douyin-interact-bridge-cli template [dir] [--engine canvas|threejs|laya|cocos]
douyin-interact-bridge-cli check [dir] --json     # 校验并转换产物，不通过退出码 5
douyin-interact-bridge-cli preview [dir]          # 模拟器预览自检
douyin-interact-bridge-cli preview [dir] --scene detail
douyin-interact-bridge-cli pack [dir] --out <zip> # 校验并打包 ZIP
douyin-interact-bridge-cli upload                 # 上传后首屏校验
douyin-interact-bridge-cli real-device-preview    # 真机预览信息（二维码）
douyin-interact-bridge-cli publish                # 打开发布页，由用户确认投稿
```

- check 产物在工程内 `.douyin-interact-bridge-cli/build/`，
  输出含 kind、orientation、files、bytes、errors、warnings。
  验收门：errors 为空。warnings 要逐条看（blob URL、动态
  RegExp、贴图 mipmap 等都有真机兼容含义）。
- 不要直接压缩源码投稿，必须经 CLI check/pack 转换，
  否则缺小站运行文件。
- 投稿后每作品只能投一次，过审发布后不能覆盖更新，
  所以投稿前真机验完再投。
- 包体：公开口径 ZIP 小于 50 MiB、解压小于 256 MiB、
  文件数不超过 10,000；本机已验通项目包体约 0.3–2.5 MB，
  越小首屏越快，按小包目标做。
- 真机要求：抖音 App 41.6.0 以上（本机实测，旧版黑屏）。

## 验收门（投稿前全过）

1. `check --json` errors 为空，warnings 已处理或确认无害。
2. `pack` 成功出 ZIP，包体在限额内。
3. 模拟器 preview Feed 与详情两页都正常。
4. 真机扫码：Feed 首屏半秒内可点、单击有反馈、进详情
   完整玩一局、安全区无遮挡、切后台回来不崩。
