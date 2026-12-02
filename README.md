# GGBond Pet · 猪猪侠和朋友们

[![Release](https://img.shields.io/github/v/release/newsun-boki/GGBond_Pet)](https://github.com/newsun-boki/GGBond_Pet/releases/latest)
[![CI](https://github.com/newsun-boki/GGBond_Pet/actions/workflows/ci.yml/badge.svg)](https://github.com/newsun-boki/GGBond_Pet/actions/workflows/ci.yml)
[![Code license: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)

放在桌面上陪你敲键盘的小伙伴。手会移到对应按键，握鼠标时另一只手仍能打字；连续输入还有连击提示和庆祝动作。

**v1.1.1 新增 Hello Kitty、奶蛙，以及眼神/头部跟随鼠标。** 同时修复 Friends 初版在 Mac 上的卡顿，角色形象和动作保留。

[下载安装](https://github.com/newsun-boki/GGBond_Pet/releases/tag/v1.1.1) · [安装排错](docs/INSTALL.md) · [更新记录](CHANGELOG.md) · [English](README.en.md)

本项目基于 **[qianyiai/kurocat](https://github.com/qianyiai/kurocat) 4.7.0** 二次开发，尤其参考了“大肥鱼”的分层角色设计。桌面框架、输入监听、键盘鼠标、角色系统等来自 KuroCat；保留原作者与贡献者的 MIT 署名，完整来源见 [NOTICE.md](NOTICE.md)。这是独立维护的非官方同人项目。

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

**不用下载源码，也不用安装 Node.js 或 Rust。** 打开 [v1.1.1 下载页](https://github.com/newsun-boki/GGBond_Pet/releases/tag/v1.1.1)，在附件（Assets）中选择对应文件。

| 电脑/用途 | v1.1.1 下载 | 验证范围 |
| --- | --- | --- |
| Mac · M 系列芯片 | [ARM64 DMG](https://github.com/newsun-boki/GGBond_Pet/releases/download/v1.1.1/GGBond-Pet-v1.1.1-macos-arm64.dmg) | 本机编译、启动和原生 WebKit 动画/性能验证 |
| Mac · Intel 或通用包 | [Universal DMG](https://github.com/newsun-boki/GGBond_Pet/releases/download/v1.1.1/GGBond-Pet-v1.1.1-macos-universal.dmg) · [APP ZIP](https://github.com/newsun-boki/GGBond_Pet/releases/download/v1.1.1/GGBond-Pet-v1.1.1-macos-universal.zip) | Apple Silicon + Intel 双架构；CI 编译验证，Intel 未实机验收 |
| Windows 10/11 x64 | [安装 EXE](https://github.com/newsun-boki/GGBond_Pet/releases/download/v1.1.1/GGBond-Pet-v1.1.1-windows-x64-setup.exe) · [便携 ZIP](https://github.com/newsun-boki/GGBond_Pet/releases/download/v1.1.1/GGBond-Pet-v1.1.1-windows-x64-portable.zip) | CI 编译验证，需要 WebView2；未实机验收 |
| Linux x86_64 | [DEB](https://github.com/newsun-boki/GGBond_Pet/releases/download/v1.1.1/GGBond-Pet-v1.1.1-linux-amd64.deb) · [AppImage](https://github.com/newsun-boki/GGBond_Pet/releases/download/v1.1.1/GGBond-Pet-v1.1.1-linux-amd64.AppImage) | Ubuntu 22.04 构建基线，X11 优先；未实机验收 |
| Linux ARM64 | [DEB](https://github.com/newsun-boki/GGBond_Pet/releases/download/v1.1.1/GGBond-Pet-v1.1.1-linux-arm64.deb) · [AppImage](https://github.com/newsun-boki/GGBond_Pet/releases/download/v1.1.1/GGBond-Pet-v1.1.1-linux-arm64.AppImage) | 原生 ARM64 CI 构建；未实机验收 |
| 先看效果 | [离线试玩 HTML](https://github.com/newsun-boki/GGBond_Pet/releases/download/v1.1.1/GGBond-Pet-preview.html) | 下载后双击，只响应该网页内的输入 |

校验文件为同一 Release 的 `SHA256SUMS.txt`。最低部署目标不等于最低系统实测；Windows 7、移动端、Wayland 无权限监听和各类国产 Linux 发行版不在本次兼容性承诺内。[v1.0.0 猪猪侠版](https://github.com/newsun-boki/GGBond_Pet/releases/tag/v1.0.0) 继续保留供回退。

## Mac 安装与升级

1. 打开 DMG，将 **KuroCat-Friends.app** 拖进“应用程序”。
2. 打开应用，在“系统设置 → 隐私与安全性”为它开启“辅助功能”和“输入监控”，让桌宠响应其他窗口的输入。
3. 右键切换皮肤、调整大小或关闭“看向鼠标”。键盘默认字母朝向你，也可以切换方向。

从旧猪猪侠版升级时，应用名称由 `KuroCat-GGBond` 改为 `KuroCat-Friends`，配置目录也独立；需要给新应用单独授权。从本地 Friends 1.1.0 升到 1.1.1 则继续使用原 Friends 设置。安装后运行你选用的一个副本即可。

Mac 包为本机签名，尚未经过 Apple 公证。若被阻止，核对来源与校验值后，按 [Apple 官方说明](https://support.apple.com/102445) 在“隐私与安全性”选择该应用的“仍要打开”，无需全局关闭系统安全检查。Windows/Linux 安装及全屏、权限排错见 [安装说明](docs/INSTALL.md)。

## 功能与流畅度

- 手掌移动到实际键位，快速换键可以打断当前轨迹；握鼠时另一只手继续打字。
- 连击达到 ×10 / ×30 / ×60 / ×100 时触发提示或庆祝，正在操作的手优先响应输入。空闲超过 2.5 秒断连，长按重复和 Ctrl/Alt/Meta 快捷键不刷连击。
- 65% / 108 键、两个朝向、透明置顶、拖动、20%–150% 缩放、鼠标穿透与 Alt 临时解锁。
- 新角色使用 WebGL 批量纹理网格，图像和网格缓存复用，键盘和文字仍由 Canvas 2D 绘制；GPU 不可用时有 2D 回退。

**Mac 性能修复：**本地 Friends 1.1.0 试玩版每帧约 1,616 次贴图绘制，1.1.1 将主画布贴图合成降为两次。同一台 Mac、420 × 440 逻辑尺寸的 Retina WebKit 回放中，Hello Kitty / 奶蛙由约 3 fps 提升到约 60 fps，猪猪侠约 58 fps。这是该测试条件下的结果，详见 [性能记录与原始数据](docs/PERFORMANCE.md)。

本次通过运动测试、三个角色 × 65/108 键的键鼠回放、隐私/开关恢复、GPU 丢失恢复与原生 WebKit 性能检查。全屏与全局输入链路沿用猪猪侠版；v1.1.1 未重新逐一验证所有软件、输入法或全屏组合。极端手臂姿态仍可能产生单视角贴图拉伸。

## 隐私与设置

输入事件仅用于本地动画，本项目不添加键入文字记录或遥测。按键气泡会显示键名，录屏时可关闭。继承上游密码检测，在识别到受支持的密码输入状态时隐藏键位、清空连击；不同应用的密码框识别能力并不一致。

MCP 默认关闭，开启后沿用上游本机回环接口。自动安装更新已停用，请从本仓库 Releases 手动更新。

Friends 配置目录：macOS `~/Library/Application Support/kurocat-friends/`；Windows `%APPDATA%\kurocat-friends\`；Linux `~/.config/kurocat-friends/`。旧版 `kurocat-ggbond` 配置保留。

## 源码运行

需要 Node.js 22+、Rust 1.100.0 和 [Tauri 平台依赖](https://v2.tauri.app/start/prerequisites/)。

```sh
git clone https://github.com/newsun-boki/GGBond_Pet.git
cd GGBond_Pet
npm ci
npm run tauri:dev
```

`npm run dev` 后打开 `http://localhost:1420/ggbond-preview.html` 可看网页预览；`npm run build:preview` 导出单文件 HTML。构建与角色接入见 [开发说明](docs/DEVELOPMENT.md)。这些角色随应用内置，不能把素材文件直接作为 JSON 皮肤导入原版 KuroCat，也不是 Live2D 模型。

## 版权与致谢

代码按 [MIT](LICENSE) 开源，保留 **Copyright (c) 2026 KuroCat Contributors**。感谢 [KuroCat](https://github.com/qianyiai/kurocat)、[dsh-pet](https://github.com/PC2005-cloud/dsh-pet) 和 [dsh-dafeiyu](https://github.com/QCYTSN/dsh-dafeiyu)。上游固定提交及修改范围见 [NOTICE.md](NOTICE.md)。

**MIT 代码许可不授予猪猪侠、Hello Kitty、奶蛙的角色、名称或商标权利。** 新角色贴图为 AI 辅助制作的非官方同人素材，非官方授权模型。Hello Kitty 相关权利归 Sanrio 及相关权利人；其余角色权利归各自权利人。美术素材的范围与来源见 [ASSET_LICENSE.md](ASSET_LICENSE.md)。
