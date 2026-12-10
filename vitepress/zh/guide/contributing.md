# 参与贡献

## 本地开发

```bash
git clone https://github.com/zhqi9277/marina-db.git
cd marina-db
npm test
node bin/marina.js --help
```

CLI 与核心面向 Node.js 18.17+，只使用内置模块。桌面端代码放在 `desktop/`。

## 测试

每个测试都对应一个 Issue 或验收标准，并在名称里写编号，例如 `test_env_02_ac2_dotenv_format`。PR 描述请附 **测试 → AC** 对照表。

## 新增引擎

1. 添加 `src/engines/<key>.js`，实现元数据与生命周期钩子。
2. 在 `src/core/registry.js` 与 `src/install/catalog.js` 注册。
3. 在 `scripts/engine-sources.mjs` 固定上游校验值，在 `scripts/engine-matrix.mjs` 填写版本。
4. 补测试、构建候选归档，并通过 `promote-engines` 发布。
5. 更新中英文 README、`CHANGELOG.md` 和桌面端文案。

完整验收清单见仓库中的 `CONTRIBUTING.md`。

## 文档站

VitePress 源码位于 `vitepress/`，避开被忽略的 `/docs/` 目录。

```bash
npm run docs:install
npm run docs:dev
npm run docs:build
```
