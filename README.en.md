<p align="center"><img src="docs/brand/icon.png" width="144" alt="OddPet icon"></p>

# OddPet · 抽象桌宠

Desktop companions that type and move the mouse with you. Previously named KuroCat-Friends / GGBond Pet. Based on **[KuroCat](https://github.com/qianyiai/kurocat) 4.7.0**, with upstream MIT attribution retained.

[中文](README.md) · [Download v1.2.1](https://github.com/newsun-boki/OddPet/releases/tag/v1.2.1) · [Attribution](NOTICE.md) · [Asset terms](ASSET_LICENSE.md)

## Included skins

Ten built-in skins. Switch with the pet’s context menu or the menu-bar/system-tray icon.

| Skin | Preview |
| --- | --- |
| Hello Kitty | <img src="docs/skins/hellokitty.gif" alt="Hello Kitty" width="260"> |
| Naiwa / 奶蛙 | <img src="docs/skins/naiwa.gif" alt="Naiwa / 奶蛙" width="260"> |
| GG Bond / 猪猪侠 | <img src="docs/skins/ggbond.gif" alt="GG Bond / 猪猪侠" width="260"> |
| BigFish / 大肥鱼 | <img src="docs/skins/dafeiyu.gif" alt="BigFish / 大肥鱼" width="260"> |
| Black cat / 小黑猫 | <img src="docs/skins/black.gif" alt="Black cat / 小黑猫" width="260"> |
| Ragdoll / 布偶猫 | <img src="docs/skins/ragdoll.gif" alt="Ragdoll / 布偶猫" width="260"> |
| Orange tabby / 大橘猫 | <img src="docs/skins/orange-tabby.gif" alt="Orange tabby / 大橘猫" width="260"> |
| Calico / 三花猫 | <img src="docs/skins/calico.gif" alt="Calico / 三花猫" width="260"> |
| Tuxedo / 奶牛猫 | <img src="docs/skins/tuxedo.gif" alt="Tuxedo / 奶牛猫" width="260"> |
| Siamese / 暹罗猫 | <img src="docs/skins/siamese.gif" alt="Siamese / 暹罗猫" width="260"> |

## Download and install

Choose an attachment from [v1.2.1 Releases](https://github.com/newsun-boki/OddPet/releases/tag/v1.2.1). No development tools are needed.

- **Apple Silicon Mac:** `OddPet-v1.2.1-macos-arm64.dmg`.
- **Intel / Universal Mac:** `OddPet-v1.2.1-macos-universal.dmg` or `.zip`.
- **Windows 10/11 x64:** `OddPet-v1.2.1-windows-x64-setup.exe` or `...-portable.zip`; requires WebView2.
- **Linux amd64/arm64:** corresponding DEB or AppImage; Ubuntu 22.04 build baseline, X11 preferred.
- **Browser preview:** `OddPet-preview.html`, limited to input within that page.

On Mac, drag **抽象桌宠.app** to Applications, then grant Accessibility and Input Monitoring for input from other apps. Quit KuroCat-Friends before upgrading. The bundle identifier and `kurocat-friends` settings directory are retained; keep only one installed copy.

Mac ARM64 is locally built and launch-checked. Universal, Windows and Linux are CI build-validated, not individually hardware-tested. Mac packages are ad-hoc signed, not Apple-notarized. Verify `SHA256SUMS.txt` and follow [Apple's per-app approval](https://support.apple.com/102445) if blocked. See [installation notes](docs/INSTALL.md).

## Interaction

Hands reach actual keys; one hand can operate the mouse while the other types. Naiwa can laugh, think, strike keys with kung-fu movements and type while reclining. Body motion continues during input. Automatic reactions and cursor gaze have independent saved toggles.

The cached WebGL mesh renderer achieved approximately 60 fps for the four Naiwa actions in a local Retina WKWebView replay. This is simulated input, not a claim about all hardware or host apps. [Validation and limitations](qa/naiwa/README.md) · [Performance](docs/PERFORMANCE.md).

## Development

Requires Node.js 22+, Rust 1.100.0 and [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```sh
npm ci
npm run test:motion
npm run build
npm run tauri:dev
```

`npm run build:preview` creates `dist-ggbond-preview/OddPet-preview.html`. See [development notes](docs/DEVELOPMENT.md). These are built-in renderers, not importable Live2D or unmodified KuroCat skin files.

## Privacy and licensing

This fork adds no input-text logging or telemetry. Key bubbles can be disabled. Inherited password detection does not cover every app. MCP defaults to disabled and should remain loopback-only. Updates are manual from this repository.

Software code is MIT-licensed with KuroCat attribution retained. **The code license grants no third-party character or trademark rights.** Character artwork is AI-assisted unofficial fan art. The OddPet logo is a separately created original mascot. See [NOTICE.md](NOTICE.md) and [ASSET_LICENSE.md](ASSET_LICENSE.md).
