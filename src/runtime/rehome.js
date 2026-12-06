// Rewrite generated files that embed absolute runtime paths after the home
// directory moves (engine configs, PATH shims).
import { buildCtx, engineList, installedVersions } from '../core/registry.js';
import { renderConfig } from './config.js';
import { installShims } from './shims.js';

export function refreshGeneratedPaths() {
  const refreshed = [];
  for (const engine of engineList) {
    if (!engine.renderConfig) continue;
    for (const pick of installedVersions(engine)) {
      const ctx = buildCtx(engine, pick);
      if (!ctx.root) continue;
      renderConfig(ctx, { force: true });
      refreshed.push(`${engine.key}@${pick.version}`);
    }
  }
  installShims();
  return refreshed;
}
