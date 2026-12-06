<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { useI18n } from 'vue-i18n';
import { useMarinaStore } from '../stores/marina';
import type { DoctorRow } from '../types';

const { t } = useI18n();
const store = useMarinaStore();

onMounted(() => store.runDoctor());

const LABELS: Record<string, string> = {
  platform: 'doctor.check.platform',
  node: 'doctor.check.node',
  tar: 'doctor.check.tar',
  MARINA_HOME: 'doctor.check.home',
  libs: 'doctor.check.libs',
  ports: 'doctor.check.ports',
};

const HINTS: Record<string, string> = {
  node: 'doctor.hint.node',
  tar: 'doctor.hint.tar',
  MARINA_HOME: 'doctor.hint.home',
  libs: 'doctor.hint.libs',
  ports: 'doctor.hint.ports',
};

const VALUE_KEYS: Record<string, string> = {
  'no foreign listeners': 'doctor.value.noPortConflicts',
  'no installed engine binaries to inspect': 'doctor.value.noBinaries',
  missing: 'doctor.value.tarMissing',
};

const rows = computed(() => [...store.doctor].sort((a, b) => Number(a.ok) - Number(b.ok)));
const failures = computed(() => store.doctor.filter((row) => !row.ok).length);
const checkedAt = computed(() => {
  if (!store.doctorAt) return '';
  const date = new Date(store.doctorAt);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('zh-CN', { hour12: false });
});
const summary = computed(() => {
  if (!store.doctor.length) return store.loading ? t('doctor.checking') : t('doctor.empty');
  return failures.value
    ? t('doctor.summaryFailed', { count: failures.value, total: store.doctor.length })
    : t('doctor.summaryOk', { total: store.doctor.length });
});

function label(row: DoctorRow) {
  const key = LABELS[row.name];
  return key ? t(key) : row.name;
}

function hint(row: DoctorRow) {
  const key = HINTS[row.name];
  return key ? t(key) : t('doctor.hint.generic');
}

function displayValue(row: DoctorRow) {
  const key = VALUE_KEYS[row.value];
  if (key) return t(key);
  const inspected = /^all inspected engine libraries are self-contained \((\d+) checked\)$/.exec(row.value);
  return inspected ? t('doctor.value.libsOk', { count: Number(inspected[1]) }) : row.value;
}

function showRawName(row: DoctorRow) {
  const key = LABELS[row.name];
  return Boolean(key) && t(key) !== row.name;
}

async function copy(value: string) {
  if (!navigator.clipboard) return;
  await navigator.clipboard.writeText(value).then(
    () => ElMessage.success(t('doctor.copied')),
    () => ElMessage.error(t('doctor.copyFailed')),
  );
}
</script>

<template>
  <section>
    <header class="marina-doctor-bar">
      <div>
        <h2>{{ t('doctor.title') }}</h2>
        <p class="marina-doctor-summary" :class="{ 'marina-doctor-summary--bad': failures }">
          {{ summary }}<template v-if="checkedAt"> · {{ t('doctor.checkedAt', { time: checkedAt }) }}</template>
        </p>
      </div>
      <el-button :loading="store.loading" @click="store.runDoctor">{{ t('doctor.run') }}</el-button>
    </header>

    <div v-if="store.loading && !rows.length" class="marina-grid">
      <div v-for="index in 3" :key="index" class="marina-card">
        <el-skeleton :rows="2" animated />
      </div>
    </div>
    <el-empty v-else-if="!rows.length" :description="t('doctor.empty')" />
    <div v-else class="marina-grid">
      <article
        v-for="row in rows"
        :key="row.name"
        class="marina-card marina-doctor-card"
        :class="{ 'marina-doctor-card--bad': !row.ok }"
      >
        <div class="marina-doctor-head">
          <div class="marina-doctor-name">
            <strong>{{ label(row) }}</strong>
            <code v-if="showRawName(row)" class="marina-doctor-key">{{ row.name }}</code>
          </div>
          <el-tag :type="row.ok ? 'success' : 'danger'" effect="dark" size="small">
            {{ row.ok ? 'OK' : t('doctor.failed') }}
          </el-tag>
        </div>
        <p class="marina-doctor-value">{{ displayValue(row) }}</p>
        <p v-if="!row.ok" class="marina-doctor-hint">{{ hint(row) }}</p>
        <div class="marina-doctor-foot">
          <el-button link size="small" @click="copy(row.value)">{{ t('doctor.copy') }}</el-button>
        </div>
      </article>
    </div>
  </section>
</template>
