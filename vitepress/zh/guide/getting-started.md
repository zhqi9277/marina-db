# 快速开始

## 环境要求

- Node.js ≥ 18.17，`PATH` 中有 `tar`
- 从源码安装时需要 Git
- 为下载归档和数据库数据预留磁盘空间

## 安装

```bash
npm install -g @zhqi9277/marina-db
marina --version
```

macOS / Linux 一行安装：

```bash
curl -fsSL https://raw.githubusercontent.com/zhqi9277/marina-db/main/scripts/install.sh | sh
```

Homebrew 用户可执行 `brew install zhqi9277/tap/marina`。

## 安装并启动 Redis

```bash
marina remote redis
marina install redis@7
marina start redis@7
marina exec redis@7 -- ping
# PONG
```

安装时会校验归档 SHA-256，并先准备好实例目录再报告成功。

## 用完停止

```bash
marina stop redis@7
```

`marina rm redis@7` 会移除该版本；不加 `--purge` 时保留数据。
