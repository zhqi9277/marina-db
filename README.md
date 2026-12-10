<p align="center">
  <img src="./assets/logo.png" alt="Marina logo" width="96">
</p>

<h1 align="center">Marina</h1>

<p align="center">Install, switch, and run local databases from one CLI.</p>

<p align="center">
  <strong>English</strong> · <a href="./README.zh-CN.md" lang="zh-CN">简体中文</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@zhqi9277/marina-db"><img src="https://img.shields.io/npm/v/@zhqi9277/marina-db.svg" alt="npm version"></a>
  <a href="https://github.com/zhqi9277/marina-db/actions/workflows/test.yml"><img src="https://github.com/zhqi9277/marina-db/actions/workflows/test.yml/badge.svg" alt="tests"></a>
  <img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="license">
</p>

<p align="center">
  <a href="https://github.com/zhqi9277/marina-db">GitHub</a> ·
  <a href="https://gitee.com/zhqi9277/marina">Gitee</a> ·
  <a href="https://cnb.cool/zhqi9277/marina">CNB</a> ·
  Hosted in China on <a href="https://atomgit.com/zhqi92771/marina">AtomGit</a>
</p>

Marina manages nine local database engines for development, covering SQL, document and key-value storage, caching, vector search, and graphs. It installs prebuilt packages, keeps multiple versions side by side, and gives you a keyboard-driven terminal dashboard for everyday operations. The same jobs are available in the desktop app, which adds a GUI for installing several engines at once, following download progress, and starting or stopping any instance from one window.

<p align="center">
  <img src="./assets/screenshots/dashboard.png" alt="Marina desktop dashboard" width="880">
</p>

