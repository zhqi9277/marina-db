<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMarinaStore } from '../stores/marina';

type DisplayVersion = {
  version: string;
  major?: string | null;
  size?: number;
  supported?: boolean;
};

type VersionGroup = { major: string; versions: DisplayVersion[] };

const emit = defineEmits<{ openDetail: []; openLogs: [] }>();
const { t } = useI18n();
const store = useMarinaStore();
const selectedKey = ref('');

watch(() => store.engines, (list) => {
  if (!list.length) {
    selectedKey.value = '';
    return;
  }
  if (!list.some((row) => row.key === selectedKey.value)) selectedKey.value = list[0].key;
}, { immediate: true });

function groupVersions(versions: DisplayVersion[]): VersionGroup[] {
  const groups = new Map<string, DisplayVersion[]>();
  for (const version of versions) {
    const major = version.major || version.version;
    const list = groups.get(major) ?? [];
    list.push(version);
    groups.set(major, list);
  }
  return [...groups].map(([major, items]) => ({ major, versions: items }));
}

const engine = computed(() => store.engines.find((row) => row.key === selectedKey.value) || null);
const versionIndex = computed(() => (
  store.versionIndexes.find((item) => item.engine === engine.value?.key) || null
));
const source = computed(() => versionIndex.value?.source || '');
const groups = computed<VersionGroup[]>(() => {
  if (!engine.value) return [];
  const versions: DisplayVersion[] = versionIndex.value?.versions.length
    ? versionIndex.value.versions.slice(0, 12)
    : engine.value.installed.map((version) => ({ version, supported: true }));
  return groupVersions(versions);
});

function isInstalled(version: string) {
  return Boolean(engine.value?.installed.includes(version));
}

function refOf(version: string) {
  return `${engine.value?.key}@${version}`;
}

function sizeOf(bytes?: number) {
  if (!bytes) return '—';
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function openDetail(version: string) {
  const refValue = refOf(version);
  store.select(refValue);
  emit('openDetail');
}

function openLogs(version: string) {
  const refValue = refOf(version);
  store.select(refValue);
  store.loadLogs(refValue);
  emit('openLogs');
}
</script>

<template>
  <section>
    <h2>{{ t('engines.title') }}</h2>
    <div class="marina-engines-layout">
      <div class="marina-engine-list">
        <button
          v-for="row in store.engines"
          :key="row.key"
          type="button"
          class="marina-engine-item"
          :class="{ active: row.key === selectedKey }"
          @click="selectedKey = row.key"
        >
          <span>{{ row.label || row.key }}</span>
          <span class="marina-engine-count">{{ row.installed.length }}</span>
        </button>
      </div>

      <div v-if="engine" class="marina-card marina-engine-detail">
        <div class="marina-engine-detail-head">
          <strong>{{ engine.label || engine.key }}</strong>
          <span v-if="source" class="muted">{{ t('engines.source') }}: {{ source }}</span>
        </div>
        <div v-if="store.versionError" class="muted marina-version-warning">
          {{ t('engines.remoteUnavailable') }}
        </div>
        <div v-if="!groups.length" class="muted marina-version-empty">
          <span>{{ t('engines.noVersions') }}</span>
          <el-button type="primary" size="small" @click="store.openInstall(engine.key)">
            {{ t('common.install') }}
          </el-button>
        </div>
        <div v-else class="marina-version-groups">
          <div v-for="group in groups" :key="group.major" class="marina-version-group">
            <div class="marina-version-group-title">{{ group.major }}</div>
            <div class="marina-version-list">
              <div v-for="version in group.versions" :key="version.version" class="marina-version-row">
                <div class="marina-version-main">
                  <strong>{{ version.version }}</strong>
                  <span class="muted">{{ sizeOf(version.size) }} · {{ version.supported ? '✓' : '—' }}</span>
                </div>
                <el-tag v-if="isInstalled(version.version)" type="success" size="small">
                  {{ t('common.installed') }}
                </el-tag>
                <div class="marina-version-actions">
                  <el-button
                    v-if="!isInstalled(version.version)"
                    type="primary"
                    size="small"
                    @click="store.openInstall(refOf(version.version))"
                  >{{ t('common.install') }}</el-button>
                  <template v-else>
                    <el-button size="small" @click="openDetail(version.version)">{{ t('common.detail') }}</el-button>
                    <el-button size="small" @click="openLogs(version.version)">{{ t('common.logs') }}</el-button>
                    <el-button size="small" @click="store.changeVersion(refOf(version.version))">
                      {{ t('common.use') }}
                    </el-button>
                    <el-button
                      size="small"
                      type="danger"
                      plain
                      @click="store.remove(refOf(version.version))"
                    >{{ t('common.remove') }}</el-button>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div v-else class="marina-card muted">{{ t('common.empty') }}</div>
    </div>
  </section>
</template>
