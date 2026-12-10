# 命令参考

完整帮助请运行 `marina --help`。命令参数支持 `引擎`、`引擎@系列` 或 `引擎@完整版本`。

## 安装与切换

| 命令 | 用途 |
| --- | --- |
| `marina remote [db]` | 列出当前平台已发布的版本 |
| `marina install mysql@8.4` | 安装某一系列的最新补丁 |
| `marina install redis@7 --file archive.tar.gz` | 安装本地归档 |
| `marina use mysql@8.4.11` | 切换已安装版本 |
| `marina current` | 查看当前版本与项目 pin |
| `marina ls` | 列出已安装版本和状态 |
| `marina rm mysql@8.4` | 删除版本，保留数据 |

## 生命周期与检查

| 命令 | 用途 |
| --- | --- |
| `marina start mysql@8.4` | 启动实例 |
| `marina stop mysql@8.4` | 停止实例 |
| `marina restart mysql@8.4` | 重启实例 |
| `marina up` | 启动 `.marinarc` 声明的服务 |
| `marina status` | 查看状态、端口与 PID |
| `marina logs mysql --lines 100` | 查看最近日志 |
| `marina exec mysql@8.4 -- -e "select 1"` | 调用对应版本客户端 |

## 项目与环境

| 命令 | 用途 |
| --- | --- |
| `marina init` | 根据项目文件生成 `.marinarc` |
| `marina env --format dotenv` | 输出 `.env` 格式连接串 |
| `marina port mysql 3308` | 修改端口 |
| `marina auth mysql` | 查看保存的凭据 |
| `marina backup mysql` | 用引擎自带工具导出备份 |
| `marina restore mysql file.sql` | 从备份恢复 |
| `marina doctor` | 本地检查并给出修复建议 |
| `marina completion bash\|zsh\|fish` | 输出 Shell 补全脚本 |

多数只读命令支持 `--json`。生命周期命令配合 `--all` 可作用于所有已安装引擎。
