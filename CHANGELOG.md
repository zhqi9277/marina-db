# Changelog

Notable changes to the Marina CLI and core, published as `@zhqi9277/marina-db`.
The desktop app keeps its own log in [`desktop/CHANGELOG.md`](desktop/CHANGELOG.md).

## [0.5.1] - 2026-12-10

### Fixed

- Neo4j 的插件目录不再建在 `engines/<major>/` 下面。该层会被版本扫描当成已安装版本，界面上凭空出现一条 `Neo4j plugins`，点启动报 `package payload for neo4j@plugins is missing (reinstall)`。插件目录改到 `etc/<major>/plugins`，版本扫描同时只接受数字开头的目录，旧安装里那条幽灵记录会直接消失。

## [0.5.0] - 2026-12-10

### Added

- 新增 Neo4j Community 引擎（`marina install neo4j@2025`）：数据、日志和 `neo4j.conf` 留在 `engines/` 之外，HTTP 监听 `<port>`、Bolt 监听 `<port + 1>`，首次启动前用 `neo4j-admin dbms set-initial-password` 写入凭据。
- 按需下载 JVM：安装不带解释器的引擎时先检测本机 Java，版本匹配直接复用；缺失时 CLI 与 TUI 弹出「下载 JRE / 下载 JDK / 使用已有 Java」的选择，桌面端在安装抽屉里弹同样的问题。选择记录在 `state.json`，运行时落在 `runtime/runtimes/<kind>/<major>/`，`marina doctor` 会报告解析结果。清单里没有对应的 JRE/JDK 条目（或清单不可达）时，直接向 Eclipse Temurin 解析并校验其官方 SHA-256。
- `marina install <db> --java jre|jdk|/path/to/java-home`，供非交互场景使用。

## [0.4.2] - 2026-12-08

### Fixed

- Windows 启动数据库不再弹出控制台窗口（如 `mysqld.exe` 的黑框）：服务进程不再以 `detached` 启动。Windows 上 `detached` 会映射为 `DETACHED_PROCESS`，使 `CREATE_NO_WINDOW` 失效、隐藏窗口不生效；Windows 本身不会随父进程退出而结束子进程，所以只有 POSIX 需要 `detached`。

## [0.4.1] - 2026-12-08

### Added

- 安装流程支持取消：`install()` 接受 `signal`，在下载与解压之间的阶段检查点生效；下载中断时保留 `.part` 文件，下次安装可续传，解压后取消会回滚未完成的版本目录（供桌面版「取消下载」使用）。

### Fixed

- Windows 启动数据库时不再弹出服务进程的控制台窗口，服务在隐藏窗口中运行。

## [0.4.0] - 2026-12-06

### Changed

- 版本号与 Marina Desktop 统一：CLI、npm 包和桌面版共用同一个版本号。此前 CLI 由发布流水线自动递增到 0.3.2，桌面版停在 0.1.x；npm 版本只能递增，所以统一版本号取 0.4.0，从这里起两边一起编号、一起发布。

## [0.3.0] - 2026-12-06

### Added

- 桌面版可在「关于软件 → 全局命令」中安装 `marina` 命令：使用桌面端内置的 CLI 和同一数据目录，任意终端都能控制数据库，桌面端不必常驻。

### Changed

- `marina about` 识别由桌面版提供的命令：安装方式显示 `desktop`，更新一栏提示 `bundled with Marina Desktop`。
- `marina upgrade` 对桌面版命令给出明确提示，引导通过桌面版更新。

## [0.2.0] - 2026-12-06

### Added

- `marina about`：当前版本、安装位置、npm 更新状态与随包更新日志，支持 `--json`、`--offline`。
- `marina changelog [--limit N]`：按版本查看随包发布的更新说明，支持 `--json`。
- `marina upgrade [--check]`：把 npm 安装的 Marina 升级到最新版本；Git checkout 会提示改用 `marina update`。

### Changed

- 新增 `CHANGELOG.md`，随 npm 包一起发布。

## [0.1.7] - 2026-12-06

### Fixed

- Windows 上并发创建运行时锁时，把 `EPERM`/`EACCES` 视为锁争用，不再直接失败。

## [0.1.6] - 2026-12-06

### Fixed

- 打包后的 macOS 应用缺少 Developer ID 时做 ad-hoc 签名，避免 Gatekeeper 报告「已损坏」。
- `marina --version` 改为读取 `package.json`，版本号只有一处来源。

## [0.1.5] - 2026-12-06

### Fixed

- Windows 下 `tar` 解压改用正斜杠传目标目录，避免盘符被当成远端主机。

## [0.1.4] - 2026-12-06

### Fixed

- 解压安装包时以压缩包所在目录为工作目录，修复 Windows 上的路径处理。

## [0.1.3] - 2026-12-06

### Fixed

- 修复 Windows 下 `tar` 解压被盘符当成远端主机的问题。

## [0.1.2] - 2026-12-06

### Added

- 桌面端三平台安装包构建，并作为 GitHub Release 资产发布。

### Docs

- 补充桌面版下载与各平台安装说明。

## [0.1.1] - 2026-12-06

### Added

- 桌面版安装包：Electron 外壳、独立工作进程与 Vue 管理界面。

## [0.1.0] - 2026-12-06

### Added

- 首次以 `@zhqi9277/marina-db` 发布：多引擎安装与切换、远程版本索引、服务生命周期、全屏 TUI 仪表盘。
