# 练威均桌宠

会跟着你敲键盘、动鼠标，还能把桌面文件一口吃进回收站的真人抠图桌宠。

- **键盘 & 鼠标联动**：实时响应全局敲击、连击计数、悬浮按键气泡、鼠标跟随与点击；支持 65% / 108 键、面向角色 / 面向观众两种方向。
- **眼神跟随 & 防偷窥**：转头看向鼠标；输入密码时自动双手捂眼并隐藏按键。
- **喂它吃文件（回收站删除）**：把文件直接拖到桌宠身上，或右键选择「喂它吃文件」，确认后触发「张嘴吞下 → 吧唧咀嚼 → 哇哈哈大笑 → 旋转飞出弹回」演出，并把文件安全丢进系统回收站（可还原）。
- **物理抛掷 & 贴边隐藏**：拖拽桌宠向上抛掷触发重力下落、弹跳与落地哭泣动画；拖到屏幕右侧可半露贴边隐藏，点击即可拉回。
- **彩蛋互动 & 分身热舞**：双击肚子挠痒痒大笑；双击头部触发 3 段变脸并摇出 6 个分身窗（或预览画布分身）齐舞 6 秒。
- **饥饿度 & 贴心提醒**：10 格饥饿值随时间下降（喂文件 +1，满 10 触发吃撑彩蛋）、3 分钟无操作自动打盹睡觉、整点报时、久坐休息提醒，以及全屏应用自动隐藏与独立音量/静音控制。

## 离线网页试玩

运行以下命令生成单文件离线预览 `dist-ggbond-preview/OddPet-preview.html`，双击即可在浏览器体验（网页版为纯动画演示，不会真实删除本机文件）：

```sh
npm ci
npm run build:preview
```

## 源码运行与打包

需要 Node.js 22+、Rust 1.100.0（`rust-toolchain.toml` 固定）及 Tauri 平台依赖：

```sh
npm ci
npm run test:motion
npm run build
npm run tauri:dev
```

Windows 打包：

```sh
npm run tauri -- build --bundles nsis
```

## 开源协议与署名

代码按 [MIT](LICENSE) 开源，基于 [KuroCat](https://github.com/qianyiai/kurocat)（MIT）二次开发，文件吃进回收站交互与音效灵感移植自 [naiwa-file-deleter](https://github.com/wang125394/naiwa-file-deleter)（MIT），物理抛掷、分身热舞、饥饿系统与全屏自动隐藏等玩法参考自 [LIN4RUN/naiwa-desktop-pet](https://github.com/LIN4RUN/naiwa-desktop-pet)（MIT）。完整上游署名见 [NOTICE.md](NOTICE.md)。
