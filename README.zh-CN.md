<p align="center">
  <img src="assets/logo.png" alt="marina logo" width="112">
</p>

<h1 align="center">Marina — 本地数据库的码头</h1>

<p align="center">
  <a href="./README.md" lang="en">English</a> · <strong>简体中文</strong>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@zhqi9277/marina-db"><img src="https://img.shields.io/npm/v/@zhqi9277/marina-db.svg" alt="npm 版本"></a>
  <a href="https://github.com/zhqi9277/marina-db/actions/workflows/test.yml"><img src="https://github.com/zhqi9277/marina-db/actions/workflows/test.yml/badge.svg" alt="测试状态"></a>
  <img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="许可证">
</p>

<p align="center">
  仓库：<a href="https://github.com/zhqi9277/marina-db">github.com/zhqi9277/marina-db</a> ·
  <a href="https://gitee.com/zhqi9277/marina">Gitee</a> ·
  <a href="https://cnb.cool/zhqi9277/marina">CNB</a> ·
  国内由 <a href="https://atomgit.com/zhqi92771/marina">AtomGit</a> 托管 ·
  License: MIT · Node ≥ 18.17
</p>

> 每个数据库引擎占一个泊位：`up` 靠岸、`down` 离岸、`use` 换船（换版本）。
> 码头有泊位号，数据库有端口号。

Marina 是一个零依赖的本地数据库管理器：**装版本、切版本、启停服务、改端口/账号/密码、看日志**，
全部围绕一个隔离的 `runtime/` 目录完成，不碰系统的包管理器，也不需要 root。

