# 项目配置

Marina 会从当前目录向上查找最近的 `.marinarc`。

## 简单版本 pin

```json
{
  "mysql": "8.4",
  "redis": "7"
}
```

`marina use` 会把这些版本应用到当前运行时。

## 服务声明

扩展形式可声明端口、`marina up` 是否启动，以及启动后执行的 SQL 文件。SQL 路径相对 `.marinarc`。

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
marina up
```

`marina up` 会先应用端口，再启动所有 `start: true` 的服务，最后按顺序执行 init SQL。

## 生成配置

```bash
marina init
marina init --engine postgres --force
```

`init` 会读取 `package.json`、Python 依赖、`go.mod`、`.env` 和常见 `schema.sql` 文件。已有 `.marinarc` 时需要 `--force` 才会覆盖。

## 查看状态

`marina current --json` 同时包含原始 `pins` 和归一化后的 `services`，脚本可按需取用。
