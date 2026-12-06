const PHASE_KEYS: Record<string, string> = {
  start: 'progress.start',
  download: 'progress.download',
  verify: 'progress.verify',
  done: 'progress.done',
  extract: 'progress.extract',
  init: 'progress.init',
  startup: 'progress.startup',
  finish: 'progress.finish',
};

export function progressPhaseKey(phase: string): string | null {
  return PHASE_KEYS[phase] ?? null;
}