[Supported databases](#supported-databases) · [Releases](#download-and-releases) · [Quick start](#quick-start) · [Supported platforms](#supported-platforms) · [Command reference](#command-reference) · [Development](#development)

## Download and releases

| Component | Published as |
| --- | --- |
| CLI and core | npm package [`@zhqi9277/marina-db`](https://www.npmjs.com/package/@zhqi9277/marina-db), plus GitHub Releases tagged `v*` |
| Desktop app | GitHub Releases tagged `desktop-v*`: a `.dmg` for macOS arm64 and x64, a `.exe` for Windows x64 and an `.AppImage` for Linux x64, each with `latest*.yml` update manifests |
| Engine archives | `engines-<database>` GitHub Releases, referenced by the published catalog |

Desktop installers are built by CI on macOS 15, Windows Server 2022 and Ubuntu 22.04. The CLI and the desktop app share one version number and ship together: the CLI under the tag `vX.Y.Z`, the installers under `desktop-vX.Y.Z`. Earlier CLI releases were auto-incremented and the npm package reached 0.3.2 that way; npm only accepts increasing versions, which is why the shared numbering starts above it. [All releases](https://github.com/zhqi9277/marina-db/releases) · [Desktop installers](https://github.com/zhqi9277/marina-db/releases?q=desktop)

## Supported databases

| Engine | Type | CLI name | Default port | Published versions (examples) |
| --- | --- | --- | --- | --- |
| MySQL | SQL | `mysql` | 3306 | 5.6.51, 5.7.44, 8.4.13 |
| MariaDB | SQL | `mariadb` | 3307 | 10.6.28, 10.11.20, 11.4.14 |
| PostgreSQL | SQL | `postgres` | 5432 | 14.25, 17.12, 18.7 |
| MongoDB | Document | `mongodb` | 27017 | 6.0.30, 7.0.48, 8.0.38 |
| Redis | Key-value | `redis` | 6379 | 6.2.24, 7.4.12, 8.6.7 |
| Memcached | Cache | `memcached` | 11211 | 1.5.22, 1.6.8, 1.6.45 |
| Qdrant | Vector | `qdrant` | 6333 | 1.20.2 |
| Milvus Standalone | Vector | `milvus` | 19530 | 3.0.6 |
| Neo4j Community | Graph | `neo4j` | 7474 | 2025.05.1 |

Run `marina remote` for an overview or `marina remote <db>` for the full list of published builds for your operating system and architecture. [Published catalog](https://github.com/zhqi9277/marina-db/blob/engine-catalog/manifest.json) · [Engine packages](https://github.com/zhqi9277/marina-db/releases)

## Desktop app

Marina also ships as a desktop app for macOS, Windows and Linux. Download the installer for your system from [desktop releases](https://github.com/zhqi9277/marina-db/releases?q=desktop) — open the newest `desktop-v` release and expand **Assets**:

- **macOS** — `Marina-<version>-mac-arm64.dmg` for Apple Silicon, `Marina-<version>-mac-x64.dmg` for Intel Macs. Open the disk image and drag Marina into Applications.
- **Windows** — `Marina-<version>-win-x64.exe`. The installer has one page for the program folder and one for the data directory, where the full path is editable and remembered across upgrades; it defaults to `D:\Marina` when a `D:` drive exists, otherwise `%LOCALAPPDATA%\Marina`.
- **Linux** — `Marina-<version>-linux-x86_64.AppImage`. Make it executable and run it; there is no install step.

### Interface

The desktop app does the same work as the CLI and adds what a terminal is bad at: install several engines at once, watch every download in the task list, cancel or retry a task, and open a running instance from the header without typing a command.

| Databases and versions | Diagnostics |
| --- | --- |
| <img src="./assets/screenshots/versions.png" width="430" alt="Versions grouped by series, with install, detail, logs and switch actions"> | <img src="./assets/screenshots/doctor.png" width="430" alt="Environment checks for platform, Node, tar, library dependencies and ports"> |
| **System log** | **Settings** |
| <img src="./assets/screenshots/system-log.png" width="430" alt="Unified log of the main process, the CLI worker and the renderer with level filters"> | <img src="./assets/screenshots/settings.png" width="430" alt="Language and theme settings"> |
| **About** | |
| <img src="./assets/screenshots/about.png" width="430" alt="Version, data directory, global command status and the bundled changelog"> | |

The app never writes databases inside its own installation folder, so installing a new version cannot delete them. The data directory defaults to `~/Library/Application Support/Marina` on macOS, `~/.local/share/marina` (or `$XDG_DATA_HOME/marina`) on Linux, and `%APPDATA%\Marina` when no installer choice exists on Windows. macOS and Linux ask for it in a setup window on first launch, Windows takes it from the installer page, and builds that kept data in `resources/runtime` are migrated automatically. In **About → Data directory** you can copy the full path or use **Change data directory…** to move it — stop running databases first. Set `MARINA_HOME` to override the choice.

The installers are not code-signed yet: on macOS, right-click Marina and choose Open the first time; on Windows, pick "More info → Run anyway" in SmartScreen. If macOS reports that Marina is damaged, clear the quarantine flag once and open it again:

```sh
xattr -dr com.apple.quarantine /Applications/Marina.app
```

The app keeps database files in its chosen data directory and only uses the network to download engines, fetch the version catalog and check for updates. Open **About → Online update** to see the current version, the bundled changelog, and check for a newer desktop release. An update downloads the complete installer for your platform (about 100 MB) into a `Marina` folder under Downloads, checks the byte count, and opens it; installing keeps the data directory and every managed database in place.

**About → Global command** installs a `marina` launcher for your terminal. It runs the CLI bundled in the app against the same data directory, so you can manage databases without keeping the desktop app open. On macOS and Linux it writes `~/.local/bin/marina` (or `~/bin/marina`) and shows the `PATH` line to add when needed; on Windows it writes `marina.cmd` under `%LOCALAPPDATA%\Marina\bin` and appends that folder to your user `PATH`.

## Quick start

You'll need Node.js **18.17 or newer** and `tar` on your PATH. Install Marina from npm, then install Redis 7, start it, and check the connection.

On a HarmonyOS PC, follow the [experimental build and installation steps](#experimental-harmonyos-pc-support).

```sh
npm install -g @zhqi9277/marina-db

marina remote redis
marina install redis@7
marina start redis@7
marina exec redis@7 -- ping
# PONG
```

To try Marina without installing it, run `npx @zhqi9277/marina-db remote redis`. Marina verifies the downloaded package and prepares the instance during installation. Use `start` to run the service and `stop` when you're done.

### One-line install

```sh
curl -fsSL https://raw.githubusercontent.com/zhqi9277/marina-db/main/scripts/install.sh | sh
```

The script checks Node.js 18.17+, installs into `$HOME/.local` without sudo, and prints the `PATH` line when needed. Set `MARINA_VERSION=0.6.0` to pin a release.

Homebrew users can install from the tap with `brew install zhqi9277/tap/marina`. To update a tap formula for a new release, generate it from the npm tarball:

```sh
url=$(npm view @zhqi9277/marina-db@0.6.0 dist.tarball)
sha=$(curl -fsSL "$url" | shasum -a 256 | cut -d' ' -f1)
node scripts/homebrew-formula.mjs --version 0.6.0 --sha256 "$sha"
```

### Run from a Git checkout

To work on Marina or follow `main`, clone the repository and run it with Node.js. You'll also need Git.

```sh
git clone https://github.com/zhqi9277/marina-db.git
cd marina-db
node bin/marina.js remote redis
```

Run `npm link` from the checkout to use `marina` as a command. On macOS and Linux, you can also install the launcher into `~/.local/bin`.

```sh
sh scripts/install-cli.sh
export PATH="$HOME/.local/bin:$PATH"
marina --version
```

When running from a checkout without a launcher, use `node bin/marina.js` for any example that starts with `marina`.

### Use in GitHub Actions

`setup-marina` installs the published CLI from npm and exposes `marina` to later steps. Engine packages are downloaded on first use.

```yaml
- id: marina
  uses: zhqi9277/marina-db/.github/actions/setup-marina@v0.6.0
  with:
    version: latest        # or an exact version such as 0.6.0
- run: |
    marina install redis@7
    marina start redis@7
    echo "Installed ${{ steps.marina.outputs.version }}"
```

### Run a vector database locally

```sh
marina remote qdrant
marina install qdrant@1
marina start qdrant@1
curl -fsS http://127.0.0.1:6333/readyz
```

For Milvus Standalone, check `marina remote milvus`, then install and start `milvus@3` on a supported machine. Milvus uses embedded etcd and local storage.

Both engines serve HTTP on loopback by default. Press `y` in the dashboard to see the connection URL. To enable Qdrant's separate gRPC port, use `marina config qdrant` to locate the configuration file and set `service.grpc_port`.

### Run a graph database locally

```sh
marina install neo4j@2025 --java jre   # or --java jdk, or --java=/path/to/java-home
marina start neo4j@2025
open http://127.0.0.1:7474
```

Neo4j ships no interpreter. Before downloading the payload Marina checks the machine for Java 21: a matching runtime is reused as is, and when none is found the terminal dashboard and the desktop app ask whether to download a JRE (~45 MB), a JDK (~190 MB), or to point at an existing Java home. The choice is stored in `state.json`, so later installs do not ask again. When the catalog has no entry for that runtime, Marina resolves it from Eclipse Temurin and verifies the published SHA-256. `marina doctor` reports the resolved runtime. HTTP listens on `<port>` and Bolt on `<port + 1>`.

### Update the CLI

`marina about` reports the running version, where it is installed, whether npm has a newer release, and the changelog shipped with this version. `marina upgrade` installs the latest npm release:

```sh
marina about                 # version, install path, update status, recent changes
marina about --offline       # same, without asking the npm registry
marina changelog --limit 5   # release notes shipped with this version
marina upgrade --check       # compare this install with npm
marina upgrade               # install the latest npm release
```

For a Git checkout, use the Git updater instead:

```sh
marina update --check    # Compare your commit with GitHub main
marina update            # Fast-forward the checkout used by Marina
```

The updater works with a Git checkout, including installations created with `scripts/install-cli.sh` or `npm link`. It updates a clean local `main` from the official GitHub repository, keeping your Git remote settings, database data, and running services in place. Add `--json` for the full commit IDs. `marina upgrade` refuses a checkout and points to `marina update`.

If your installed checkout predates the command, run `git pull --ff-only https://github.com/zhqi9277/marina-db.git main` once from that checkout. For packages installed from npm, use npm to upgrade.

## Terminal dashboard

Run `marina` in an interactive terminal. Select a database to see its active version, running state, port, and connection details.

<p align="center">
  <img src="./assets/screenshots/terminal.png" alt="Marina terminal dashboard: installed engines on the left, the selected MySQL instance with state, port, account and paths on the right" width="880">
</p>

| Actions | Versions |
| --- | --- |
| <img src="./assets/screenshots/tui-actions.png" width="430" alt="Terminal dashboard actions menu with start, stop, doctor, port and log actions"> | <img src="./assets/screenshots/tui-versions.png" width="430" alt="Terminal dashboard version picker with installed and remote MySQL releases"> |

| Key | Action |
| --- | --- |
| `↑` / `↓` | Select a database or version |
| `Enter` | Open actions or select a version |
| `v` | Fetch available versions and open the version picker |
| `g` | Fetch the latest catalog while the version picker is open |
| `s` / `x` / `r` | Start, stop, or restart the selected instance |
| `l` / `d` | Open logs or diagnostics |
| `?` / `q` | Show keyboard help or quit from the dashboard |

## Supported platforms

| Platform | Architectures | Build and test environment |
| --- | --- | --- |
| macOS | Apple Silicon (ARM64), Intel (x64) | macOS 15 |
| Linux | x64, ARM64 | Ubuntu 22.04 |
| Windows | x64 | Windows Server 2022 |

Published builds vary by engine and version. Qdrant has builds for all five targets in the table. Milvus Standalone 3.0.6 is available on Linux x64 and macOS Apple Silicon. The catalog also includes native Apple Silicon builds of MySQL 5.6.51 and 5.7.44.

Set `MARINA_CATALOG_URL` to use another remote catalog or `MARINA_CATALOG_FILE` to read a local manifest.

If `raw.githubusercontent.com` is slow or blocked, the Gitee mirror of the manifest is available:

```sh
export MARINA_CATALOG_URL=https://gitee.com/zhqi9277/marina/raw/engine-catalog/manifest.json
marina remote
```

This mirror serves the catalog only; artifact URLs in the manifest still point to GitHub Releases. For offline installs, download a verified archive and use `marina install <db>@<version> --file <archive>`. If you host your own mirror, keep every file name, size and SHA-256 identical and point `MARINA_CATALOG_URL` or `MARINA_CATALOG_FILE` at your manifest.

### Experimental HarmonyOS PC support

The `main` branch includes native CLI support for ARM64 HarmonyOS PCs using DevEco's Node.js (`openharmony/arm64`). Redis 7.4.11, PostgreSQL 17.11, Memcached 1.6.45, and MariaDB 11.4.13 have been cross-compiled. Build from source, sign the binaries, and install the signed archive with `marina install --file`. Device validation is pending, login autostart is unavailable, and the public catalog has no HarmonyOS packages yet. [Build, sign, and test instructions (Chinese)](README.zh-CN.md#鸿蒙电脑原生数据库)

## Command reference

| Command | Use it to |
| --- | --- |
| `marina remote mysql` | List published MySQL versions for your machine |
| `marina install mysql@8.4` | Install the latest published patch in the 8.4 series |
| `marina install mysql@8.4.11` | Install a specific release |
| `marina use mysql@8.4.11` | Select an installed version |
| `marina start mysql@8.4` | Start the selected version in that series |
| `marina status mysql@8.4` | Check the running version, port, and process |
| `marina logs mysql --lines 50` | Read the last 50 log lines |
| `marina exec mysql@8.4 -- -e "SELECT VERSION()"` | Run the matching client with the instance's connection settings |
| `marina port mysql 3308` | Set the instance's port |
| `marina auth mysql` | Show the instance's connection account |
| `marina env --format dotenv` | Print connection URLs for active instances as `.env` assignments |
| `marina backup mysql [file]` | Dump an instance through its bundled tool |
| `marina restore mysql <file>` | Restore from a dump file |
| `marina autostart redis` | Start Redis at user login |
| `marina stop mysql@8.4` | Stop the running instance |
| `marina ls` | List installed versions |
| `marina doctor` | Check the environment, libraries and ports, with a repair hint for each failed check |
| `marina completion bash\|zsh\|fish` | Print a shell completion script |

Backup and restore cover MySQL, MariaDB, PostgreSQL, and MongoDB; other engines report that no managed dump tool ships with them.

### Shell completion

```sh
source <(marina completion bash)   # bash
source <(marina completion zsh)    # zsh
marina completion fish | source    # fish
```

### Configure a project

Install the versions your project needs and add a `.marinarc` JSON file to its root. The simple pin format still works:

```json
{
  "mysql": "8.4.11",
  "redis": "7.4.11"
}
```

The extended `services` format can also declare ports, whether `marina up` starts a service, and SQL files to run after startup. Paths are relative to `.marinarc`.

```json
{
  "services": {
    "mysql": {
      "version": "8.4.11",
      "port": 3307,
      "start": true,
      "init": ["db/schema.sql"]
    },
    "redis": "7.4.11"
  }
}
```

Run `marina use` to apply versions, `marina up` with no arguments to apply ports and start every `start: true` service, and `marina current` to inspect the result. `marina init` generates a `.marinarc` from `package.json`, Python requirements, `go.mod`, `.env`, and any `schema.sql` files; add `--force` to replace an existing file.

### Install from a local archive

Use a compatible engine package that you already have on disk.

```sh
marina install redis@7.4.11 --file ./redis-7.4.11-linux-x64.tar.gz
```

## Local data

Marina uses `runtime/` when the checkout is writable. It falls back to `~/.marina` in a read-only installation. Set `MARINA_HOME` to choose another runtime directory. The desktop app uses the data directory described under [Desktop app](#desktop-app) with the same layout, and its bundled CLI reads that directory through `MARINA_HOME`.

| Path under the runtime directory | Contents |
| --- | --- |
| `engines/<db>/<series>/<version>/` | Extracted binaries for each installed release |
| `data/<db>/<series>/` | Database files for the version series |
| `etc/<db>/<series>/` | Instance configuration |
| `logs/<db>/<series>.log` | Server logs |
| `state.json` | Version selections, ports, and local credentials |

Patch releases in the same series share a data directory. For example, MySQL 8.4 patches share `data/mysql/8.4/`. Removing a version with `marina rm` keeps its data. Use `--purge` only when you intend to delete the data for the series.

Services bind to loopback by default. Marina stores local credentials in plain text in `state.json`. Use development credentials for these instances.

## Troubleshooting

| If you see | Check |
| --- | --- |
| A version is missing | Run `marina remote <db>` to check the current catalog for your platform |
| The catalog is unavailable | Check access to GitHub and retry the command, or install an existing archive with `--file` |
| A port is already in use | Run `marina doctor` and choose a free port with `marina port <db> <port>` |
| A service fails to start | Check `marina logs <db>` for the server error and run `marina doctor` |

## Development

The CLI uses Node.js built-in modules. Run the test suite from the repository root.

```sh
npm test
```

Run `build-engines` with one database and a comma-separated list of versions. GitHub Actions builds and smoke-tests each version and platform, then keeps the packages as workflow artifacts for seven days. Run `promote-engines` with the successful run ID to add the packages to the database's shared Release, such as `engines-redis`, and update the installation catalog. Use `migrate_engine` to copy that database's already published archives into the shared Release and update their catalog links without rebuilding. [Build workflow](./.github/workflows/build-engines.yml) · [Promotion workflow](./.github/workflows/promote-engines.yml)

The build workflow checks upstream releases for each database daily on `main`. It discovers new versions and release series and skips packages already published or covered by unexpired build artifacts. To check immediately, select an engine and enable `incremental` in `build-engines`. Use the successful run ID to promote the builds when ready.

Changes to Milvus packaging on `main` check for missing Linux x64 and macOS ARM64 builds. Milvus packages from these checks and from the daily Milvus run publish automatically after smoke tests pass. Linux can reuse a compatible package from an earlier run, and macOS caches the compiled files before packaging.

Report bugs and feature requests in [GitHub Issues](https://github.com/zhqi9277/marina-db/issues).

### Release the CLI

Every push to `main` that changes `bin/`, `src/`, `assets/`, `package.json`, `CHANGELOG.md`, or a README runs the tests, bumps the patch version, tags the commit, publishes to npm with provenance, and creates a GitHub Release with generated notes. Add `#minor` or `#major` to the commit message for a larger bump, or `[skip release]` to skip publishing. To choose the bump yourself, open **Actions → Release → Run workflow**. The workflow needs an `NPM_TOKEN` repository secret. Engine releases (`engines-*`) are separate and unaffected.

### Release the desktop app

`desktop-release.yml` builds the installers from the version in `desktop/package.json` and publishes them to the `desktop-v<version>` release, together with the `latest*.yml` manifests the app reads. A push to `main` that touches `desktop/` or `assets/` rebuilds and replaces the assets of the current version, so ship a real update by bumping the root `package.json`, running `node scripts/sync-desktop-version.mjs <version>` to give `desktop/package.json` and `desktop/CHANGELOG.md` the same number, then pushing the `desktop-v<version>` tag. The tag is checked against the packaged version before anything is built, and [desktop/CHANGELOG.md](./desktop/CHANGELOG.md) is bundled into the app and shown under About.

## License

Marina is released under the [MIT License](./LICENSE).
