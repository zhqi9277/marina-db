# Troubleshooting

## Port already in use

`marina doctor` lists foreign listeners for installed engines. Pick a free port:

```sh
marina port mysql 3308
```

## Service fails to start

Inspect the server log and run diagnostics:

```sh
marina logs mysql --lines 100
marina doctor
```

`doctor` prints a repair hint for every failed check. `marina doctor --json` includes the same hints as structured data.

## Missing libraries

`marina doctor` reports missing or external dynamic libraries. Reinstall the published build for your platform rather than reusing a binary moved from another machine.

## Catalog or download errors

Check `marina remote`. If GitHub is unreachable, use the [Gitee catalog mirror](./mirrors) or install a local archive with `--file`.

## Locale-sensitive tests

Test fixtures that compare Git output set `LC_ALL=C` and `LANG=C` so the suite behaves the same on localized systems.
