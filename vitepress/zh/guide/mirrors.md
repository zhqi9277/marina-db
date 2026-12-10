# 镜像源

默认目录源为：

```text
https://raw.githubusercontent.com/zhqi9277/marina-db/engine-catalog/manifest.json
```

访问较慢时可使用 Gitee 上的清单镜像：

```bash
export MARINA_CATALOG_URL=https://gitee.com/zhqi9277/marina/raw/engine-catalog/manifest.json
marina remote
```

该镜像只加速清单读取，清单内的归档直链仍指向 GitHub Releases。

## 离线安装

提前下载校验过的归档，再直接安装：

```bash
marina install redis@7.4.11 --file ./redis-7.4.11-linux-x64.tar.gz
```

## 自建镜像

保持文件名、大小和 SHA-256 与正式清单一致，然后把 `MARINA_CATALOG_URL` 指向自己的清单，或用 `MARINA_CATALOG_FILE` 读取本地副本。
