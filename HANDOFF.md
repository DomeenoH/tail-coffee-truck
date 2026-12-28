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
9. 抖音交付。接续 tools/selftest-actions.json 的点按调整，在同一按钮上交替落点，开张后等车幕打开。完善 tools/verify_preview.mjs 的 verifyPreview，逐档核对点按、音效、时间和画面对比，核实详情冷启动报告来自同一构建。新增 tests/preview.test.mjs，README.md 补双档复跑命令，GAME-SPEC.md 分开记录官方模拟器、模拟宿主和实机验收。未改游戏逻辑、资源和存档。

### 2026-12-28 原草稿 0.0.7 后续复核

接手时本地与远端均为 `59967f7`，比 `9591ced` 多 10 个提交。先复跑再向店主报问题，基线截图放在本地 `.agents_tmp/output/playwright/audit-59967f7/`。单测 47/47，换图 2/2，抖音模拟 68/68，Toy 模拟 15/15。四倍降速两场景均 60。原上传包官方双档试跑 Feed 135ms、详情 56ms，check 和 pack 0 错误、3 条已知警告。截图使用 OCR、触摸及几何验证，看图仍只回传占位。

1. 首局备料。project/src/day.js 的 hint 只选本局没备够的料。project/src/guide.js 在学会后仅显示剩余数量，备齐后消失。重建 project/fonts/TailRounded.ttf，无缺字。tests/rules.test.mjs 和 tools/playtest.mjs 校验零需求、赠料和缺口。npm test 48/48，Chrome 360×640 全美式专项 2/2，OCR 确认「咖啡还差5份」和备齐后收起。新证据目录为 `.agents_tmp/output/playwright/review-008/`。

2. 结算入口。project/scenes/detail.js 的 toMenu 可直接打开永久升级，project/src/panels.js 的 endRects.up 对应右键。tools/playtest.mjs 验证画布上的磨豆机及返回后的开张，tools/playtest_bili.mjs 覆盖从升级页返回后看榜。npm test 48/48，Chrome 打烊后直达升级和返回 2/2，截图在 upgrade/。

3. 小屏六格托盘。project/src/stage.js 的 safeBox 和 makeLayout 单算托盘在当前高度的可用宽度，project/src/bench.js 的 benchRects 统一绘制与点按。tests/motion.test.mjs 新增三档像素比验证，tools/playtest.mjs 扩到四、五、六格。npm test 49/49。Chrome 360×640 每格从 35.6 增至 41 CSS 像素，六格逐杯清空。360、390、393 无快照、430 四档控件检查通过。

4. 特殊客人排位。project/src/rules.js 的 inviteNpc 为前五局留出最后一位普通顾客，第六局仍由大胃王压轴。tests/rules.test.mjs 覆盖每局 50 个种子、最大可选位和无中间位。固定随机数 0.999 复现旧版前五局特殊客人压轴，修复后六局均落在倒数第二位。npm test 49/49。

5. 做杯动效。project/src/bench.js 的 pour、finishDrink、drawTray 分别画出美式涟漪、拿铁拉花、热可可落糖和加浓双股萃取与热气。project/src/shop.js 把格内动画设为 0.42 秒，随时能递，双响和飞杯照常。tests/motion.test.mjs 与 tools/playtest.mjs 的 checkPour 覆盖四种饮品、缺图和清空托盘。npm test 50/50。另在 Chrome 360×640 对 Feed 四格和详情六格逐帧取样，修正 Feed 回弹时杯底最多越界 3 个设计像素的问题。有图、缺图、普通和高亮共 8 组，每组 31 帧，复测无越界与残影。样张在 review-008/frames/。

6. 原草稿交付。更新 `GAME-SPEC.md` 的验收清单和本交接的复核记录。移动端草稿 0.0.8 已通过首屏样式校验，未投稿。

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
9. 2026-12-28 第 9 阶段复核。接手时本地和远端均为 `1d524e5`。本次证据在忽略目录 `.agents_tmp/output/playwright/delivery-007/`。

   - 原草稿。官方 `list`、`status` 与本机 CLI 上传记录一致，移动端已是 `0.0.7`，处理成功，未投稿。没有重复上传。同版 `style-check` 明确显示「当前版本首屏样式校验通过」。
   - 产物。上传包 3,391,656 字节，任务、版本、包大小和本机上传记录的 SHA-256 吻合。官方 `check project --json` 无错误，仍有振动和 Canvas 对象传递共 3 条警告。重新 `pack` 与上传包比对 68 个文件，仅构建时间和应用标识不同。
   - 官方模拟器。直接对上传 ZIP 执行 README 的两条 `preview` 命令和 `node tools/verify_preview.mjs`。Feed 可玩 215ms，DPR 1、2 各 12 步，均触发七次单击收款、进详情开张萃取和返回重进。两档返回时截图文字识别均显示 25 金币。详情独立冷启动 63ms，两档无布局差异报警。故意混入旧日志按预期报「模拟器日志与报告时间不符」。
   - 本地测试。`npm test` 47/47，Python 换图 2/2。`npm run playtest -- --six` 19/19，本次零存档连打六局 4232 分，157 根骨头，重开难度 1，已得强化进图鉴，上一轮的卡已清空。
   - 抖音模拟宿主。`npm run playtest` 68/68。Chrome 4 倍降速备料和夜市均为 60.0 次 rAF/秒。首屏 135ms，慢图 297ms，缺图、无快照、安全区、断网、四位特殊客人与五种天气通过。断网用例出现预期的 ERR_INTERNET_DISCONNECTED。
   - B 站。对第 8 阶段同一份本地包执行 `node tools/playtest_bili.mjs`，Toy 模拟 15/15，含游客本地存档、限流重试、榜单、桌面及无 SDK 降级。
   - 预览。官方 `real-device-preview` 生成 0.0.7 预览码，768×768 PNG 通过本地解码，有效期至北京时间 2026-12-29 22:30:25。已生成六屏对照图 `dist/douyin-review-0.0.7.png`。看图工具和内置浏览器均只回传图片占位，尚未完成逐屏美术目验和真机扫码。

