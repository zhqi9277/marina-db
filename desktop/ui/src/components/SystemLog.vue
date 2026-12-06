<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useI18n } from 'vue-i18n';
import { useMarinaStore } from '../stores/marina';
import type { SystemLogLevel } from '../types';

const { t } = useI18n();
const store = useMarinaStore();
const level = ref<'all' | SystemLogLevel>('all');
const query = ref('');
const follow = ref(true);
const listRef = ref<HTMLElement | null>(null);

const LEVELS: Array<'all' | SystemLogLevel> = ['all', 'debug', 'info', 'success', 'warn', 'error'];
const TAG_TYPES: Record<SystemLogLevel, 'info' | 'primary' | 'success' | 'warning' | 'danger'> = {
  debug: 'info', info: 'primary', success: 'success', warn: 'warning', error: 'danger',
};

const rows = computed(() => {
  const needle = query.value.trim().toLowerCase();
  return store.systemLogs.filter((row) => (level.value === 'all' || row.level === level.value)
    && (!needle || row.message.toLowerCase().includes(needle)));
});

function time(at: string) {
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? at : date.toLocaleTimeString('zh-CN', { hour12: false });
}

async function scrollToEnd() {
  await nextTick();
  const el = listRef.value;
  if (el) el.scrollTop = el.scrollHeight;
}

watch(rows, () => { if (follow.value) scrollToEnd(); });

onMounted(async () => {
  await store.loadSystemLogs();
  await scrollToEnd();
});

async function clear() {
  try {
    await ElMessageBox.confirm(t('systemLog.clearConfirm'), t('systemLog.clear'), { type: 'warning' });
  } catch {
    return;
  }
  await store.clearSystemLogs();
  ElMessage.success(t('systemLog.cleared'));
}
</script>

<template>
  <section class="marina-log">
    <header class="marina-log-bar">
      <h2>{{ t('systemLog.title') }}</h2>
      <el-radio-group v-model="level" size="small">
        <el-radio-button v-for="key in LEVELS" :key="key" :value="key">
          {{ t(`systemLog.level.${key}`) }}
        </el-radio-button>
      </el-radio-group>
      <el-input v-model="query" class="marina-log-search" size="small" clearable :placeholder="t('systemLog.search')" />
      <el-checkbox v-model="follow">{{ t('systemLog.follow') }}</el-checkbox>
      <el-button size="small" @click="store.loadSystemLogs()">{{ t('common.refresh') }}</el-button>
      <el-button size="small" @click="clear">{{ t('systemLog.clear') }}</el-button>
    </header>
    <div ref="listRef" class="marina-log-list">
      <p v-if="!rows.length" class="muted">{{ t('systemLog.empty') }}</p>
      <div v-for="row in rows" :key="row.id" class="marina-log-row" :class="`marina-log-row--${row.level}`">
        <span class="marina-log-time">{{ time(row.at) }}</span>
        <el-tag :type="TAG_TYPES[row.level]" size="small" effect="dark">{{ t(`systemLog.level.${row.level}`) }}</el-tag>
        <span class="marina-log-source">{{ row.source }}</span>
        <span class="marina-log-message">{{ row.message }}</span>
      </div>
    </div>
    <footer class="marina-log-foot">{{ t('systemLog.count', { count: rows.length }) }}</footer>
  </section>
</template>
