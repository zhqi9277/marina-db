# Marina Desktop Changelog

安装包发布在 [GitHub Releases](https://github.com/zhqi9277/marina-db/releases)，标签为 `desktop-vX.Y.Z`。
CLI 与核心的变更记录在仓库根目录的 [`CHANGELOG.md`](../CHANGELOG.md)。

## [0.1.3] - 2026-12-06

### Added

- 「关于软件」页面：当前版本、运行环境、数据目录与随包更新日志，可在界面内切换语言。
- 在线更新：检查 `desktop-v*` 发布、下载匹配当前平台的安装包并打开安装器。
- 主进程新增应用信息与打开安装包的受限通道，只允许 Marina 的发布页和下载目录。

### Changed

- 桌面更新改为直接读取 GitHub Releases，不再依赖 electron-updater。

## [0.1.2] - 2026-12-06

### Fixed

- 未配置 Developer ID 时对 macOS 应用做 ad-hoc 签名，首次打开不再提示「已损坏」。

### Changed

- 三平台安装包随 `desktop-v*` 标签发布，Windows 提供 NSIS 安装器，Linux 提供 AppImage。

## [0.1.1] - 2026-12-06

### Fixed

- 自定义数据目录页不再让卸载器脚本编译出未引用的函数。

## [0.1.0] - 2026-12-06

### Added

- 首个桌面版：Electron 外壳、Vue 3 管理界面、数据库安装与启停、日志与连接信息、系统诊断。
- 单实例锁、托盘常驻、外链在应用内窗口打开。
