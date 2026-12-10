# Introduction

Marina installs, switches and runs local database engines from one CLI. It keeps every version in its own runtime directory, so projects can pin different versions without Docker or system-wide installs.

## Pick an interface

- **CLI** — the primary interface; works in CI and scripts.
- **TUI** — run `marina` in a terminal for a keyboard-driven dashboard.
- **Desktop app** — Electron shell around the same core, with installers for macOS, Windows and Linux.

## Where state lives

Marina uses `runtime/` in a writable checkout, `~/.marina` otherwise, or the directory set by `MARINA_HOME`. The desktop app manages its own data directory and passes it to the bundled CLI.

All interfaces share the same state file and instance locks. A database started from the CLI can be stopped from the desktop app and vice versa.

## Next steps

- [Getting started](./getting-started)
- [CLI reference](./cli)
- [Project config](./projects)
