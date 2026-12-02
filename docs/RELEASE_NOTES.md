## v1.1.1 · Hello Kitty、奶蛙与 Mac 流畅度修复

新增 **Hello Kitty、奶蛙**，加上猪猪侠和上游保留的 7 款，桌面版共 10 款内置皮肤。右键桌宠或菜单栏/托盘切换。

### 这次更新

- Hello Kitty、奶蛙支持逐键移动、握鼠、连击计数、举手/棒棒糖/粒子特效；眼神与头部跟随鼠标。
- 猪猪侠保留专属连击表情，新增头部跟随。“看向鼠标”可关闭并保存设置。
- 修复本地 Friends 初版的 Mac 卡顿：逐三角形 Canvas 贴图改为 WebGL 批量绘制，缓存纹理和网格，保留 GPU 不可用时的回退。
- 同尺寸原生 Retina WebKit 测试中，Hello Kitty/奶蛙约 3 fps → 60 fps，猪猪侠约 58 fps。数据为指定测试条件下的结果，详见仓库 docs/PERFORMANCE.md。

### 下载哪个

- **M 系列 Mac**：首选 `GGBond-Pet-v1.1.1-macos-arm64.dmg`；Universal 也适用。
- **Intel Mac**：`GGBond-Pet-v1.1.1-macos-universal.dmg` 或 `.zip`。
- **Windows 10/11 x64**：`...-windows-x64-setup.exe` 或 `...-windows-x64-portable.zip`。
- **Linux**：选择 amd64 / arm64 对应的 DEB 或 AppImage，X11 优先。
- **只看效果**：下载 `GGBond-Pet-preview.html`，双击打开，仅接收该网页的输入。

安装包运行不需要 Node.js 或 Rust。校验值见同页 `SHA256SUMS.txt`。

### 从旧版升级

Mac 应用名称由 **KuroCat-GGBond** 改为 **KuroCat-Friends**。将新 APP 拖到“应用程序”，给它单独开启辅助功能/输入监控。配置目录改为 `kurocat-friends`，旧版配置保留；本地 Friends 1.1.0 → 1.1.1 继续使用 Friends 设置。v1.0.0 仍可下载回退。

v1.1.0 只作为本地试玩迭代，未单独公开发布；本次直接从公开 v1.0.0 更新到 v1.1.1。

### 验证范围

Apple Silicon Mac 的当前架构安装包已本机编译、签名检查、启动和原生 WebKit 动画/性能验证。Universal/Intel、Windows、Linux 为 CI 构建验证，尚未逐平台实机验收。v1.1.1 未重新验证所有软件、输入法和全屏组合。Mac 未经 Apple 公证，Windows 未做商业签名；如 Mac 被阻止，请核对来源后使用系统“隐私与安全性 → 仍要打开”的单应用流程。

### 来源与角色权利

基于 **qianyiai/kurocat 4.7.0**，保留原 MIT 版权和大肥鱼素材许可。代码 MIT 不授予猪猪侠、Hello Kitty、奶蛙的角色形象、名称或商标权利。新美术为 AI 辅助制作的非官方同人素材，非官方授权模型。详见 NOTICE.md / ASSET_LICENSE.md。
