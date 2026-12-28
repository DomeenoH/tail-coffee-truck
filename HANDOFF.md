# 《尾巴咖啡车》开发交接

## 1. 当前总目标与验收标准

沿用 `feat/xiaozhan-v1` 的六局出餐游戏，按阶段完成材质、首局引导、补图接口、动效、待机与双端验收。Chrome 4 倍降速下备料至少 43、夜市至少 35 次 rAF/秒。抖音官方检查、打包和模拟器通过后，核实并仅更新原草稿，交付真机预览。禁止发布。

## 2. 已完成改动清单

从本地与远端一致的 `53182d0` 接手，保留既有美术、玩法与材质实现。各阶段代码与交接在同一提交，版本可用 `git log --oneline 53182d0..HEAD` 查询。

1. 修整 `project/src/skin.js` 的 title、shadow、surface、ribbon、progress、seal。标题仅留同字号阴影，投影居中，高光继承透明度，短窄槽与零尺寸安全。新增 `tests/skin.test.mjs`。
2. 接入 project/src/{hud,bench,menu,panels,shop,guests,entrance}.js 与 project/scenes/{feed,detail}.js。原图优先，材质补齐顶栏、牌面、按键、手指及无图降级。shop.frozen 只看爆单，drawEntrance 在车窗内播放。同步 GAME-SPEC.md 和 tools/playtest.mjs。
3. project/src/guide.js、day.js、shop.js 和 project/scenes/detail.js 按本局两台机器的实际出料和第一单推进教学。优先递可交付的杯子，满盘时先清格，保留同一杯 1.5 秒内再点才倒掉。menu.js、panels.js 提示骨头来源和首次选卡。重建 project/fonts/TailRounded.ttf，扩展 tests/rules.test.mjs、tools/playtest.mjs。
4. assets/art/gen/PROMPTS.md 补齐 6 版 32 格的生成说明。tools/build_art.py 支持按组加整版或单格，单格优先。project/src/{glyphs,menu}.js 区分两种 tray，沿用原图集和无图绘制。新增 tests/test_icons.py。
5. project/src/{draw,bench,shop,fx,panels,drive,menu}.js 和 project/scenes/{feed,detail}.js 加按键回弹、格内注液、递杯与金币轨迹、连击与爆单反馈、翻卡、升级弹跳和车幕动线。tests/motion.test.mjs 覆盖动画和即时操作。
6. project/src/{ambient,tail,guests,shop}.js 补日光、台侧树影、菜单招呼与店长回应，限制鸟群与烟花数量，修正缺图探头。tests/motion.test.mjs 补待机与重置。
7. project/main.js 的 CORE_WAIT 缩至 260ms，慢图到达只重绘。project/src/skin.js 的 surface 在不透明渐变前铺实底，淡出只填一层，tests/skin.test.mjs 覆盖。tools/playtest.mjs 以首帧为采样起点，核对场景、游戏时钟和帧率下限，并覆盖慢图时的首次点按。
8. tools/playtest.mjs 增加独立的 `--six` 全程触摸回归。空档开张，五次从实际三张候选卡中选择，检查每局继承、六局结算和重新打开后的进度。README.md 补复跑命令。未改游戏规则或存档。

## 3. 已运行验证与真实结果

基线单测 32 项，抖音模拟 61 项，Toy 模拟 15 项，4 倍降速备料和夜市各 60。这些是原版本记录。新一轮本机产物在忽略目录 `.agents_tmp/output/playwright/v1/`。

1. `npm test` 35/35。Chrome Canvas 样张 skin.png 检查了左右投影像素、透明度和 40 到 0 高度的进度条。官方 check 0 错误，3 条关于振动与 Canvas 对象传递的警告。接入实际场景后再检查。图片回传显示占位，不能把像素测试当成美术目验。
2. 单测 35/35。Chrome 模拟宿主跑过有图与无图菜单、升级、图鉴、做杯、选卡。爆单两种阶段与四位客人专项通过。测耐心须在递杯前，递杯会回耐心。表情测试隔离下一位同品客人，避免重置耐心后订单被抢。
3. npm test 37/37，含旧档与 1024 字节检查。Chrome 零档 360×640 新手专项 4/4，8 屏 OCR 识别咖啡、奶泡、缺料、满盘、确认、做杯、递杯及自动收款。未增加存档字段，字库无缺字。
4. npm test 37/37。Python 换图测试 2/2，临时图集 45 格 1752×584，覆盖单格优先、抠底、空格与不透明底拒绝。Chrome 有图和全缺图专项 4/4。未生成店主的 32 张专图。
5. npm test 41/41，含六格双响与飞杯、粒子上限、翻卡顺序。Chrome 有图和全缺图 4/4，零档新手 4/4。无新增点按、文案或存档字段。
6. npm test 42/42。Chrome 菜单有图及全缺图共 4/4，待机、点顾客与店长不改进度，开张后未搓不计时。OCR 核对菜单按钮和提示。
7. npm test 43/43。Chrome 390×844、DPR 2、4 倍降速，备料和夜市各 3 次约 2 秒采样，均为 60.0 次 rAF/秒。立绘延迟 900ms，Feed 378ms 就绪，首次点按在补图前后都保留。官方 check 的渐变串色警告已消失，仍有振动和 Canvas 跨函数传递共 3 项。产物在忽略目录 .agents_tmp/output/playwright/accept-75058e1/。
8. `npm test` 43/43，Python 换图 2/2。抖音模拟宿主 68/68，Feed 首屏 243ms，7 次单击收入 25，慢图 297ms，4 倍降速备料与夜市各 60.0 次 rAF/秒。冷启动、无快照、缺图、断网、四位特殊客人、五种天气、暂停恢复均通过。`npm run playtest -- --six` 19/19，本次随机通关 10026 分、273 根骨头，重开解锁难度 1。B 站打包 60 文件，Toy 模拟 15/15。界面字符无缺字。截图完成文字识别，图片回传仍仅有占位，未完成逐屏美术目验。证据在本地忽略目录 `.agents_tmp/output/playwright/verify-c854630/`。

## 4. 未完成事项与下一步第一条指令

先核对 `git status -sb`、`git log -3 --oneline` 与 `git ls-remote origin refs/heads/feat/xiaozhan-v1`。逐阶段验证、更新本文件、单独提交并推送原分支。

第 8 阶段双端模拟回归完成。下一步完成第 9 阶段抖音交付。官方 list 和 status 已确认同名原草稿 0.0.6 未投稿。店主已允许本次更新原草稿时的首屏样式送审。先确认官方模拟器两档都真实完成一单，再复核原草稿、更新并交付预览码。

## 5. 关键约束与已排雷结论

- 不改 main，不正式投稿或发布，不新建作品。仅限这次更新抖音原草稿和首屏样式审核。遇到登录或授权需店主操作。不探查凭据，不提交二维码、私密信息和测试产物。
- 特殊客人进场不得挡订单、拖慢或吞操作。只有爆单保留 1.15 秒暂停和点横幅快收。星遂、雪碧澄不补设定，尾巴沿用官方立绘，缺图由店主生成。
- Feed 维持 7 次独立单击。详情不加盖盖等强制操作，倒掉无人要的杯子须玩家再次确认。老档与 B 站单值 1024 字节限制必须兼容。
- 改文案用完整 Resource Han Rounded CN Bold 和 tools/build_font.py 重建子集。不要手改 frames.js。模拟宿主、官方模拟器和真机分开验收。
