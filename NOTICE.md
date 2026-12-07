# 来源与署名

抽象桌宠 / OddPet（原 GGBond Pet / KuroCat-Friends）是基于 [qianyiai/kurocat](https://github.com/qianyiai/kurocat) 的衍生项目，独立维护，并非 KuroCat 官方版本。

- 上游版本：KuroCat 4.7.0。
- 引入提交：[`9d278754cb1d2c34acc379b9df8edffa47fcfc51`](https://github.com/qianyiai/kurocat/tree/9d278754cb1d2c34acc379b9df8edffa47fcfc51)。
- 原作者与贡献者：KuroCat Contributors；上游 Cargo 元数据署名 Kevin Hao。
- 许可：MIT；原始许可原文保存在 [docs/LICENSE-KuroCat.txt](docs/LICENSE-KuroCat.txt)，根目录 [LICENSE](LICENSE) 保留原版权行并增加本项目修改的署名。

## 继承的工作

Tauri/Rust 桌面外壳、全局键鼠监听、Canvas 键盘和鼠标、65%/108 键布局与投影、原有猫咪与大肥鱼渲染器、隐私检测、托盘、设置、MCP、Windows/Linux 平台支持均源于 KuroCat。尤其参考了 `src/dafeiyuRenderer.ts` 的分层角色接入设计。不能将这些基础能力归为本项目原创。

## 本项目新增与修改

新增猪猪侠角色贴图、双臂 IK 与网格变形、连续换键轨迹、键鼠同时操作的手部分配、连击奖励与表情、独立预览及测试；补充 macOS 跨应用全屏行为；隔离设置、快捷方式和自启动标识；停用上游自动更新；重做文档和发布流程。

## 大肥鱼素材

沿用上游的 MIT 运行时素材，来源为 [PC2005-cloud/dsh-pet](https://github.com/PC2005-cloud/dsh-pet)，参考衍生项目 [QCYTSN/dsh-dafeiyu](https://github.com/QCYTSN/dsh-dafeiyu)。原版权与许可保存在 [src/assets/dafeiyu/LICENSE-MIT.txt](src/assets/dafeiyu/LICENSE-MIT.txt)，并随安装包分发。

## 其他依赖

Tauri、Rust crates、TypeScript、Vite 及其依赖保留各自的许可。精确版本由 `Cargo.lock` 和 `package-lock.json` 记录。软件代码许可不等于角色、名称或商标授权，角色素材范围见 [ASSET_LICENSE.md](ASSET_LICENSE.md)。

## Friends 版（1.1.1）

在猪猪侠版本的同一键鼠输入、键盘投影与双臂动作上新增 Hello Kitty、奶蛙皮肤，以及可关闭并保存设置的鼠标眼神/头部跟随。新版本的应用标识和设置目录为 `local.kurocat.friends` / `kurocat-friends`。原有 KuroCat、猪猪侠分支的来源与许可声明继续保留。

1.1.1 将新增角色及猪猪侠的逐三角形 Canvas 贴图改为 WebGL 批量绘制，复用纹理与网格，保留 Canvas 键盘和文字。该渲染优化属于本项目新增代码，未改变上游代码与素材的署名范围。

## 奶蛙动作（1.2.0）

新增边敲边笑、托腮打字、功夫打字、妖娆打字四种持续身体动作；手臂仍由原有输入链路、实际按键坐标与 IK 驱动。新增自动触发设置与原生菜单，沿用既有隐私模式。动作参考范围和重新生成素材的记录见 `ASSET_LICENSE.md` 与 `art-source/naiwa-reactions-prompts.json`。

## 更名（1.2.1）

统一应用、安装包、菜单、仓库和宣传材料的名称为「抽象桌宠 / OddPet」，使用自制小怪物图标；内部兼容标识和设置目录继续沿用 Friends。更名不改变上游来源、版权和许可。

## 互动、音效与物理行为参考

部分桌面互动、音效与物理行为参考了开源项目 [LIN4RUN/naiwa-desktop-pet](https://github.com/LIN4RUN/naiwa-desktop-pet)（MIT 许可）：
- 运行时音频素材：`src/assets/sounds/laugh.wav`（原仓库 `原版笑声.wav`）与 `src/assets/sounds/cry.wav`（原仓库 `cry.wav`）。
- 互动与物理灵感：拖拽抛掷与重力落地哭泣、双击部位反应（挠痒大笑 / 敲头摇人）、右贴边偷看、饥饿度与喂食撑到、久坐/整点提醒、闲置打盹与全屏自动隐藏。
