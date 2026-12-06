// Structured system log: one bounded ring buffer shared by the main process,
// the utilityProcess worker and the renderer. Entries carry a level so the
// desktop log page can colour and filter them.
import { format } from 'node:util';

export const LOG_LEVELS = ['debug', 'info', 'success', 'warn', 'error'];
const LEVEL_SET = new Set(LOG_LEVELS);
const LEVEL_ALIASES = { warning: 'warn', verbose: 'debug' };
const MAX_ENTRIES = 2000;

// src/ui/console.js levels -> system log levels
const CORE_LEVELS = {
  out: 'info', info: 'info', hint: 'debug', ok: 'success', warn: 'warn', fail: 'error', err: 'error',
};

// console methods -> system log levels
const CONSOLE_LEVELS = { log: 'info', info: 'info', debug: 'debug', warn: 'warn', error: 'error' };

function normalizeLevel(level) {
  if (LEVEL_SET.has(level)) return level;
  return LEVEL_ALIASES[level] || 'info';
}

export function coreLogEvent({ level, message }) {
  return { level: CORE_LEVELS[level] || normalizeLevel(level), source: 'core', message };
}

export function createLogStore({ max = MAX_ENTRIES, now = () => new Date().toISOString() } = {}) {
  const entries = [];
  const listeners = new Set();
  let seq = 0;

  function push(input) {
    const entry = {
      id: ++seq,
      at: now(),
      level: normalizeLevel(input.level),
      source: String(input.source || 'main'),
      message: String(input.message ?? ''),
    };
    entries.push(entry);
    if (entries.length > max) entries.splice(0, entries.length - max);
    for (const listener of listeners) listener(entry);
    return entry;
  }

  function list({ level = 'all', limit = 500 } = {}) {
    const filtered = level && level !== 'all' ? entries.filter((row) => row.level === level) : entries;
    return { entries: filtered.slice(-limit), levels: LOG_LEVELS };
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function clear() {
    entries.length = 0;
  }

  return { push, list, subscribe, clear, entries };
}

export const systemLog = createLogStore();

/**
 * Route a console object into a log sink. The original methods still run, so
 * terminal / devtools output is unchanged; each call is also stored.
 */
export function captureConsole(sink, source = 'main', target = console) {
  for (const method of Object.keys(CONSOLE_LEVELS)) {
    const original = target[method];
    if (typeof original !== 'function') continue;
    target[method] = (...args) => {
      original.apply(target, args);
      sink.push({ level: CONSOLE_LEVELS[method], source, message: format(...args) });
    };
  }
}
