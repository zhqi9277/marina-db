// Project-level pins: one .marinarc JSON file, one entry per database.
import fs from 'node:fs';
import path from 'node:path';

export const PROJECT_FILE = '.marinarc';

export function findProjectFile(start = process.cwd()) {
  let dir = path.resolve(start);
  for (;;) {
    const candidate = path.join(dir, PROJECT_FILE);
    if (fs.existsSync(candidate)) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export function readProject(file = findProjectFile()) {
  if (!file) return null;
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    throw new Error(`${file}: ${e.message}`);
  }
  // `.marinarc` is an object of pins; null/array/string would make the callers
  // (Object.entries) crash with a confusing TypeError
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`${file}: expected a JSON object of pins`);
  }
  return { file, pins: raw };
}

/** Normalize legacy pins and the extended `services` object into one shape. */
export function projectServices(project) {
  const raw = project?.pins;
  if (!raw) return [];
  const label = project.file || PROJECT_FILE;
  const source = Object.hasOwn(raw, 'services') ? raw.services : raw;
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    throw new Error(`${label}: services must be a JSON object`);
  }

  return Object.entries(source).map(([key, value]) => {
    const config = typeof value === 'string' ? { version: value } : value;
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      throw new Error(`${label}: ${key} must be a version string or service object`);
    }
    if (config.version !== undefined && typeof config.version !== 'string') {
      throw new Error(`${label}: ${key}.version must be a string`);
    }
    if (config.port !== undefined && (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535)) {
      throw new Error(`${label}: ${key}.port must be a port number`);
    }
    if (config.start !== undefined && typeof config.start !== 'boolean') {
      throw new Error(`${label}: ${key}.start must be a boolean`);
    }
    if (config.init !== undefined && (!Array.isArray(config.init) || config.init.some((f) => typeof f !== 'string'))) {
      throw new Error(`${label}: ${key}.init must be an array of file paths`);
    }
    return {
      key,
      version: config.version ?? null,
      port: config.port ?? null,
      start: config.start ?? true,
      init: config.init ?? [],
    };
  });
}

export function writeProject(file, config) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  return file;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error(`${file}: ${error.message}`);
    throw error;
  }
}

function dependencyEngines(dependencies) {
  const names = Object.keys(dependencies || {});
  const found = [];
  if (names.some((name) => /^(mysql|mysql2|mariadb)$/.test(name))) found.push('mysql');
  if (names.some((name) => /^(pg|postgres|postgresql)$/.test(name))) found.push('postgres');
  if (names.some((name) => /^(mongodb|mongoose)$/.test(name))) found.push('mongodb');
  if (names.some((name) => /^(redis|ioredis)$/.test(name))) found.push('redis');
  return found;
}

/** Best-effort engine recommendation from common project files. */
export function detectProject(dir = process.cwd()) {
  const result = { type: 'unknown', engine: 'redis', reason: 'no dependency found; defaulted to Redis', port: null, init: [] };
  const packageFile = path.join(dir, 'package.json');
  const requirements = path.join(dir, 'requirements.txt');
  const pyproject = path.join(dir, 'pyproject.toml');
  const goMod = path.join(dir, 'go.mod');
  const envFile = path.join(dir, '.env');
  const candidate = [];

  if (fs.existsSync(packageFile)) {
    const pkg = readJson(packageFile);
    candidate.push(...dependencyEngines({ ...pkg.dependencies, ...pkg.devDependencies }));
    result.type = 'node';
  }
  for (const file of [requirements, pyproject]) {
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8').toLowerCase();
    if (/psycopg|postgres/.test(text)) candidate.push('postgres');
    if (/pymysql|mysql/.test(text)) candidate.push('mysql');
    if (/pymongo|motor/.test(text)) candidate.push('mongodb');
    if (/redis/.test(text)) candidate.push('redis');
    result.type = 'python';
  }
  if (fs.existsSync(goMod)) {
    const text = fs.readFileSync(goMod, 'utf8').toLowerCase();
    if (/pgx|lib\/pq/.test(text)) candidate.push('postgres');
    if (/go-sql-driver\/mysql/.test(text)) candidate.push('mysql');
    if (/mongo-driver/.test(text)) candidate.push('mongodb');
    if (/go-redis/.test(text)) candidate.push('redis');
    result.type = 'go';
  }
  if (fs.existsSync(envFile)) {
    const text = fs.readFileSync(envFile, 'utf8');
    const match = /(?:DATABASE_URL|REDIS_URL|MONGODB_URL)=(\w+):\/\/([^\s:]+):?(\d*)/.exec(text);
    if (match) {
      const schemes = { mysql: 'mysql', mariadb: 'mariadb', postgres: 'postgres', postgresql: 'postgres', mongodb: 'mongodb', redis: 'redis' };
      const engine = schemes[match[1].toLowerCase()];
      if (engine) {
        candidate.unshift(engine);
        result.port = match[3] ? Number(match[3]) : null;
      }
    }
  }

  if (candidate.length) {
    result.engine = candidate[0];
    result.reason = `detected from ${result.type === 'unknown' ? 'environment' : result.type} project files`;
  }
  result.init = ['schema.sql', 'db/schema.sql', 'sql/init.sql'].filter((file) => fs.existsSync(path.join(dir, file)));
  return result;
}
