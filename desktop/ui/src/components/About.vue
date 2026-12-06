<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../api';
import type { AppEnvironment, AppInfo, DownloadResult, UpdateCheck } from '../types';

const { t } = useI18n();
const info = ref<AppInfo | null>(null);
const environment = ref<AppEnvironment | null>(null);
const update = ref<UpdateCheck | null>(null);
const checking = ref(false);
const downloading = ref(false);
const progress = ref(0);
const download = ref<DownloadResult | null>(null);
const expanded = ref(false);
const error = ref('');

const changelog = computed(() => info.value?.changelog ?? []);
const visibleChangelog = computed(() => (expanded.value ? changelog.value : changelog.value.slice(0, 2)));
const hasMore = computed(() => changelog.value.length > 2);

function message(cause: unknown) {
  return cause instanceof Error ? cause.message : String(cause);
}

async function check() {
  if (!info.value) return;
  checking.value = true;
  error.value = '';
  try {
    update.value = await api.checkUpdate({
      current: info.value.version,
      platform: info.value.platform,
      arch: info.value.arch,
    });
  } catch (cause) {
    error.value = message(cause);
  } finally {
    checking.value = false;
  }
}

async function load() {
  try {
    const [app, env] = await Promise.all([api.appInfo(), api.environment()]);
    info.value = app;
    environment.value = env;
    await check();
  } catch (cause) {
    error.value = message(cause);
  }
}

async function startDownload() {
  if (!info.value || !update.value?.asset) return;
  downloading.value = true;
  progress.value = 0;
  error.value = '';
  const assetName = update.value.asset.name;
  const stop = api.onProgress((event) => {
    if (event.label === assetName) progress.value = event.percent;
  });
  try {
    download.value = await api.downloadUpdate({ asset: update.value.asset, dir: info.value.downloadDir });
    progress.value = 100;
  } catch (cause) {
    error.value = message(cause);
  } finally {
    downloading.value = false;
    stop();
  }
}

onMounted(load);
</script>

<template>
  <section>
    <h2>{{ t('about.title') }}</h2>
    <div v-if="error" class="marina-error">{{ t('common.error') }}: {{ error }}</div>

    <div class="marina-card" style="max-width:760px">
      <div class="marina-about-head">
        <div>
          <strong>{{ info?.name ?? t('about.desktop') }}</strong>
          <p class="muted">{{ info?.version ? `v${info.version}` : '' }}</p>
        </div>
        <el-tag effect="plain">{{ info?.packaged ? 'release' : 'dev' }}</el-tag>
      </div>
      <el-descriptions :column="1" border size="small">
        <el-descriptions-item :label="t('about.version')">{{ info?.version ?? '' }}</el-descriptions-item>
        <el-descriptions-item :label="t('about.environment')">
          Electron {{ info?.electron ?? '—' }} · Node {{ info?.node ?? '—' }} · {{ info?.platform }}/{{ info?.arch }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('about.runtime')">
          <span class="marina-code">{{ environment?.runtime ?? '—' }}</span>
        </el-descriptions-item>
        <el-descriptions-item :label="t('about.downloadDir')">
          <span class="marina-code">{{ info?.downloadDir ?? '—' }}</span>
        </el-descriptions-item>
      </el-descriptions>
    </div>

    <h3>{{ t('about.changelog') }}</h3>
    <div class="marina-card marina-changelog" style="max-width:760px">
      <div v-for="entry in visibleChangelog" :key="entry.version" class="marina-changelog-entry">
        <strong>{{ entry.version }}</strong>
        <span v-if="entry.date" class="muted"> {{ entry.date }}</span>
        <div v-for="(section, index) in entry.sections" :key="section.title ?? index">
          <div v-if="section.title" class="muted">{{ section.title }}</div>
          <ul>
            <li v-for="item in section.items" :key="item">{{ item }}</li>
          </ul>
        </div>
      </div>
      <p v-if="!changelog.length" class="muted">{{ t('common.empty') }}</p>
      <el-button v-if="hasMore" link @click="expanded = !expanded">
        {{ expanded ? t('about.showLess') : t('about.showAll') }}
      </el-button>
    </div>

    <h3>{{ t('about.update') }}</h3>
    <div class="marina-card" style="max-width:760px">
      <div class="marina-about-actions">
        <el-tag v-if="checking" type="info">{{ t('about.checking') }}</el-tag>
        <el-tag v-else-if="update?.error" type="danger">{{ t('about.checkFailed', { message: update.error }) }}</el-tag>
        <el-tag v-else-if="update?.available" type="warning">{{ t('about.available', { version: update.latest }) }}</el-tag>
        <el-tag v-else-if="update" type="success">{{ t('about.upToDate') }}</el-tag>
        <el-button :loading="checking" :disabled="!info" @click="check">{{ t('about.check') }}</el-button>
      </div>

      <div v-if="update?.available" class="marina-about-actions" style="margin-top:12px">
        <el-button type="primary" :disabled="!update.asset || downloading" :loading="downloading" @click="startDownload">
          {{ downloading ? t('about.downloading', { percent: progress }) : t('about.download') }}
        </el-button>
        <el-button v-if="download" @click="api.openDownload(download.file)">{{ t('about.openInstaller') }}</el-button>
        <el-button link :disabled="!info" @click="api.openRelease(update.release?.pageUrl ?? info?.releasePage ?? '')">
          {{ t('about.releasePage') }}
        </el-button>
      </div>
      <p v-if="update?.available && !update.asset" class="muted">{{ t('about.noAsset') }}</p>
      <p v-if="download" class="muted">{{ t('about.downloaded') }}: {{ download.file }}</p>
      <el-progress v-if="downloading" :percentage="progress" style="margin-top:12px" />
    </div>
  </section>
</template>