Marina 支持 **9 种引擎**，覆盖关系型数据库、文档数据库、键值存储、缓存、向量数据库和图数据库。Qdrant 和 Milvus Standalone 也可以通过同一套命令安装和启停。Neo4j 不自带 JVM，安装时会检测本机 Java，缺失时先让你选择下载 JRE 还是 JDK。[查看支持的数据库](#支持的数据库)

<p align="center">
  <img src="assets/screenshots/dashboard.png" alt="Marina 桌面版仪表盘" width="880">
</p>

---

## 目录

- [下载与发行版](#下载与发行版)
- [1. 特性](#1-特性)
- [2. 快速开始](#2-快速开始)
- [3. 目录与状态](#3-目录与状态)
- [4. 版本从哪来](#4-版本从哪来)
- [5. 平台支持](#5-平台支持)
- [6. 把 marina 变成命令](#6-把-marina-变成命令)
- [7. 命令参考](#7-命令参考)
- [8. 全屏面板](#8-全屏面板)
- [9. 端口 / 账号 / 密码](#9-端口--账号--密码)
- [10. 项目锁版本与 shims](#10-项目锁版本与-shims)
- [11. 安装流程](#11-安装流程)
- [12. 各引擎差异](#12-各引擎差异)
- [13. 数据、备份与迁移](#13-数据备份与迁移)
- [14. 故障排查](#14-故障排查)
- [15. 开发与测试](#15-开发与测试)
- [16. 已知限制](#16-已知限制)
- [17. 安全说明](#17-安全说明)

---

## 下载与发行版

| 组成 | 发布形式 |
| --- | --- |
| CLI 与核心 | npm 包 [`@zhqi9277/marina-db`](https://www.npmjs.com/package/@zhqi9277/marina-db)，以及标签为 `v*` 的 GitHub Releases |
| 桌面版 | 标签为 `desktop-v*` 的 GitHub Releases：macOS arm64/x64 的 `.dmg`、Windows x64 的 `.exe`、Linux x64 的 `.AppImage`，并附 `latest*.yml` 更新清单 |
| 引擎包 | `engines-<数据库>` Release，发布清单直接引用这些归档 |

桌面安装包由 CI 在 macOS 15、Windows Server 2022、Ubuntu 22.04 上构建。CLI 与桌面版共用一个版本号、一起发布：CLI 用标签 `vX.Y.Z`，安装包用 `desktop-vX.Y.Z`。更早的 CLI 版本由发布流水线自动递增，npm 上的 0.3.2 即由此而来。[全部发行版](https://github.com/zhqi9277/marina-db/releases) · [桌面安装包](https://github.com/zhqi9277/marina-db/releases?q=desktop)

### 桌面版安装

安装包在[桌面发行版](https://github.com/zhqi9277/marina-db/releases?q=desktop)里：打开最新的 `desktop-v` 一条，展开 **Assets** 下载对应平台的文件。

- **macOS**：`Marina-<version>-mac-arm64.dmg`（Apple Silicon）或 `Marina-<version>-mac-x64.dmg`（Intel）。打开镜像，把 Marina 拖进 Applications。
- **Windows**：`Marina-<version>-win-x64.exe`。安装向导有程序目录和数据目录两页；数据目录页可直接编辑完整路径，升级时沿用上次的选择，存在 `D:` 盘时默认 `D:\Marina`，否则 `%LOCALAPPDATA%\Marina`。
- **Linux**：`Marina-<version>-linux-x86_64.AppImage`，加执行权限后直接运行，没有安装步骤。

安装包暂未代码签名：macOS 第一次打开需右键选择「打开」；Windows 在 SmartScreen 中选「更多信息 → 仍要运行」。macOS 若提示「已损坏」，清一次隔离标记再打开：

```sh
xattr -dr com.apple.quarantine /Applications/Marina.app
```

### 数据目录与在线更新

桌面版不把数据库放在安装目录里，装新版本不会删掉数据。默认位置为 macOS 的 `~/Library/Application Support/Marina`、Linux 的 `~/.local/share/marina`（或 `$XDG_DATA_HOME/marina`）、Windows 在安装向导未指定时的 `%APPDATA%\Marina`。macOS 与 Linux 首次启动会弹窗选择目录，Windows 取安装向导里的选择；旧版留在 `resources/runtime` 的数据会自动迁移过去。`MARINA_HOME` 环境变量优先级最高。

「关于软件 → 数据目录」显示完整路径、可复制，也可以用「更改数据目录…」迁移（迁移前先停掉正在运行的数据库）。「关于软件 → 在线更新」检查 `desktop-v*` 发行版，下载对应平台的完整安装包（约 100MB），校验字节数后打开；数据目录和已装的数据库不受影响。

「关于软件 → 全局命令」可以安装 `marina` 启动器：它用桌面版内置的 CLI 和同一数据目录（通过 `MARINA_HOME`），终端里也能管理数据库，桌面版不必常驻。macOS/Linux 写到 `~/.local/bin/marina`（或 `~/bin/marina`）并给出需要加入的 `PATH` 行；Windows 写到 `%LOCALAPPDATA%\Marina\bin\marina.cmd` 并追加到用户 `PATH`。

### 界面预览

桌面版把 CLI 的事做成界面，并补上终端不擅长的部分：一次装多个引擎、在下载列表里看进度、取消或重试任务、点顶部「N 运行中」直接打开实例。

| 数据库与版本 | 系统诊断 |
| --- | --- |
| <img src="assets/screenshots/versions.png" width="430" alt="按系列分组的版本列表，可安装、查看详情、看日志、切换和卸载"> | <img src="assets/screenshots/doctor.png" width="430" alt="平台、Node、tar、依赖库与端口占用的检查结果"> |
| **系统日志** | **偏好设置** |
| <img src="assets/screenshots/system-log.png" width="430" alt="主进程、内置 CLI worker 与渲染层日志，按等级筛选"> | <img src="assets/screenshots/settings.png" width="430" alt="语言与主题设置"> |
| **关于软件** | |
| <img src="assets/screenshots/about.png" width="430" alt="版本、数据目录、全局命令状态与随包更新日志"> | |

---

## 1. 特性

- **零依赖**：只用 Node 内置模块，`npm test` 不需要装任何东西，也没有构建步骤。
- **预编译引擎**。`marina remote` 读取 GitHub 发布清单，显示适配本机的版本。
- **多版本共存**：`engines/<db>/<major>/<version>/`，同一 major 下可装多个小版本，
- **装完即用**：下载 → 校验 → 解压 → 生成配置 → 初始化 datadir → 首次启动完成
  root 初始化 → 停止；之后 `start` 即可。
- **服务生命周期**：start / stop / restart / status / logs / port / auth，
  支持 `--all`、面板里的全部开启/关闭。
- **全屏面板**：TTY 下直接 `marina`，左右两栏，键盘驱动；Claude 风格暖橙配色。
- **桌面版界面**：与 CLI 共用同一套核心，支持同时下载多个引擎、下载列表看进度、取消与重试、顶部运行中实例列表、系统日志与系统诊断。
- **实例配置**。可在面板修改端口。对于由 Marina 管理凭据的引擎，还可修改账号和密码。MySQL 系会同步服务端凭据。
- **登录自启**：`a` / `A` 或 `marina autostart`，macOS LaunchAgent、Linux systemd --user、Windows 登录计划任务。
- **本地隔离**：只监听 `127.0.0.1`，socket、pid、日志、数据全在 `runtime/` 下，删除即清理。
- **可迁移**：配置不保存绝对路径，移动仓库前先停止服务；搬到新位置后直接启动即可。

Marina **不做**的事：开机自启（只做登录自启，见第 13 节）、远程管理、集群/复制。

---

## 2. 快速开始

### 2.1 要求

- Node.js **≥ 18.17**
- macOS 15、Ubuntu 22.04 或 Windows Server 2022。架构见[平台支持](#5-平台支持)。
- ARM64 鸿蒙电脑请按[原生数据库实验适配](#鸿蒙电脑原生数据库)构建、签名和安装。
- 安装时需要为下载归档和解压后的文件预留磁盘空间。

### 2.2 安装命令

```bash
# 方式 0（最简单）：从 npm 全局安装，之后可用 marina upgrade 升级
npm install -g @zhqi9277/marina-db
marina --version

# 以下方式适用于源码 checkout
git clone https://github.com/zhqi9277/marina-db.git
cd marina-db

# 方式 A：装到 ~/.local/bin，无需 sudo
bash scripts/install-cli.sh
exec zsh
marina --version

# 方式 B：npm link
npm link

# 方式 C：只对当前 shell 生效
export PATH="$PWD/bin:$PATH"
```

详见[第 6 节](#6-把-marina-变成命令)。

**一行安装**（macOS / Linux）：

```bash
curl -fsSL https://raw.githubusercontent.com/zhqi9277/marina-db/main/scripts/install.sh | sh
```

脚本检查 Node.js ≥ 18.17，装到 `$HOME/.local`，不需要 sudo，并在需要时打印 `PATH` 配置。用 `MARINA_VERSION=0.6.0` 可锁定版本。

Homebrew 用户可执行 `brew install zhqi9277/tap/marina`。新版本发布时从 npm tarball 生成 formula：

```bash
url=$(npm view @zhqi9277/marina-db@0.6.0 dist.tarball)
sha=$(curl -fsSL "$url" | shasum -a 256 | cut -d' ' -f1)
node scripts/homebrew-formula.mjs --version 0.6.0 --sha256 "$sha"
```

### 在 GitHub Actions 中使用

`setup-marina` 从 npm 安装已发布的 CLI，并让后续步骤可以直接调用 `marina`。引擎包在首次使用时下载。

```yaml
- id: marina
  uses: zhqi9277/marina-db/.github/actions/setup-marina@v0.6.0
  with:
    version: latest        # 或精确版本，例如 0.6.0
- run: |
    marina install redis@7
    marina start redis@7
    echo "已安装 ${{ steps.marina.outputs.version }}"
```

### 2.3 装第一个数据库

```bash
marina remote                 # 各引擎的可用版本数、最新版本和已安装版本
marina remote mysql           # 某个引擎的完整版本表
marina install mysql@8.4      # 指定 major 或完整版本
marina install redis          # 不写版本 → TTY 里从列表选
marina start mysql@8.4
marina start mysql redis          # 一次启动多个
marina exec mysql@8.4 -- -e "select version()"
marina ls
```

向量数据库也使用同一套命令。以下示例启动 Qdrant 并检查服务是否就绪。

```bash
marina remote qdrant
marina install qdrant@1
marina start qdrant@1
curl -fsS http://127.0.0.1:6333/readyz
```

使用 Milvus Standalone 时，先运行 `marina remote milvus`，在有可用构建的机器上安装并启动 `milvus@3`。

### 2.4 打开面板

```bash
marina            # TTY 进入全屏面板；管道/CI 下打印帮助，不会卡住
```

面板结构：

```
╭─ 🍊 marina 0.1.0 ───────────────────────── 6 installed ` runtime/ ─╮
│ DATABASES                  │ DETAIL                                │
├────────────────────────────┴──────────────────────────────────────┤
│▸ MySQL      8.4.11   ● 3306│ MySQL 8.4.11                          │
│  MariaDB    11.4.13  ○ 3307│ state    ● running                    │
│  PostgreSQL 17.11    ○ 5432│ port     127.0.0.1:3306               │
│  ...                       │ account  root                         │
│                            │ password root                         │
├────────────────────────────┴──────────────────────────────────────┤
│ ↑↓ move  enter actions  s/x/r start/stop/restart  S/X all  ...    │
│ ` ready                                                           │
╰───────────────────────────────────────────────────────────────────╯
```

---

## 3. 目录与状态

默认运行时根目录是**仓库下的 `runtime/`**（可写时）；用 `MARINA_HOME` 可以改到别处，
从全局 npm 安装时回退到 `~/.marina`。

```
runtime/
  engines/<db>/<major>/<version>/   解压后的引擎文件
  data/<db>/<major>/                datadir，升级不覆盖
  etc/<db>/<major>/                 生成的配置（my.cnf / redis.conf / mongod.conf …）
  logs/<db>/<major>.log
  run/<db>-<major>.pid|.sock|.service.json  进程、套接字与实际运行版本
  runtimes/<kind>/<major>/<version>/ 按需下载的 JVM（JRE 或 JDK）
  cache/<db>/<version>/*.tar.gz     已校验的下载缓存
  shims/<bin>                       PATH shims
  state.json                        激活版本、端口、设置
  state.lock                        写入 state.json 时的目录锁（退出即删）
```

`state.json` 的大致结构：

```json
{
  "version": 1,
  "active": { "mysql": "8.4.11", "redis": "7.4.11" },
  "selected": { "mysql:8.4": "8.4.11", "redis:7": "7.4.11" },
  "ports": { "mysql:8.4": 3306, "redis:7": 6379 },
  "settings": {
    "mysqlRootPassword": "root",
    "instanceAccounts": {
      "mysql:8.4": { "user": "root", "password": "root" },
      "postgres:17": { "user": "postgres", "password": null }
    }
  }
}
```

- `active`：每个引擎在未指定版本时使用的默认版本。
- `selected`：每条 `engine:major` 版本线选择的版本。正在运行的版本由运行记录和进程信息确定。
- `ports`：按 `engine:major` 存端口，同一 major 的多个小版本共用一个端口。
- `settings.instanceAccounts`：按 `engine:major` 存账号密码。旧版的 `settings.accounts` 和 `mysqlRootPassword` 继续作为兼容默认值。
- 删除 `state.json` 不会删数据，但会丢失激活版本、端口和凭据设置。
- 写入用 `runtime/state.lock` 目录锁 + 临时文件 rename 原子替换：两个 marina 进程同时改端口/自启不会互相覆盖；
  进程崩溃遗留的锁按 pid 与锁龄自动回收。
- `state.json` 以 `0600` 权限保存（密码明文，见第 17 节）。

---

## 4. 版本从哪来

默认清单存放在 GitHub 的 `engine-catalog` 分支，归档由 [GitHub Releases](https://github.com/zhqi9277/marina-db/releases) 提供。`marina remote` 和终端面板仅列出本机可安装的版本。指定完整版本时精确匹配，指定系列时选择最新补丁，非交互式省略版本时优先使用引擎的默认系列。

执行 `marina remote`、打开版本面板、按 `g` 刷新或解析远程安装目标时，Marina 都会实时请求清单。请求失败时会显示错误。若指定版本缺失，安装命令会列出可用版本。

`MARINA_CATALOG_FILE=/path/manifest.json` 或 `MARINA_CATALOG_URL=https://example.test/manifest.json` 可覆盖默认清单。已有归档可用 `marina install redis@7.4.11 --file /path/to/archive.tar.gz` 直接安装。

国内访问 `raw.githubusercontent.com` 较慢时，可使用 Gitee 上的清单镜像：

```bash
export MARINA_CATALOG_URL=https://gitee.com/zhqi9277/marina/raw/engine-catalog/manifest.json
marina remote
```

该镜像只加速清单读取，清单里的归档直链仍指向 GitHub Releases。完全离线时请提前下载校验过的归档，再用 `--file` 安装。自建镜像时保持文件名、大小和 SHA-256 与正式清单一致，并把 `MARINA_CATALOG_URL` 或 `MARINA_CATALOG_FILE` 指向自己的清单。

---

## 5. 平台支持

### 支持的数据库

| 引擎 | 类型 | CLI 名称 | 默认端口 | 已发布版本示例 |
|---|---|---|---|---|
| MySQL | 关系型 | `mysql` | 3306 | 5.6.51、5.7.44、8.4.13 |
| MariaDB | 关系型 | `mariadb` | 3307 | 10.6.28、10.11.20、11.4.14 |
| PostgreSQL | 关系型 | `postgres` | 5432 | 14.25、17.12、18.7 |
| MongoDB | 文档 | `mongodb` | 27017 | 6.0.30、7.0.48、8.0.38 |
| Redis | 键值 | `redis` | 6379 | 6.2.24、7.4.12、8.6.7 |
| Memcached | 缓存 | `memcached` | 11211 | 1.5.22、1.6.8、1.6.45 |
| Qdrant | 向量 | `qdrant` | 6333 | 1.20.2 |
| Milvus Standalone | 向量 | `milvus` | 19530 | 3.0.6 |
| Neo4j Community | 图 | `neo4j` | 7474 | 2025.05.1 |

运行 `marina remote` 查看本机可用版本的概览，或用 `marina remote <db>` 列出指定引擎的所有可用版本。[发布清单](https://github.com/zhqi9277/marina-db/blob/engine-catalog/manifest.json)

### 构建与验收环境

| 平台 | 目标架构 | 验收环境 |
|---|---|---|
| macOS | Apple Silicon、Intel | macOS 15 |
| Linux | x64、ARM64 | Ubuntu 22.04 |
| Windows | x64 | Windows Server 2022 |

发布包随引擎和版本而异。Qdrant 已覆盖上表的 5 个构建目标。Milvus Standalone 3.0.6 提供 Linux x64 和 macOS Apple Silicon 包。MySQL 5.6.51 和 5.7.44 也提供 Apple Silicon 原生包。

### 鸿蒙电脑原生数据库

`main` 分支提供 ARM64 鸿蒙电脑的原生 CLI 实验适配，使用 DevEco 工具提供的 Node.js（`openharmony/arm64`）。Redis 7.4.11、PostgreSQL 17.11、Memcached 1.6.45 和 MariaDB 11.4.13 已完成交叉编译。鸿蒙安装包尚未进入公开清单，请自行构建并签名后用 `marina install --file` 安装。真机验收仍待完成，鸿蒙暂不支持登录自启。[华为原生 Node.js 设置](https://developer.huawei.com/consumer/cn/doc/harmonyos-guides/ide-deveco-code-install/)

用鸿蒙 SDK 的 `native` 目录和对应的源码归档交叉编译。Memcached 的 `libevent` 将静态链接进服务端，PostgreSQL 客户端从安装目录中的 `lib/` 查找共享库。

```bash
export MARINA_OHOS_SDK_NATIVE=/path/to/sdk/native
bash scripts/build-engine.sh redis \
  /path/to/redis-7.4.11.tar.gz "$PWD/dist/redis-7.4.11-openharmony-arm64"
bash scripts/build-engine.sh postgres \
  /path/to/postgresql-17.11.tar.gz "$PWD/dist/postgresql-17.11-openharmony-arm64"
bash scripts/build-engine.sh memcached \
  /path/to/memcached-1.6.45.tar.gz "$PWD/dist/memcached-1.6.45-openharmony-arm64" \
  /path/to/libevent-2.1.12-stable.tar.gz
```

MariaDB 使用为鸿蒙编译的 OpenSSL 和宽字符 ncurses 静态库。此构建使用内置存储引擎与模拟异步 I/O。

```bash
MARINA_OPENSSL_ROOT=/path/to/ohos-openssl MARINA_OHOS_NCURSES_ROOT=/path/to/ohos-ncurses \
  bash scripts/build-engine.sh mariadb \
  /path/to/mariadb-11.4.13.tar.gz "$PWD/dist/mariadb-11.4.13-openharmony-arm64"
```

按华为文档签名 `bin/` 和 `lib/` 中的 ELF 可执行文件与共享库。将签名后的文件保留在原路径并打包。下面用 Redis 演示。 [华为二进制签名工具](https://developer.huawei.com/consumer/cn/doc/HarmonyOS-guides/binary-sign-tool/)

```bash
tar -czf redis-7.4.11-openharmony-arm64.tar.gz -C dist/redis-7.4.11-openharmony-arm64 .
```

在鸿蒙电脑的开发终端，从 Marina 仓库根目录运行以下命令。第一条应输出 `openharmony/arm64`，连接测试应返回 `PONG`。

```sh
node -p 'process.platform + "/" + process.arch'
export MARINA_HOME="$(mktemp -d "$HOME/.marina-harmonyos.XXXXXX")"
node bin/marina.js install redis@7.4.11 --file ./redis-7.4.11-openharmony-arm64.tar.gz --port 16379
node bin/marina.js start redis@7.4.11
node bin/marina.js exec redis@7.4.11 -- ping
node bin/marina.js stop redis@7.4.11
```

---

## 6. 把 marina 变成命令

项目不会自动进 PATH，直接敲 `marina` 会 `command not found`（zsh 也不搜索当前目录）。

**A. 安装到 `~/.local/bin`（推荐，无需 sudo）**

```bash
bash scripts/install-cli.sh
exec zsh
marina --version
```

脚本生成 `~/.local/bin/marina`，直接运行当前 checkout（改代码立即生效）。
仓库搬家后重跑一次；`MARINA_BIN_DIR=/usr/local/bin bash scripts/install-cli.sh` 可改目标目录。

**B. npm link**

```bash
npm link        # nvm 用户同样不需要 sudo
```

**C. 临时生效**

```bash
export PATH="$PWD/bin:$PATH"
# 或者直接
./bin/marina --version
```

### 更新 Marina CLI

`marina about` 显示当前版本、安装位置、npm 上是否有新版本，以及随当前版本发布的更新日志；`marina upgrade` 安装最新的 npm 版本：

```bash
marina about                 # 版本、安装位置、更新状态、最近变更
marina about --offline       # 同上，但不访问 npm registry
marina changelog --limit 5   # 查看随包发布的更新日志
marina upgrade --check       # 与 npm 上的版本比对
marina upgrade               # 安装最新 npm 版本
```

Git checkout 用 Git 更新：

```bash
marina update --check   # 比对当前提交与 GitHub main
marina update           # 将 Marina 使用的 checkout 快进到 GitHub main
```

这两个命令适用于 Git checkout、安装脚本生成的启动器和 `npm link`，可在任意目录执行。更新要求本地 `main` 能安全快进，受跟踪文件干净。更新保留 Git 远程设置、数据库数据和正在运行的服务。加 `--json` 可查看完整提交号。`marina upgrade` 遇到 Git checkout 会拒绝执行并提示改用 `marina update`。

如果旧版还没有 `update`，在它使用的 checkout 中执行一次 `git pull --ff-only https://github.com/zhqi9277/marina-db.git main`，之后即可使用自更新。通过 npm 安装的软件包请用 npm 升级。

---

## 7. 命令参考

### 版本发现与安装

| 命令 | 说明 |
|---|---|
| `marina remote` | 各引擎的可用版本数、最新版本和已安装版本 |
| `marina remote <db>` | 逐行列出可用版本，用 `->` 标记当前激活版本 |
| `marina remote <db> --major 8.0` | 只看某个 major |
| `marina remote <db> --installed` | 只列已安装 |
| `marina remote --json` | 机器可读输出 |
| `marina install <db>[@ver]` | 下载、校验、解压、初始化、写配置；默认切换 active |
| `marina install <db> --port 6380` | 安装时指定端口 |
| `marina install <db>@<ver> --file <pkg>` | 用本地包离线安装 |
| `marina install <db>@<ver> --no-use` | 装完不切换 active |

### 版本切换

| 命令 | 说明 |
|---|---|
| `marina use <db>@<ver>` | 切换激活版本并更新 state |
| `marina use <db>@<ver> --restart` | 切换后顺便重启 |
| `marina use` | 读取最近的 `.marinarc` 批量应用 |
| `marina current` | 显示激活版本与项目 pin |
| `marina ls` | 已安装版本 + 状态 + 端口 |

### 服务生命周期

| 命令 | 说明 |
|---|---|
| `marina start <db>[@ver]` | 启动；`--all` 启动各引擎的默认版本 |
| `marina stop <db>[@ver]` | 停止；省略完整版本时操作当前实例实际运行的版本，`--all` 覆盖所有已装版本线 |
| `marina restart <db>[@ver]` | 重启 |
| `marina status [db...]` | 一个或多个；`--json` 含 `auth` |
| `marina logs <db> --lines 200` | 日志尾部 |
| `marina config <db>` | 配置路径 |
| `marina doctor` | 环境自检；失败项给出修复建议；`--json` 输出检查项与 `hint` |

### 配置与凭据

| 命令 | 说明 |
|---|---|
| `marina port <db> [N]` | 读/改端口；自动重写配置，运行中自动重启 |
| `marina auth <db>` | 查看账号、密码、认证方式 |
| `marina auth <db> <user> <password>` | 修改并尽量同步服务端 |

| `marina rm <db>[@ver]` | 卸载版本；`--purge` 连 datadir |

### 客户端与工具

| 命令 | 说明 |
|---|---|
| `marina exec <db> -- <args>` | 用该版本客户端执行，自动带账号/端口/socket |
| `marina which <bin>` | 解析客户端二进制路径 |
| `marina shims` | 生成 `<runtime>/shims/*` |
| `marina shellenv` | `eval "$(marina shellenv)"` |
| `marina env --format dotenv` | 输出当前实例的 `.env` 连接串；也支持 `table`（默认）和 `json` |
| `marina backup <db> [file]` | 用引擎自带工具导出备份；省略 `file` 时写入 `<runtime>/backups/` |
| `marina restore <db> <file>` | 从备份文件恢复 |
| `marina menu` | 等价于直接 `marina` |
| `marina completion bash\|zsh\|fish` | 输出对应 Shell 的补全脚本 |

备份与恢复当前覆盖 MySQL、MariaDB、PostgreSQL 与 MongoDB；其他引擎会提示没有随包提供托管 dump 工具。

### Shell 补全

```sh
source <(marina completion bash)   # bash
source <(marina completion zsh)    # zsh
marina completion fish | source    # fish
```

### 全局 flags

```
--json        机器可读
--force       重写配置 / 重新解压
--all         所有已安装数据库
--purge       连 datadir 一起删
--use/--no-use  安装后是否切换 active
--major M --installed  过滤 remote 列表
--port N --file PATH --version V --lines N --user U --password P
--format table|dotenv|json  marina env 的输出格式
```

### 环境变量

| 变量 | 默认 | 作用 |
|---|---|---|
| `MARINA_HOME` | 仓库 `runtime/`（可写时）或 `~/.marina` | 运行时根目录 |
| `MARINA_CATALOG_FILE` | — | 覆盖默认 GitHub 清单（本地 JSON） |
| `MARINA_CATALOG_URL` | — | 覆盖默认 GitHub 清单（HTTP） |
| `MARINA_DEBUG` | — | CLI 打印完整错误栈 |

---

## 8. 全屏面板

TTY 下 `marina` 进入面板；非 TTY 打印帮助，避免 CI 卡住。状态每 2.5 秒刷新。

<p align="center">
  <img src="assets/screenshots/terminal.png" alt="Marina 全屏面板：左侧是已装引擎与端口，右侧是选中实例的状态、账号与路径" width="880">
</p>

| 动作菜单 | 版本列表 |
| --- | --- |
| <img src="assets/screenshots/tui-actions.png" width="430" alt="全屏面板的动作菜单：启动、停止、自检、改端口、看日志"> | <img src="assets/screenshots/tui-versions.png" width="430" alt="全屏面板的版本列表：已安装版本与远程可装版本"> |

### 按键

| 键 | 作用 |
|---|---|
| `↑ ↓` / `j k` | 移动选择 |
| `enter` | 打开 ACTIONS 菜单 |
| `s` / `x` / `r` | 启动 / 停止 / 重启当前库 |
| `S` / `X` | 全部开启 / 全部关闭 |
| `v` | 版本列表：已安装可激活，远程版本可安装 |
| `l` | 日志（↑↓ 滚动、PgUp/PgDn、`r` 重载） |
| `c` | 打印配置路径 |
| `y` | 打印客户端命令 |
| `d` | doctor 自检视图（`g` 重跑） |
| `a` / `A` | 当前库 / 全部库：切换登录自启 |
| `g` | 刷新 |
| 数字键 | 跳到对应数据库 |
| `?` | 键位帮助 |
| `q` | 退出 |

### ACTIONS 菜单

| 操作 | 说明 |
|---|---|
| Start / Stop / Restart | 当前库 |
| Start all / Stop all | 所有已安装库，逐个执行，失败会列第一条错误 |
| Doctor | 本地自检（platform / node / tar / MARINA_HOME / libs / ports） |
| Change port | 输入新端口，自动重写配置，运行中自动重启 |
| Set user | 输入新账号；MySQL 系会创建用户并授权 |
| Set password | 掩码输入；MySQL 系执行 `ALTER USER`，Redis 写 `requirepass` |
| Show logs / Versions / Config / Client | 与快捷键等价 |
| Back | 返回 |

### 输入界面

- `enter` 应用，`esc` 取消，`backspace` 删除，`ctrl-u` 清空
- 密码用 `•` 掩码；空值表示清除密码
- 应用期间显示 spinner，完成后回到 DETAIL 并刷新

### 颜色

- 已下载的库名：**Claude 橙**
- 未下载：灰色 + `not inst.` + 黄色 `↓`
- 版本列表：`◉` 绿色 = 已安装，`↓` 黄色 = 可下载
- 状态：`●` 运行、`◐` degraded、`○` 停止、`◌` 非激活、`◑` 端口被占

---

## 9. 端口 / 账号 / 密码

每个实例的凭据按 `engine:major` 存在 `state.json → settings.instanceAccounts`，
`marina status`、面板 DETAIL、`marina auth` 都读同一份。

| 引擎 | 默认账号 | 默认密码 | 修改密码时的行为 |
|---|---|---|---|
| MySQL | `root` | `root` | 运行中执行 `ALTER USER`；改用户名会 `CREATE USER` + 授权 |
| MariaDB | `root` | `root` | 同上 |
| PostgreSQL | `postgres` | 无（trust） | 运行中执行 `ALTER ROLE`，但 pg_hba 仍是 trust，密码不会强制校验 |
| Redis | — | 无 | 写入 `requirepass` 并重启；client/probe/stop 自动带 `-a` |
| MongoDB | — | 无 | 只保存；client 会带 `-u/-p`，marina 不开启 `--auth` |
| Memcached | — | 无 | 只保存（引擎本身无认证） |
| Neo4j | `neo4j` | `marina1234` | 首次启动前由 `neo4j-admin dbms set-initial-password` 写入；之后改密码只保存 |

注意事项：

- **MySQL / MariaDB / PostgreSQL 停止时拒绝改密码**：服务端没运行就无法 `ALTER`，
  强行保存会让 marina 用新密码去探活/停止，反而更糟。先 `start`，再改。
- 改端口会校验端口，重写配置，并在需要时重启实例。成功后保存端口，失败时尝试恢复原配置和进程。
- MySQL 系和 PostgreSQL 的服务端更新成功后保存凭据。Redis 在写入配置以及必要的重启成功后保存。
- 密码以**明文**存在 `state.json`，也会在 TUI/CLI 里显示 —— 这是本机开发工具，别用它管生产库。

---

## 10. 项目锁版本与 shims

### `.marinarc`

在项目根放一个 JSON，最简单的形式只记录版本：

```json
{ "mysql": "8.4", "redis": "7" }
```

扩展的 `services` 形式还能声明端口、`marina up` 是否启动，以及启动后执行的 SQL 文件。SQL 路径相对 `.marinarc`：

```json
{
  "services": {
    "mysql": {
      "version": "8.4",
      "port": 3307,
      "start": true,
      "init": ["db/schema.sql"]
    },
    "redis": "7"
  }
}
```

```bash
cd my-project
marina use            # 按 .marinarc 切换版本
marina up             # 应用端口，启动 start:true 的服务，并执行 init SQL
marina current        # 显示当前版本与项目配置
marina init           # 根据项目文件生成 .marinarc；已有文件需加 --force
```

`marina use` 和 `marina up` 都会向上查找最近的 `.marinarc`。`marina init` 会读取 `package.json`、Python 依赖、`go.mod`、`.env` 和常见的 `schema.sql` 文件。

### shims

```bash
eval "$(marina shellenv)"      # 把 <runtime>/shims 放进 PATH
mysql -uroot -proot -e "select 1"
redis-cli ping
```

shim 会根据“当前激活版本 + 该 major 的端口/socket”把命令转给正确的客户端二进制，
换版本后不需要重新 `source`。

---

## 11. 安装流程

从清单选择版本，下载并校验归档，再解压至 `engines/<db>/<major>/<version>/`。Marina 初始化数据目录、完成首次启动及账号初始化后停止服务。安装成功会切换活动版本，`--no-use` 保留当前选择。

- 主要版本目录决定数据和配置的路径，例如 MySQL `8.4.11→8.4`、PostgreSQL `17.11→17`、Redis `7.4.11→7`。
- 已有配置默认保留。同一版本线已有服务运行时，安装保留运行中的进程，`status` 可区分已选择版本和正在运行版本。
- 版本目录缺少可执行文件时重新解包。解包失败会清理暂存目录。`--force` 可重新解包。
- 客户端与服务进程会过滤 `PGHOST`、`MYSQL_HOST`、`REDISCLI_AUTH` 和动态库加载等环境变量；`marina doctor` 可检查已安装二进制的依赖。

---

## 12. 各引擎差异

| 引擎 | 默认端口 | 初始化 | 启动 | 停止 | 探活 |
|---|---|---|---|---|---|
| MySQL | 3306 | `mysqld --initialize-insecure`（5.7 及以上） | `mysqld --defaults-file`（后台） | `mysqladmin shutdown` | client ping → TCP |
| MariaDB | 3307 | `mariadb-install-db` | `mariadbd --defaults-file` | `mariadb-admin shutdown` | client ping → TCP |
| PostgreSQL | 5432 | `initdb -U postgres --auth=trust` | `pg_ctl … -w start` | `pg_ctl -m fast -w stop` | `pg_isready` → TCP |
| MongoDB | 27017 | 建目录即可 | `mongod`（Linux 使用 `--fork`） | Unix 用 SIGTERM，Windows 用 `mongosh` | `mongosh --eval ping` → TCP |
| Redis | 6379 | 无 | `redis-server <conf>`（daemonize） | `redis-cli shutdown save` | `redis-cli ping` → TCP |
| Memcached | 11211 | 无 | `memcached -d -P <pid>` | SIGTERM | TCP |
| Qdrant | 6333 | 创建数据目录 | `qdrant --config-path` | 进程信号 | HTTP `/readyz` |
| Milvus Standalone | 19530 | 创建数据目录 | `milvus run standalone` | SIGTERM | HTTP 列出集合 |
| Neo4j Community | 7474 | 建目录 + `neo4j-admin dbms set-initial-password` | `neo4j console` | SIGTERM | HTTP `/` |

Qdrant 和 Milvus 默认在本机提供 HTTP API，面板按 `y` 可查看连接地址。用 `marina config qdrant` 找到配置文件，设定 `service.grpc_port` 可启用 Qdrant 的 gRPC 端口。Milvus 使用内嵌 etcd 和本地存储。

Neo4j 的服务器二进制里没有解释器：安装时先检测本机 Java，版本匹配就直接复用，缺失时在终端面板或桌面端弹出「下载 JRE（约 45 MB）/ 下载 JDK（约 190 MB）/ 使用已有的 Java」三选一。选择会记录在 `state.json`，同一台机器后续安装不再询问。非交互场景用 `--java jre|jdk|/path/to/java-home`，例如 `marina install neo4j@2025 --java jre`。清单里没有对应的运行时条目时，直接向 Eclipse Temurin 解析并校验官方 SHA-256。HTTP 监听 `<port>`，Bolt 监听 `<port + 1>`。

MySQL 5.6 使用 `mysql_install_db` 初始化。在 Windows 上，Marina 从发布包中复制初始授权表。

二进制定位不写死路径：按 `bin/ → sbin/ → scripts/ → libexec/ → lib/` 找标记文件，
找不到再做 BFS，兼容 `8.4.11/bin/...` 与 `bin/...` 两种 tar 布局。

探活策略：引擎自带探针优先（如 `pg_isready`、`redis-cli ping`）；探针返回
“工具坏了/不存在”时回退 TCP，避免因为客户端二进制损坏把运行中的服务误判为停止。

---

## 13. 数据、备份与迁移

### 数据在哪

```
runtime/data/<db>/<major>/
runtime/etc/<db>/<major>/
runtime/logs/<db>/<major>.log
```

MySQL/MariaDB/PostgreSQL/MongoDB 的数据都在 datadir；Redis 的 `dump.rdb` 在
`runtime/data/redis/<major>/`。

### 备份

```bash
marina stop mysql@8.4
cp -a runtime/data/mysql/8.4 ~/backup/mysql-8.4-$(date +%F)
marina start mysql@8.4
```

### 卸载

```bash
marina rm redis@7.2.5            # 只删这个版本的 payload，保留 datadir
marina rm redis@7 --purge        # 连 datadir 一起删（不可恢复）
```

### 登录自启

macOS 使用用户级 LaunchAgent，Linux 使用 `systemd --user`，Windows 使用当前用户的登录计划任务，都不需要管理员：

```bash
marina autostart                 # 查看每个库的 on/off
marina autostart mysql redis     # 登录时启动这两个
marina autostart --all           # 全部已安装库
marina autostart --off mysql     # 关闭某个
marina autostart --off --all     # 全部关闭
```

- macOS 单元：`~/Library/LaunchAgents/com.marina.autostart.plist`
- Linux 单元：`~/.config/systemd/user/marina-autostart.service`
- Windows 任务：`marina-autostart`，定义文件在 `%APPDATA%\marina\marina-autostart.xml`，触发器是登录（`ONLOGON`）
- 单元实际执行：`<node> <marina.js> start --autostart`，由 marina 读取
  `state.json → settings.autostart` 决定启动哪些库。
- 面板里：DETAIL 显示 `autostart on/off`，按 `a` 切换当前库，按 `A` 切换全部。
- 日志：`runtime/logs/autostart.log`。
- 三个系统都是**用户登录后**触发，不是开机即启；Linux 若要开机即使用户未登录，需要
  `loginctl enable-linger $USER`。

### 目录搬家

生成配置不保存绝对路径，启动参数会在启动时传入当前根目录、端口、
数据目录、pid 和日志位置。移动仓库时先停止服务，搬家后直接启动即可：

```bash
marina stop --all
# 搬运仓库
marina start --all
```

- PostgreSQL / Redis 源码包若包含写死的绝对构建路径，可重装该版本；
  通常不需要迁移或重写 datadir。

---

## 14. 故障排查

| 现象 | 原因 / 处理 |
|---|---|
| `zsh: command not found: marina` | 没进 PATH：`bash scripts/install-cli.sh`，或 `export PATH="$PWD/bin:$PATH"` |
| `degraded` | 有 pid 但探活失败：看 `marina logs`；常见是客户端二进制损坏、datadir 不可写、端口被别的东西占 |
| 启动卡 30 秒后失败 | 先看日志；移动仓库前应先停止服务，重启时会使用新运行时路径 |
| `port-busy` | 端口被非 marina 进程占用：`lsof -i :<port>`，或 `marina port <db> <新端口>` |
| `dyld: Library not loaded` | 引擎依赖缺失。检查 `marina doctor`，然后重装已发布的同版本。 |
| `doctor` 的 `libs` 报 `(outside install)` | 这个包依赖了安装目录和系统之外的库，换一台机器就起不来：重装一个自包含的包（`scripts/build-engine.sh`） |
| `engine catalog` / HTTP 错误 | 检查清单来源是否可访问，再运行 `marina remote`。离线时可用 `--file` 安装已有归档。 |
| 校验和不匹配 | 缓存损坏：删 `runtime/cache/<db>/<ver>/` 后重装 |
| `Access denied` | `marina auth <db>` 看保存的凭据；MySQL 系可用正确密码重新设置 |
| TUI 方向键不动 | 终端把方向键发成应用模式序列；用 `j/k` 代替 |
| 面板显示 `not inst.` | 这个引擎还没装任何版本：`v` 选版本安装，或 `marina install <db>` |

调试：

```bash
MARINA_DEBUG=1 marina start mysql@8.4   # 打印完整错误栈
marina doctor --json                    # 检查项机器可读
```

---

## 15. 开发与测试

```bash
npm test          # node --test test/*.mjs，当前离线，不联网
npm run marina -- remote   # 不装全局时直接跑
```

测试覆盖：

- 版本排序、major 深度、实时清单请求与平台过滤
- 配置路径过期检测（INI / YAML / redis.conf 三种指令）、启动快速失败
- 状态文件损坏归一化与 0600 权限、端口校验、下载完整性、Redis `requirepass`
- pid 归属校验与 stop 终止确认（含搬家后的旧进程、pid 复用防误杀）
- `state.json` 跨进程锁（3 进程并发自增不丢更新）、死锁/超时锁回收
- payload 复用 / 残缺自愈 / 解压失败清理、`stopCommand` 失败告警
- settings / doctor / shims / registry / platform / host / configcheck / ui 的隔离 `MARINA_HOME` 行为
- TUI 按键、箭头导航、doctor、账号密码显示、端口/账号/密码输入
- 各引擎 `account()` 契约

目录：

| 文件 | 职责 |
|---|---|
| `src/cli.js` | 唯一根模块：参数解析、命令分发、输出 |
| `src/core/` | 路径、平台门面、环境、状态、注册表和项目配置 |
| `src/install/` | 版本索引、下载、解包、产物检查与安装 |
| `src/runtime/` | 生命周期、配置、账号端口、状态查看、自启与诊断 |
| `src/host/` | 全系统宿主：进程、信号、路径、shell、登录自启 |
| `src/engines/*.js` | 数据库引擎驱动 |
| `src/tui/` | 全屏面板状态、绘制、按键与视图 |
| `src/ui/` | CLI 颜色、表格、消息和交互输出 |

### 发布 CLI 与桌面版

CLI：推送到 `main` 且改动 `bin/`、`src/`、`assets/`、`package.json`、`CHANGELOG.md` 或 README 时，Release 工作流会跑测试、升补丁版本、打 `v*` 标签、带 provenance 发布到 npm，并生成 GitHub Release 说明。提交信息写 `#minor` / `#major` 可升更大的版本，写 `[skip release]` 跳过发布；也可以在 Actions → Release → Run workflow 里手动选择。工作流需要 `NPM_TOKEN` secret。

桌面版：`desktop-release.yml` 按 `desktop/package.json` 的版本构建三平台安装包，连同 `latest*.yml` 一起发到 `desktop-v<version>` Release。改动 `desktop/` 或 `assets/` 的推送会重建并覆盖当前版本的资产，因此正式发版要先改根 `package.json` 的版本，再执行 `node scripts/sync-desktop-version.mjs <version>` 让 `desktop/package.json` 和 `desktop/CHANGELOG.md` 对齐，最后推 `desktop-v<version>` 标签；开始构建前会校验标签与版本一致。桌面版更新日志见 [`desktop/CHANGELOG.md`](desktop/CHANGELOG.md)，它也随安装包一起发布并在「关于软件」中显示。

### 构建和发布引擎

1. 运行 `node scripts/engine-history.mjs` 对照上游发行记录和正式清单，查看各版本已发布及待验收的架构。
2. 用 `node scripts/prepare-engine-batch.mjs <引擎> <版本>` 锁定上游归档，将结果登记在 `scripts/engine-batches/<批次>.json`。在 GitHub Actions 运行 `build-engines`，选择一个 `engine`，在 `versions` 填写逗号分隔的完整版本号。留空时构建该引擎的默认版本。每个版本和平台独立验收，归档和验收记录在 Actions 中保留 7 天。
3. 将构建提交纳入 `main`，然后在 `main` 上运行 `promote-engines`，把通过验收的运行 ID 填入 `run_id`。工作流将各版本归档追加到同一个数据库 Release，例如 `engines-redis`，并在核对文件大小和 SHA-256 后更新 `engine-catalog`。达到 GitHub 单个 Release 的 1000 个附件上限时，后续附件使用带编号的 Release，例如 `engines-redis-2`。

在 GitHub Actions 运行 `prepare-engine-history` 可准备全部引擎，也可以填写 `engine` 和 `version` 缩小范围。归档锁定结果保存在 `history-<引擎>-<起始位置>` 附件中。运行 `build-engines` 时，同时填写 `history_run` 和 `shard`。`versions` 留空会构建该附件里所有已锁定的版本。可通过 `targets` 限定平台，例如 `linux-arm64`。通过验收后按第 3 步发布。

`build-engines` 会在 `main` 上每天检查一次各数据库的上游正式版本。它跟踪正式清单中的版本系列，发现新的补丁或系列后，只构建缺少的平台包。已发布的包和成功运行中尚未过期的验收产物会跳过，上游暂未提供的平台会在下次检查时重试。想立即检查时，手动选择 `engine` 并开启 `incremental`。新包通过验收后可用对应的运行 ID 执行 `promote-engines`。

向 `main` 推送 Milvus 打包改动时，会检查缺少的 Linux x64 和 macOS ARM64 包。该检查和每日 Milvus 构建通过冒烟测试后会自动发布。Linux 可以复用相同构建配方的历史产物，macOS 会在打包前缓存已编译文件。

在 `promote-engines` 中只填写 `migrate_engine` 可迁移该数据库已经登记在正式清单中的旧归档。工作流复制原归档并验证校验值，确认新附件可用后再切换清单链接。`engine-catalog` 的历史提交及外部直链仍可能引用旧 Release，清理前需确认这些下载链接可以下线。

`node scripts/prepare-engine-history.mjs <盘点清单> <输出目录> <引擎> [起始位置] [条数]` 可批量准备归档。同一输出目录可以续跑，已锁定的目标会直接复用。缺包和网络错误按版本、架构记录在 `<引擎>-results.jsonl`。

在目标环境可以用 `node scripts/package-engine.mjs redis 7.4.11 dist` 单独构建一个归档。macOS 的额外构建工具目录通过 `MARINA_BUILD_PATH` 指定，MariaDB 的 OpenSSL 3 开发库目录通过 `MARINA_OPENSSL_ROOT` 指定。依赖检查会在搬动安装目录后执行。更新版本时，同时修改构建矩阵和输入校验值。

### 加一个新引擎

1. 写 `src/engines/xxx.js`：

```js
export default {
  key: 'xxx', label: 'XXX', manifestName: 'xxx',
  defaultMajor: '1.0', defaultPort: 12345,
  markers: ['bin/xxxd'], serverBin: ['xxxd'],
  clientBins: ['xxx-cli'], primaryClient: 'xxx-cli',
  renderConfig(ctx) { return `port ${ctx.port}\ndir ${ctx.dataDir}\n`; },
  startArgs(ctx) { return [ctx.confFile]; },
  stopCommand(ctx) { return { cmd: '...', args: [...] }; },  // null → SIGTERM
  async init(ctx) {},
  async probe(ctx) { return null; },                          // null → 回退 TCP
  account(ctx) { return { user: null, password: null, mode: 'disabled' }; },
};
```

2. `src/core/registry.js` 注册，`CONF_NAMES` 加配置文件名。
3. `src/install/catalog.js` 注册清单名和 `majorDepth`。
4. 在 `scripts/engine-matrix.mjs` 登记版本，在 `scripts/engine-sources.mjs` 固定上游包及校验值。
5. 运行 `npm test`，再用候选发布验证目标平台。

---

## 16. 已知限制

- 某个版本能否安装取决于当前平台的已发布清单，可用 `marina remote <db>` 查看。
- Windows Redis 与 Memcached 由 Marina 管理便携进程。
- MariaDB 默认归档用于单实例运行。使用 Galera、OQGraph、CrackLib 或 CONNECT 时，可通过 `--file` 安装包含所需组件的归档。
- 登录自启使用 LaunchAgent、`systemd --user` 或 Windows 登录计划任务。
- MongoDB 的 `--auth`、PostgreSQL 的 `pg_hba.conf` 由用户管理。

---

## 17. 安全说明

- 所有服务默认只绑定 `127.0.0.1`，不要直接暴露到公网。
- 账号密码以明文存于 `runtime/state.json`（文件按 `0600` 写入），并会显示在 TUI/`marina auth`/`marina status` 中；
  这些是**本机开发凭据**，不要复用生产密码。
- MySQL 客户端参数里的 `-p<password>` 会出现在进程列表里（与官方客户端行为一致）。
- GitHub 下载包在解压前校验清单中的字节数和 SHA-256。
- 安装和服务进程均以当前用户权限运行。

---

<p align="center">
  <a href="https://github.com/zhqi9277/marina-db">GitHub</a> ·
  MIT License · © 2026 zhqi9277
</p>
