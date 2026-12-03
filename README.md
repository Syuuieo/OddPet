<p align="center"><img src="docs/brand/icon.png" width="144" alt="抽象桌宠 OddPet 图标"></p>

# 抽象桌宠 · OddPet

会跟着你敲键盘、动鼠标的桌面小伙伴。猪猪侠、Hello Kitty、奶蛙和猫咪，都在同一个应用里切换。

[![Release](https://img.shields.io/github/v/release/newsun-boki/OddPet)](https://github.com/newsun-boki/OddPet/releases/latest)
[![CI](https://github.com/newsun-boki/OddPet/actions/workflows/ci.yml/badge.svg)](https://github.com/newsun-boki/OddPet/actions/workflows/ci.yml)
[![Code license: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)

[下载安装](https://github.com/newsun-boki/OddPet/releases/latest) · [安装排错](docs/INSTALL.md) · [English](README.en.md)

基于 **[KuroCat](https://github.com/qianyiai/kurocat) 4.7.0** 二次开发，保留原作者和贡献者的 MIT 署名，角色接入参考了“大肥鱼”的分层设计。原名 KuroCat-Friends / GGBond Pet；本项目独立维护。完整来源见 [NOTICE.md](NOTICE.md)。

## 皮肤列表

共 **10 款皮肤**。右键桌宠或点击菜单栏/托盘图标切换。

| 皮肤 | 动图预览 |
| --- | --- |
| Hello Kitty | <img src="docs/skins/hellokitty.gif" alt="Hello Kitty" width="260"> |
| 奶蛙 | <img src="docs/skins/naiwa.gif" alt="奶蛙" width="260"> |
| 猪猪侠 | <img src="docs/skins/ggbond.gif" alt="猪猪侠" width="260"> |
| 大肥鱼 | <img src="docs/skins/dafeiyu.gif" alt="大肥鱼" width="260"> |
| 小黑猫 | <img src="docs/skins/black.gif" alt="小黑猫" width="260"> |
| 布偶猫 | <img src="docs/skins/ragdoll.gif" alt="布偶猫" width="260"> |
| 大橘猫 | <img src="docs/skins/orange-tabby.gif" alt="大橘猫" width="260"> |
| 三花猫 | <img src="docs/skins/calico.gif" alt="三花猫" width="260"> |
| 奶牛猫 | <img src="docs/skins/tuxedo.gif" alt="奶牛猫" width="260"> |
| 暹罗猫 | <img src="docs/skins/siamese.gif" alt="暹罗猫" width="260"> |

## 下载

**不用下载源码，也不用安装开发工具。** 打开 [v1.2.1 下载页](https://github.com/newsun-boki/OddPet/releases/tag/v1.2.1)，在附件（Assets）里选对应的安装包。

| 你的电脑 | 下载 |
| --- | --- |
| Mac · M 系列芯片 | [ARM64 DMG](https://github.com/newsun-boki/OddPet/releases/download/v1.2.1/OddPet-v1.2.1-macos-arm64.dmg) |
| Mac · Intel / 通用 | [Universal DMG](https://github.com/newsun-boki/OddPet/releases/download/v1.2.1/OddPet-v1.2.1-macos-universal.dmg) · [APP ZIP](https://github.com/newsun-boki/OddPet/releases/download/v1.2.1/OddPet-v1.2.1-macos-universal.zip) |
| Windows 10 / 11 · x64 | [安装 EXE](https://github.com/newsun-boki/OddPet/releases/download/v1.2.1/OddPet-v1.2.1-windows-x64-setup.exe) · [便携 ZIP](https://github.com/newsun-boki/OddPet/releases/download/v1.2.1/OddPet-v1.2.1-windows-x64-portable.zip) |
| Linux · x86_64 | [DEB](https://github.com/newsun-boki/OddPet/releases/download/v1.2.1/OddPet-v1.2.1-linux-amd64.deb) · [AppImage](https://github.com/newsun-boki/OddPet/releases/download/v1.2.1/OddPet-v1.2.1-linux-amd64.AppImage) |
| Linux · ARM64 | [DEB](https://github.com/newsun-boki/OddPet/releases/download/v1.2.1/OddPet-v1.2.1-linux-arm64.deb) · [AppImage](https://github.com/newsun-boki/OddPet/releases/download/v1.2.1/OddPet-v1.2.1-linux-arm64.AppImage) |
| 先看效果 | [离线网页试玩](https://github.com/newsun-boki/OddPet/releases/download/v1.2.1/OddPet-preview.html)，只接收该网页内的输入 |

Mac ARM64 在本机编译、启动验证；Universal、Windows 和 Linux 为 CI 构建验证，未逐一实机验收。Windows 需要 WebView2；Linux 以 Ubuntu 22.04、X11 为基线。校验文件为同一下载页的 `SHA256SUMS.txt`。

## Mac 安装

1. 打开 DMG，把 **抽象桌宠.app** 拖进“应用程序”。
2. 打开“抽象桌宠”。在“系统设置 → 隐私与安全性”中，开启它的“辅助功能”和“输入监控”，再重开应用。
3. 右键桌宠切换皮肤、大小、键盘方向；菜单栏图标也能操作。

从 KuroCat-Friends 升级：先退出旧应用，再打开新应用。配置沿用，不需要重做皮肤和大小设置；安装完成后只保留一个启动副本。若系统权限显示未生效，请重新添加“应用程序”中的当前应用。

Mac 包使用本机签名，尚未经过 Apple 公证。被阻止时，确认来源和校验值后，按 [Apple 官方说明](https://support.apple.com/102445) 选择该应用的“仍要打开”。更多平台说明见 [安装排错](docs/INSTALL.md)。

## 玩法

手会移到实际按键位置，操作鼠标时另一只手仍能打字。支持 65% / 108 键、两种方向、置顶、拖动和鼠标穿透。

奶蛙会**边敲边笑、托腮打字、功夫出掌、侧躺敲键**。连续输入可触发动作，也能从“奶蛙动作”菜单手动选；自动表情和看向鼠标都可以单独关闭。详情见 [奶蛙动作](docs/NAIWA-ACTIONS.md)。

角色使用缓存贴图和 WebGL 网格。本机原生 Retina WebKit 模拟输入回放中，奶蛙四种动作约 60 fps；具体方法与限制见 [动作验证](qa/naiwa/README.md) 和 [性能记录](docs/PERFORMANCE.md)。全局输入和全屏能力沿用原项目，未逐一复测所有软件、输入法和全屏组合。

## 隐私

输入事件用于本地动画，不添加键入文字记录或遥测。按键气泡会显示键名，可在录屏前关闭。密码检测沿用上游实现，不保证识别每个应用的密码框。MCP 默认关闭，使用时保持本机回环访问。请从本仓库手动更新。

为兼容旧版，设置目录仍为 `kurocat-friends`：Mac 在 `~/Library/Application Support/`，Windows 在 `%APPDATA%`，Linux 在 `~/.config/`。更名不删除旧配置。

## 源码运行

需要 Node.js 22+、Rust 1.100.0 和 [Tauri 平台依赖](https://v2.tauri.app/start/prerequisites/)。

```sh
git clone https://github.com/newsun-boki/OddPet.git
cd OddPet
npm ci
npm run tauri:dev
```

网页预览、构建和皮肤接入见 [开发说明](docs/DEVELOPMENT.md)。这些是应用内置皮肤，不能直接导入原版 KuroCat，也不是 Live2D 模型。

## 版权与致谢

代码按 [MIT](LICENSE) 开源，保留 **Copyright (c) 2026 KuroCat Contributors**。感谢 [KuroCat](https://github.com/qianyiai/kurocat)、[dsh-pet](https://github.com/PC2005-cloud/dsh-pet) 和 [dsh-dafeiyu](https://github.com/QCYTSN/dsh-dafeiyu)。上游固定提交及修改范围见 [NOTICE.md](NOTICE.md)。

**代码开源不授予第三方角色、名称或商标权利。** 猪猪侠、Hello Kitty、奶蛙素材为 AI 辅助制作的非官方同人素材，非官方授权模型。Hello Kitty 相关权利归 Sanrio 及相关权利人，其余角色归各自权利人。新应用图标是本项目自制的独立小怪物，素材范围见 [ASSET_LICENSE.md](ASSET_LICENSE.md)。
