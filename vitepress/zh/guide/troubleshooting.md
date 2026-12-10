# 故障排查

## 端口被占用

`marina doctor` 会列出已安装引擎端口上的外部监听。换个端口：

```bash
marina port mysql 3308
```

## 服务启动失败

查看服务端日志并运行自检：

```bash
marina logs mysql --lines 100
marina doctor
```

`doctor` 会为每个失败项打印修复建议；`marina doctor --json` 输出同样的 `hint` 字段。

## 动态库缺失

`marina doctor` 会报告缺失或来自安装目录之外的动态库。请重装当前平台的正式构建，不要复用从其他机器搬来的二进制。

## 目录或下载错误

先运行 `marina remote`。GitHub 不可达时可使用 [Gitee 目录镜像](./mirrors)，或用 `--file` 安装本地归档。

## 测试与语言环境

比对 Git 输出的测试夹具固定了 `LC_ALL=C` 与 `LANG=C`，在中文本地化系统上也能得到相同结果。
