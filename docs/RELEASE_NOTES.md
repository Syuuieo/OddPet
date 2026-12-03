# 抽象桌宠 OddPet 1.2.1

原 KuroCat-Friends 更名为「抽象桌宠」，换上了趴在按键上的黄色小怪物图标。猪猪侠、Hello Kitty、奶蛙等 10 款皮肤继续在同一应用中切换。

奶蛙新增边敲边笑、托腮打字、功夫出掌和侧躺敲键。动作播放时继续响应键盘、鼠标；支持手动选择和关闭自动触发。

## 下载哪个

- M 系列 Mac：`OddPet-v1.2.1-macos-arm64.dmg`。
- Intel / 通用 Mac：`OddPet-v1.2.1-macos-universal.dmg` 或 `.zip`。
- Windows 10/11 x64：`OddPet-v1.2.1-windows-x64-setup.exe` 或便携 ZIP。
- Linux：对应 amd64/arm64 的 DEB 或 AppImage。
- 网页试玩：`OddPet-preview.html`，仅接收网页内输入。

## 升级

退出旧的 KuroCat-Friends，把「抽象桌宠.app」拖进应用程序，再打开。设置目录和应用标识沿用 Friends；只运行一个副本。权限未生效时，在系统设置中重新添加当前应用。Mac 包为本机签名、未经过 Apple 公证；Windows 包未签名。

## 验证与来源

运动/视线测试、设置迁移测试及四种动作的键鼠回放通过。Mac ARM64 本机编译与启动验证；其他平台 CI 编译验证，未逐一实机验收。原生 WebKit 模拟输入回放约 60 fps，不代表所有硬件或应用。

本项目基于 KuroCat，保留上游 MIT 声明。角色同人美术的许可独立于代码，详见 ASSET_LICENSE.md。yugh6/Naiwa 仅作思路参考，本版本未分发其代码、视频或素材包。
