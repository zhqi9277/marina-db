<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { lifecycleDisabled, lifecycleLabelKey } from '../lifecycle';
import { useMarinaStore } from '../stores/marina';
import type { EngineRow, EngineState } from '../types';

const emit = defineEmits<{ openEngines: []; openDetail: []; openLogs: [] }>();
const { t } = useI18n();
const store = useMarinaStore();

function tagType(state: EngineState | undefined) {
  if (state === 'running') return 'success';
  if (state === 'degraded' || state === 'port-busy') return 'warning';
  if (!state || state === 'absent' || state === 'inactive') return 'info';
  return 'danger';
}

function stateLabel(state: EngineState | undefined) {
  if (state === 'running') return t('common.running');
  if (state === 'absent' || !state) return t('common.absent');
  if (state === 'stopped' || state === 'inactive') return t('common.stopped');
  return state;
}

function refOf(row: EngineRow) {
  return row.installed.length ? `${row.key}@${row.installed.at(-1)}` : row.key;
}

function detail(row: EngineRow) {
  store.select(refOf(row));
  emit('openDetail');
}

function logs(row: EngineRow) {
  store.select(refOf(row));
  store.loadLogs(refOf(row));
  emit('openLogs');
}

function connection(row: EngineRow) {
  const refValue = refOf(row);
  store.select(refValue);
  store.loadConnection(refValue);
  emit('openDetail');
}
</script>

<template>
  <section>
    <h2>{{ t('dashboard.title') }}</h2>
    <div class="marina-metrics">
      <div class="marina-card">
        <div class="muted">{{ t('dashboard.running') }}</div>
        <div class="metric-value">{{ store.runningCount }}</div>
      </div>
      <div class="marina-card">
        <div class="muted">{{ t('dashboard.installed') }}</div>
        <div class="metric-value">{{ store.installedCount }}</div>
      </div>
    </div>

    <div v-if="!store.installedCount" class="marina-card marina-empty">
      <h3>{{ t('dashboard.emptyTitle') }}</h3>
      <p class="muted">{{ t('dashboard.emptyHint') }}</p>
      <el-button type="primary" @click="emit('openEngines')">{{ t('dashboard.openEngines') }}</el-button>
    </div>

    <div v-else class="marina-grid">
      <el-card v-for="row in store.engines" :key="row.key" shadow="hover" class="marina-card">
        <template #header>
          <div style="display:flex;align-items:center;justify-content:space-between">
            <strong>{{ row.label }}</strong>
            <el-tag :type="tagType(row.state)" effect="dark">{{ stateLabel(row.state) }}</el-tag>
          </div>
        </template>
        <div class="muted">{{ row.key }}</div>
        <p>
          {{ t('detail.port') }}: <b>{{ row.port || '—' }}</b>
          &nbsp; PID: <b>{{ row.pid || '—' }}</b>
        </p>
        <p class="muted">{{ row.installed.join(', ') || t('common.absent') }}</p>
        <div class="marina-card-actions">
          <el-button v-if="!row.installed.length" type="primary" @click="store.openInstall(row.key)">
            {{ t('common.install') }}
          </el-button>
          <template v-else>
            <el-button
              type="success"
              :loading="store.loading"
              :disabled="lifecycleDisabled('start', row.state)"
              @click="store.lifecycle(refOf(row), 'start')"
            >{{ t(lifecycleLabelKey('start', row.state)) }}</el-button>
            <el-button
              :loading="store.loading"
              :disabled="lifecycleDisabled('stop', row.state)"
              @click="store.lifecycle(refOf(row), 'stop')"
            >{{ t(lifecycleLabelKey('stop', row.state)) }}</el-button>
            <el-button
              :disabled="lifecycleDisabled('restart', row.state)"
              @click="store.lifecycle(refOf(row), 'restart')"
            >{{ t('common.restart') }}</el-button>
            <el-button @click="detail(row)">{{ t('common.detail') }}</el-button>
            <el-button @click="logs(row)">{{ t('common.logs') }}</el-button>
            <el-button @click="connection(row)">{{ t('common.connection') }}</el-button>
          </template>
        </div>
      </el-card>
    </div>
  </section>
</template>
