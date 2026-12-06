import type { EngineState } from './types';

export type LifecycleAction = 'start' | 'stop' | 'restart';

export function isRunningState(state?: EngineState) {
  return state === 'running' || state === 'degraded' || state === 'port-busy';
}

export function lifecycleDisabled(action: LifecycleAction, state?: EngineState) {
  return action === 'start' ? isRunningState(state) : !isRunningState(state);
}

export function lifecycleLabelKey(action: LifecycleAction, state?: EngineState) {
  if (action === 'start' && lifecycleDisabled(action, state)) return 'common.started';
  if (action === 'stop' && lifecycleDisabled(action, state)) return 'common.stopped';
  if (action === 'start') return 'common.start';
  if (action === 'stop') return 'common.stop';
  return 'common.restart';
}
