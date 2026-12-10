# Contributing

## Development

```sh
git clone https://github.com/zhqi9277/marina-db.git
cd marina-db
npm test
node bin/marina.js --help
```

The CLI and core target Node.js 18.17+ and use built-in modules only. Desktop code belongs in `desktop/`.

## Tests

Every test should map to an issue or acceptance criterion and include its number in the test name, for example `test_env_02_ac2_dotenv_format`. Include a **Test → AC** table in the PR description.

## Adding an engine

1. Add `src/engines/<key>.js` with metadata and lifecycle hooks.
2. Register it in `src/core/registry.js` and `src/install/catalog.js`.
3. Add upstream checksums in `scripts/engine-sources.mjs` and versions in `scripts/engine-matrix.mjs`.
4. Add tests, build candidate archives and publish them through `promote-engines`.
5. Update both READMEs, `CHANGELOG.md` and the desktop UI copy.

See `CONTRIBUTING.md` in the repository for the full acceptance checklist.

## Documentation site

The VitePress source lives in `vitepress/`, outside the ignored `/docs/` directory.

```sh
npm run docs:install
npm run docs:dev
npm run docs:build
```
