// Connection URLs derived from the same state and engine metadata as the CLI.
import { engineList, activeCtx } from './registry.js';

const HOST = '127.0.0.1';

const URL_NAMES = {
  mysql: 'MYSQL_URL',
  mariadb: 'MARIADB_URL',
  postgres: 'POSTGRES_URL',
  mongodb: 'MONGODB_URL',
  redis: 'REDIS_URL',
  memcached: 'MEMCACHED_URL',
  qdrant: 'QDRANT_URL',
  milvus: 'MILVUS_URL',
  neo4j: 'NEO4J_URL',
};

const SCHEMES = {
  mysql: 'mysql',
  mariadb: 'mariadb',
  postgres: 'postgresql',
  mongodb: 'mongodb',
  redis: 'redis',
  memcached: 'memcached',
  qdrant: 'http',
  milvus: 'http',
  neo4j: 'bolt',
};

const PATHS = {
  postgres: '/postgres',
  mongodb: '/',
  mysql: '/',
  mariadb: '/',
};

function credentials(account) {
  const user = account.user ? encodeURIComponent(account.user) : '';
  const password = account.password ? encodeURIComponent(account.password) : '';
  if (!user && !password) return '';
  if (!user) return `:${password}@`;
  if (!password) return `${user}@`;
  return `${user}:${password}@`;
}

function portOf(engine, ctx) {
  return engine.key === 'neo4j' ? ctx.port + 1 : ctx.port;
}

function urlFor(engine, ctx) {
  const account = engine.account?.(ctx) || {};
  const scheme = SCHEMES[engine.key];
  const path = PATHS[engine.key] || '';
  return `${scheme}://${credentials(account)}${HOST}:${portOf(engine, ctx)}${path}`;
}

/** One URL per active installed engine, plus a DATABASE_URL alias for the first SQL/document engine. */
export function connectionUrls() {
  const entries = [];
  let aliased = false;
  for (const engine of engineList) {
    const ctx = activeCtx(engine);
    if (!ctx) continue;
    const value = urlFor(engine, ctx);
    entries.push({ name: URL_NAMES[engine.key], value, ref: `${engine.key}@${ctx.major}`, engine: engine.key });
    if (!aliased && (engine.kind === 'sql' || engine.kind === 'document')) {
      entries.push({ name: 'DATABASE_URL', value, ref: `${engine.key}@${ctx.major}`, engine: engine.key, alias: true });
      aliased = true;
    }
  }
  return entries;
}

export function dotenvLine({ name, value }) {
  const escaped = value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `${name}="${escaped}"`;
}
