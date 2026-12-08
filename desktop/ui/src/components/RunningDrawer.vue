<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMarinaStore } from '../stores/marina';

const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ 'open-detail': [string]; 'open-logs': [string] }>();
const { t } = useI18n();
const store = useMarinaStore();

const running = computed(() => store.engines.filter((row) => row.state === 'running'));

function refOf(row: { key: string; version?: string | null; runningVersion?: string | null }) {
  const version = row.runningVersion || row.version;
  return version ? `${row.key}@${version}` : row.key;
}

function detail(refValue: string) {
  open.value = false;
  store.select(refValue);
  store.loadConnection(refValue);
  emit('open-detail', refValue);
}

function logs(refValue: string) {
  open.value = false;
  store.select(refValue);
  emit('open-logs', refValue);
}

function stop(refValue: string) {
  store.lifecycle(refValue, 'stop');
}
</script>

<template>
  <el-drawer v-model="open" :title="t('running.title')" size="420px">
    <p v-if="!running.length" class="muted">{{ t('running.idle') }}</p>
    <div v-for="row in running" :key="row.key" class="marina-task">
      <div class="marina-task-head">
        <strong>{{ row.label }}</strong>
        <el-tag size="small" type="success" effect="dark">{{ refOf(row) }}</el-tag>
      </div>
      <p class="marina-task-line muted">
        {{ t('detail.port') }} {{ row.port }}
      </p>
      <div class="marina-task-actions">
        <el-button size="small" @click="detail(refOf(row))">{{ t('common.detail') }}</el-button>
        <el-button size="small" @click="logs(refOf(row))">{{ t('common.logs') }}</el-button>
        <el-button size="small" type="danger" plain @click="stop(refOf(row))">{{ t('common.stop') }}</el-button>
      </div>
    </div>
  </el-drawer>
</template>
