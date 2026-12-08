// HTTP download with redirects, resume, sha256 verification and progress.
import https from 'node:https';
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { progress, info, warn } from '../ui/console.js';

const MAX_REDIRECTS = 6;
// some mirrors (aliyun) answer 403 to non-browser user agents
const DEFAULT_HEADERS = {
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) marina/0.1',
  accept: '*/*',
};

export function cancelledError() {
  return Object.assign(new Error('install cancelled'), { name: 'AbortError', code: 'CANCELLED' });
}

function request(url, opts = {}, redirects = 0) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https:') ? https : http;
    // Node cancels the request itself when the signal aborts; destroy() keeps
    // the error stable across Node versions
    const req = lib.get(url, { headers: { ...DEFAULT_HEADERS, ...(opts.headers || {}) }, signal: opts.signal }, (res) => {
      const { statusCode, headers } = res;
      if ([301, 302, 303, 307, 308].includes(statusCode) && headers.location) {
        res.resume();
        if (redirects >= MAX_REDIRECTS) return reject(new Error(`too many redirects for ${url}`));
        const next = new URL(headers.location, url).toString();
        return resolve(request(next, opts, redirects + 1));
      }
      if (statusCode !== 200 && statusCode !== 206) {
        res.resume();
        return reject(Object.assign(new Error(`HTTP ${statusCode} for ${url}`), { statusCode }));
      }
      resolve(res);
    });
    req.on('error', reject);
    req.setTimeout(opts.timeout || 30000, () => req.destroy(new Error(`timeout: ${url}`)));
  });
}

export async function fetchText(url, { timeout = 20000, headers } = {}) {
  const res = await request(url, { timeout, headers });
  const chunks = [];
  for await (const chunk of res) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

export async function fetchJson(url, opts) {
  const text = await fetchText(url, opts);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`invalid JSON from ${url}: ${text.slice(0, 120)}`);
  }
}

export async function headSize(url) {
  try {
    const res = await request(url, { headers: { Range: 'bytes=0-0' }, timeout: 15000 });
    const range = res.headers['content-range'];
    res.resume();
    if (range && /\/(\d+)$/.test(range)) return Number(RegExp.$1);
    return Number(res.headers['content-length'] || 0) || null;
  } catch {
    return null;
  }
}

export async function sha256File(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    fs.createReadStream(file)
      .on('data', (d) => h.update(d))
      .on('end', () => resolve(h.digest('hex')))
      .on('error', reject);
  });
}

/**
 * Download `url` to `dest`, verifying sha256 (when provided).
 * Resumes a previous `.part` file when the server supports ranges.
 */
export async function downloadFile(url, dest, { sha256, size, label = path.basename(dest), retries = 2, onProgress, signal } = {}) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });

  if (signal?.aborted) throw cancelledError();

  const emitProgress = (phase, received, total = 0, speed = 0) => {
    if (!onProgress) return;
    onProgress({
      phase,
      label,
      received,
      total,
      percent: total ? Math.min(100, Math.floor((received / total) * 100)) : 0,
      speed,
    });
  };

  if (fs.existsSync(dest) && sha256) {
    const got = await sha256File(dest);
    if (got === sha256 && (size == null || fs.statSync(dest).size === size)) {
      info(`${label} already in cache (sha256 ok)`);
      emitProgress('done', size ?? 0, size ?? 0);
      return dest;
    }
    fs.rmSync(dest, { force: true });
  }

  const part = `${dest}.part`;
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    let start = fs.existsSync(part) ? fs.statSync(part).size : 0;
    try {
      if (size != null && start >= size) {
        fs.rmSync(part, { force: true });
        start = 0;
      }
      const headers = start > 0 ? { Range: `bytes=${start}-` } : {};
      const res = await request(url, { headers, signal });
      const range = /^bytes (\d+)-\d+\/(\d+|\*)$/.exec(res.headers['content-range'] || '');
      const resumed = res.statusCode === 206 && start > 0 && Number(range?.[1]) === start;
      if (res.statusCode === 206 && !(resumed || (start === 0 && range?.[1] === '0'))) {
        res.resume();
        fs.rmSync(part, { force: true });
        throw new Error(`invalid download range for ${label}`);
      }
      if (!resumed) start = 0;
      const bytes = Number(res.headers['content-length'] || 0) || 0;
      const totalBytes = size ?? (Number(range?.[2]) || (bytes ? start + bytes : 0));
      const bar = progress(label, totalBytes);
      let received = start;
      const started = Date.now();
      const speed = () => {
        const secs = (Date.now() - started) / 1000;
        return secs > 0.5 ? received / 1048576 / secs : 0;
      };
      emitProgress('start', received, totalBytes);
      try {
        await pipeline(res, new Transform({
          transform(chunk, _encoding, callback) {
            received += chunk.length;
            bar.update(received);
            emitProgress('download', received, totalBytes, speed());
            callback(null, chunk);
          },
        }), fs.createWriteStream(part, { flags: resumed ? 'a' : 'w' }));
      } finally {
        bar.done();
      }

      if (totalBytes && received !== totalBytes) {
        fs.rmSync(part, { force: true });
        throw new Error(`incomplete download for ${label}: received ${received} of ${totalBytes} bytes`);
      }

      emitProgress('verify', received, totalBytes, speed());
      if (sha256) {
        const got = await sha256File(part);
        if (got !== sha256) {
          fs.rmSync(part, { force: true });
          throw new Error(`sha256 mismatch for ${label}\n  expected ${sha256}\n  actual   ${got}`);
        }
      }
      fs.renameSync(part, dest);
      emitProgress('done', received, totalBytes, speed());
      return dest;
    } catch (e) {
      // an aborted request must not be retried, and the .part file stays for a
      // later resume
      if (signal?.aborted) throw cancelledError();
      lastErr = e;
      if (e.statusCode === 416) fs.rmSync(part, { force: true });
      if (attempt < retries) warn(`${label}: ${e.message} — retrying (${attempt + 2}/${retries + 1})`);
    }
  }
  throw lastErr;
}
