# 奶蛙动作验证

- `npm run test:motion`：12 项通过，包括连续输入不打断动作、队列、关闭/手动播放、隐私、功夫弧线落点；同时保留既有手臂和视线测试。
- Rust release `reaction_settings_tests`：2 项通过，验证旧配置迁移与关闭后序列化恢复。
- `interaction-checks.json`：实际渲染器，4 动作 × 2 布局 × 2 方向；80 个按键接触误差 < 0.01 逻辑像素。并行鼠标、隐私清除、换皮肤清除通过。使用模拟输入，不读取用户键入内容。
- `native-performance.json`：本机 WKWebView，Retina 840×880，持续模拟打字。4 个动作均约 60 fps；渲染中位数约 2 ms，95 分位约 2–3 ms；主画布平均约 2 次贴图合成。
- ARM64 release 编译、APP 签名、DMG 校验通过。安装到 `/Applications/KuroCat-Friends.app` 后确认 1.2.0 进程持续运行。旧应用已备份。
- 从完整 6 秒输入回放导出四个动作 MP4、合成 GIF 和视频抽帧。检查了开始、持续输入、手收回、身体动作结束与恢复普通站姿；未将抽帧检查声称为正常速度人工播放。

电脑控制服务启动失败，未完成新版原生菜单点击和真实全局键盘输入的复测。没有改系统隐私数据库或自动授予权限。Windows、Intel Mac 和 Linux 未验证本次动作版本。

## 复现

先启动 `npm run dev -- --port 1421`。使用环境中已有 Playwright 与 Chrome：

```sh
PLAYWRIGHT_MODULE=/absolute/path/to/playwright-core/index.mjs \
CHROME_PATH=/absolute/path/to/Chrome \
REPLAY_OUT=/tmp/naiwa-frames \
node qa/naiwa/replay.mjs
```

`REPLAY_OUT` 可省略，此时只运行交互检查。`npm run build:preview` 生成离线页面，再用 `qa/performance/Benchmark.swift` 编译的原生 WKWebView runner 加载该页面和 `qa/naiwa/benchmark.js`。预览调试接口不会进入生产应用。
