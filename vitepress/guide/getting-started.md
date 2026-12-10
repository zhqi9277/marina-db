# Getting started

## Requirements

- Node.js 18.17 or newer and `tar` on `PATH`
- Git when installing from a checkout
- Enough disk space for downloaded archives and database data

## Install

```sh
npm install -g @zhqi9277/marina-db
marina --version
```

One-line install on macOS or Linux:

```sh
curl -fsSL https://raw.githubusercontent.com/zhqi9277/marina-db/main/scripts/install.sh | sh
```

Homebrew users can run `brew install zhqi9277/tap/marina`.

## Install and start Redis

```sh
marina remote redis
marina install redis@7
marina start redis@7
marina exec redis@7 -- ping
# PONG
```

Marina verifies the archive checksum during install and prepares the instance directory before it reports success.

## Stop when finished

```sh
marina stop redis@7
```

Use `marina rm redis@7` to remove a version. Data is kept unless `--purge` is supplied.
