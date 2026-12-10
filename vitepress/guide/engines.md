# Engines

Marina publishes prebuilt archives for the following engines. Availability depends on the current platform and catalog.

| Engine | Type | Default port |
| --- | --- | --- |
| MySQL | SQL | 3306 |
| MariaDB | SQL | 3307 |
| PostgreSQL | SQL | 5432 |
| MongoDB | Document | 27017 |
| Redis | Key-value | 6379 |
| Memcached | Cache | 11211 |
| Qdrant | Vector | 6333 |
| Milvus Standalone | Vector | 19530 |
| Neo4j Community | Graph | 7474 |

Run `marina remote <db>` for exact published versions on your machine.

## JVM-backed engines

Neo4j does not ship a JVM. On install Marina detects Java 21 and offers to download a JRE or JDK, or use an existing Java home. The choice is saved in `state.json` and reported by `marina doctor`.

For non-interactive installs:

```sh
marina install neo4j@2025 --java jre
```

## Backup tools

MySQL/MariaDB, PostgreSQL and MongoDB use the dump tools shipped in their packages:

```sh
marina backup mysql
marina restore mysql ./mysql.sql
```

Other engines report that no managed dump tool is available.