### 2026-12-28 原草稿 0.0.8 交付完成

游戏源码为 `feat/xiaozhan-v1` 的 `bc38120`，交付记录只改 `HANDOFF.md` 与 `GAME-SPEC.md`。完整回归在本地忽略目录 `.agents_tmp/output/playwright/review-008/final/`，独立复核在 `.agents_tmp/output/playwright/delivery-008/`，其中 `actual/` 为实际上传包的官方模拟器报告。

- 已核对上述完整回归的源码快照、当前工程和从 Git 导出的源码，三者一致。`npm run playtest` 72/72，含 7 次单击收款 25、缺图、断网、引导、升级和控件避让。Chrome 四倍降速备料和夜市均为 60.0 次 rAF/秒。`npm run playtest -- --six` 19/19，零档六局 4950 分、169 根骨头，重开保留难度 1 和图鉴，上一轮的卡已清空。
- 从同一提交复核。`npm test` 50/50，Python 换图 2/2。另跑小屏和夜市专项 10/10，360×640 首局过关，390×844 六格夜市正常，四倍降速两场景均为 60.0 次 rAF/秒。B 站重新打包的 60 个文件与已测包逐项一致，`node tools/playtest_bili.mjs` 复跑 15/15，只在本地模拟 Toy SDK。
- 官方 CLI 1.3.1 的 `check`、`pack` 均成功，0 错误，仍有振动支持和 Canvas 对象传递共 3 条警告。重新打包后双档 `preview` 和 `node tools/verify_preview.mjs` 通过，Feed 74ms，详情冷启动 48ms。
- 官方 `list`、`status` 与本机上传记录核对后，仅向唯一同名原草稿上传一次移动端包，从 0.0.7 更新到 **0.0.8**。处理成功，未投稿，未发布。`style-check` 指定 0.0.8，明确返回「当前版本首屏样式校验通过」。任务、应用、版本、平台及远端包大小与本机记录一致，实际上传 ZIP 为 3,396,136 字节，SHA-256 与本机上传记录一致。与上传前的两次构建分别比对 68 个文件，仅构建时间和应用标识不同。
- 实际上传 ZIP 双档复测通过，Feed 首屏可玩 69ms，详情冷启动 44ms，两份报告的来源哈希都与上传 ZIP 相同。DPR 1、2 各 12 步，均完成 7 次点按收款、开张、萃取和往返。两档截图 OCR 均识别到「递出去」、余额 25、开张和重进后的备料提示。浏览器仍只回传图片占位，逐屏美术目验待确认。
- `real-device-preview` 已生成该版本本地预览码，768×768 PNG 可解码，有效期至北京时间 **2026-12-29 23:23:42**。本机 `dist/` 下的六屏对照图来自实际上传包，另有四种饮品动效慢放及已更新的双端本地构建 ZIP。二维码、标识、包和测试产物均不入库。

## 4. 未完成事项与下一步第一条指令

**原草稿 0.0.8 已交付，保持未投稿。不要重复上传。**

1. 店主用抖音扫码验收 0.0.8。先看 Feed 首屏和 7 次独立单击收款，再进详情玩完一局，核对小屏托盘、升级入口、切后台、云档恢复及实际帧率、声音、振动和发热。逐屏查看美术效果。
2. 如预览码过期，先用官方 `list` 与 `status` 确认仍是同一作品和版本，再仅用 `real-device-preview` 刷新本地码。若版本已变，先核对新进度。
3. B 站真实登录、授权、云存储与榜单仍待平台环境验收。本轮没有 B 站上传或任何平台投稿授权。

## 5. 关键约束与已排雷结论

- 不改 main，不正式投稿或发布，不新建作品。本轮对抖音原草稿的一次更新和首屏样式审核已完成。遇到登录或授权需店主操作。不探查凭据，不提交二维码、私密信息和测试产物。
- 特殊客人进场不得挡订单、拖慢或吞操作。只有爆单保留 1.15 秒暂停和点横幅快收。星遂、雪碧澄不补设定，尾巴沿用官方立绘，缺图由店主生成。
- Feed 维持 7 次独立单击。详情不加盖盖等强制操作，倒掉无人要的杯子须玩家再次确认。老档与 B 站单值 1024 字节限制必须兼容。
- 改文案用完整 Resource Han Rounded CN Bold 和 tools/build_font.py 重建子集。不要手改 frames.js。模拟宿主、官方模拟器和真机分开验收。
