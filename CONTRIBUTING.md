# Contributing to Marina

Thanks for helping improve Marina. 中文：欢迎参与贡献。提交前请先看现有 Issue 和 PR，避免重复工作。

## Before you start

- The CLI and core target Node.js **18.17+** and use built-in modules only.
- Keep `src/` shared by the CLI, TUI, and desktop app. Desktop-specific code belongs in `desktop/`.
- Engine archives and the published catalog are separate from the npm release; changes there follow the `build-engines` / `promote-engines` workflows.

## Local setup

```sh
git clone https://github.com/zhqi9277/marina-db.git
cd marina-db
npm test
```

Run the CLI from the checkout with `node bin/marina.js <command>`. Desktop work uses pnpm:

```sh
pnpm --dir desktop install
pnpm --dir desktop/ui install
pnpm --dir desktop/ui test
pnpm --dir desktop/ui build
```

## Making changes

1. Fork the repository and create a topic branch from `main`.
2. Keep each PR focused on one issue or one acceptance criterion.
3. Add tests for behavior changes. Tests should be named after the issue or AC they cover, such as `test_env_02_dotenv_format`.
4. Update `README.md`, `README.zh-CN.md`, and `CHANGELOG.md` when the change affects users.
5. Run `npm test`; run the desktop UI tests as well when `desktop/` changes.

## Adding an engine

New engines are demand-driven. ClickHouse, Valkey, Elasticsearch and etcd are tracked but not shipped until packages can be built and smoke-tested for every advertised target. To add one:

1. Create `src/engines/<key>.js` with `key`, `label`, `manifestName`, `defaultMajor`, `defaultPort`, `markers`, `serverBin`, client binaries, and lifecycle hooks for config, init, start, stop and probe. Return `null` from `probe()` when TCP readiness is sufficient.
2. Register the engine in `src/core/registry.js`; add its config file name to `CONF_NAMES` and its catalog name/major depth in `src/install/catalog.js`.
3. Add source locks and checksums in `scripts/engine-sources.mjs`, version inputs in `scripts/engine-matrix.mjs`, and a build recipe in `scripts/build-engine.sh` or `scripts/package-engine.mjs`.
4. Add tests named `test_engine_<key>_<n>_<behavior>` for ref parsing, config rendering, lifecycle commands and catalog resolution.
5. Build candidate archives with `build-engines`, then publish verified archives and update `engine-catalog` with `promote-engines`. A PR that adds an engine but no published package stays behind a feature flag or is documented as experimental.
6. Update the engine table in both READMEs, `CHANGELOG.md`, and the desktop UI copy when the engine appears in the app.

Acceptance checklist: `npm test` passes; `marina remote <key>` lists only supported platforms; install starts a server with an isolated datadir; `start`/`stop`/`status`/`logs`/`port` work; `doctor` can inspect its libraries; uninstall preserves data unless `--purge` is used.

## Commit messages

Pushes to `main` that touch `bin/`, `src/`, `assets/`, `package.json`, `CHANGELOG.md`, or a README publish a patch release automatically.

- Add `#minor` or `#major` to the commit message for a larger CLI bump.
- Add `[skip release]` to hold a change for a later batch.
- Desktop releases are independent: bump `desktop/package.json`, run `node scripts/sync-desktop-version.mjs <version>`, then push the `desktop-v<version>` tag.

## Pull requests

Describe the problem, the change, and the verification in the PR. Include a short **Test → AC** table when the work has numbered acceptance criteria:

| Test | AC / issue |
| --- | --- |
| `test_env_02_dotenv_format` | AC-2 |

Report security findings privately through the links in [SECURITY.md](SECURITY.md), rather than in a public issue.
