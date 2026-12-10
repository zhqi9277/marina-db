# Project config

Marina reads the nearest `.marinarc` walking up from the current directory.

## Simple pins

```json
{
  "mysql": "8.4",
  "redis": "7"
}
```

`marina use` applies these versions to the active runtime.

## Services

The extended form declares ports, whether `marina up` starts a service, and SQL files to run after startup. SQL paths are relative to `.marinarc`.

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

```sh
marina up
```

`marina up` applies declared ports, starts every service with `start: true`, then runs the init SQL files in order.

## Generate a config

```sh
marina init
marina init --engine postgres --force
```

`init` inspects `package.json`, Python requirements, `go.mod`, `.env` and common `schema.sql` files. It refuses to overwrite an existing `.marinarc` unless `--force` is passed.

## Current state

`marina current --json` includes both raw `pins` and normalized `services` so scripts can inspect either representation.
