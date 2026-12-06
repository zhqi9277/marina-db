# Marina Desktop Changelog

安装包发布在 [GitHub Releases](https://github.com/zhqi9277/marina-db/releases)，标签为 `desktop-vX.Y.Z`。
CLI 与核心的变更记录在仓库根目录的 [`CHANGELOG.md`](../CHANGELOG.md)。

## [0.1.8] - 2026-12-06

### Changed

- 「关于软件 → 在线更新」改为在线更新流程：按钮为「立即更新」，下载中显示百分比，完成后原地显示「更新已就绪」与「安装更新」，不再使用「下载安装包 / 打开安装包」的说法。

### Fixed

- 修复「关于软件」点击更新时报 `An object could not be cloned.`：下载请求把 Vue 响应式对象直接传进 IPC，无法结构化克隆；现在发送普通对象。

## [0.1.7] - 2026-12-06

### Added

- 侧边栏新增「系统日志」页：主进程、内置 CLI worker 与渲染层的日志统一收集，按 `debug` / `info` / `success` / `warn` / `error` 分级着色，支持等级筛选、关键字搜索、跟随最新、复制与清空；最多保留 2000 条，重启后清空。
- 「系统诊断」重做：顶部显示通过/异常数量与检查时间，检查项使用中文标签并保留原始键名，异常项置顶并给出排查建议，结果值可换行和一键复制。

### Changed

- 「系统诊断」的常见结果值改为中文（如「无外部端口占用」「未安装引擎，无需检查」），首次进入显示骨架屏。

### Fixed

- 安装不再无限转圈：安装过程按下载、校验、解压、初始化数据目录、首次启动检查分阶段上报，抽屉显示阶段文字、确定/不确定进度条与已用时，完成后任务栏条目自动消失，失败时弹出具体错误。

## [0.1.6] - 2026-12-06

### Changed

- 安装抽屉的「本地安装包」改为可选开关，开启后可用系统文件选择器挑选 `.tar.gz` / `.tar.xz` / `.zip` 包，平时保持从官方版本目录下载。

## [0.1.5] - 2026-12-06

### Fixed

- 修复打包后启动崩溃：`resources` 缺少 `package.json`，内置 CLI 读取版本号时报 `ENOENT`。安装包现在同时携带 `package.json` 与 `CHANGELOG.md`，桌面版内置的 `marina --version`、`marina about` 也能正常读取版本和更新日志。

## [0.1.4] - 2026-12-06

### Added

- 「关于软件 → 全局命令」：一键安装 `marina` 启动器，使用桌面端内置 CLI 与同一数据目录，任意终端都能控制数据库，桌面端不必常驻。
  - macOS/Linux 写入 `~/.local/bin/marina`（不可写时用 `~/bin`），不在 PATH 时给出提示。
  - Windows 写入 `%LOCALAPPDATA%\Marina\bin\marina.cmd` 并加入用户 PATH。
- Marina 移动或重装后，命令状态会提示重新安装；AppImage 使用原始文件路径，临时挂载点变化不影响启动器。

### Changed

- 实例详情：连接信息改为原地编辑端口、账号和密码，移除重复的设置表单，开机启动移到实例卡片。
- 抽屉关闭按钮扩大到 40×40，图标放大并加悬停底色，更容易点中。
- `marina about` 识别桌面版命令（安装方式 `desktop`，更新提示 `bundled with Marina Desktop`），`marina upgrade` 引导通过桌面版更新。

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
