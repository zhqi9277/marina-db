# 数据库引擎

Marina 为以下引擎发布预构建归档。具体可用版本取决于当前平台与目录清单。

| 引擎 | 类型 | 默认端口 |
| --- | --- | --- |
| MySQL | SQL | 3306 |
| MariaDB | SQL | 3307 |
| PostgreSQL | SQL | 5432 |
| MongoDB | 文档 | 27017 |
| Redis | 键值 | 6379 |
| Memcached | 缓存 | 11211 |
| Qdrant | 向量 | 6333 |
| Milvus Standalone | 向量 | 19530 |
| Neo4j Community | 图 | 7474 |

运行 `marina remote <db>` 查看本机可安装版本。

## 需要 JVM 的引擎

Neo4j 不自带 JVM。安装时 Marina 会检测 Java 21，未找到时可选择下载 JRE/JDK 或指定已有 Java home。选择保存在 `state.json`，`marina doctor` 会显示解析结果。

非交互安装：

```bash
marina install neo4j@2025 --java jre
```

## 备份工具

MySQL/MariaDB、PostgreSQL 与 MongoDB 使用随包分发的工具：

```bash
marina backup mysql
marina restore mysql ./mysql.sql
```

其他引擎会提示没有随包提供托管 dump 工具。
