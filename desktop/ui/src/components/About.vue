<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from '../api';
import type {
  AppEnvironment, AppInfo, CliInfo, DataHomeInfo, DownloadResult, UpdateCheck,
} from '../types';

const { t } = useI18n();
const info = ref<AppInfo | null>(null);
const environment = ref<AppEnvironment | null>(null);
const dataHome = ref<DataHomeInfo | null>(null);
const homeBusy = ref(false);
const homeCopied = ref(false);
const cli = ref<CliInfo | null>(null);
const cliBusy = ref(false);
const cliHint = ref('');
const pathCopied = ref(false);
const update = ref<UpdateCheck | null>(null);
const checking = ref(false);
const downloading = ref(false);
const progress = ref(0);
const download = ref<DownloadResult | null>(null);
const installHint = ref(false);
const expanded = ref(false);
const error = ref('');

const homePath = computed(() => dataHome.value?.home ?? environment.value?.runtime ?? '');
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
    const next = await api.checkUpdate({
      current: info.value.version,
      platform: info.value.platform,
      arch: info.value.arch,
    });
    if (next.latest !== update.value?.latest) download.value = null;
    installHint.value = false;
    update.value = next;
  } catch (cause) {
    error.value = message(cause);
  } finally {
    checking.value = false;
  }
}

async function load() {
  // the launcher check starts a login shell, so the rest of the page renders first
  const launcher = api.cliInfo().then(
    (value) => { cli.value = value; },
    (cause) => { error.value = message(cause); },
  );
  try {
    const [app, env, homeInfo] = await Promise.all([api.appInfo(), api.environment(), api.dataHome()]);
    info.value = app;
    environment.value = env;
    dataHome.value = homeInfo;
    await check();
  } catch (cause) {
    error.value = message(cause);
  }
  await launcher;
}

async function copyHome() {
  if (!homePath.value) return;
  try {
    await navigator.clipboard.writeText(homePath.value);
  } catch {
    return;
  }
  homeCopied.value = true;
  setTimeout(() => { homeCopied.value = false; }, 1500);
}

async function changeDataDir() {
  homeBusy.value = true;
  error.value = '';
  try {
    await api.changeDataHome();
  } catch (cause) {
    error.value = message(cause);
  } finally {
    homeBusy.value = false;
  }
}

async function refreshCli() {
  cli.value = await api.cliInfo();
}

async function copyPathFix() {
  const command = cli.value?.pathFix;
  if (!command) return;
  try {
    await navigator.clipboard.writeText(command);
  } catch {
    return;
  }
  pathCopied.value = true;
  setTimeout(() => { pathCopied.value = false; }, 1500);
}

async function installCli() {
  cliBusy.value = true;
  error.value = '';
  try {
    const result = await api.installCli();
    await refreshCli();
    // a missing PATH is reported by the block below, not by this message
    cliHint.value = result.pathUpdated ? t('about.cliPathAdded') : '';
  } catch (cause) {
    error.value = message(cause);
  } finally {
    cliBusy.value = false;
  }
}

async function removeCli() {
  cliBusy.value = true;
  error.value = '';
  try {
    await api.removeCli();
    await refreshCli();
    cliHint.value = '';
  } catch (cause) {
    error.value = message(cause);
  } finally {
    cliBusy.value = false;
  }
}

async function startUpdate() {
  if (!info.value || !update.value?.asset) return;
  downloading.value = true;
  progress.value = 0;
  error.value = '';
  installHint.value = false;
  const assetName = update.value.asset.name;
  const stop = api.onProgress((event) => {
    if (event.label === assetName) progress.value = event.percent;
  });
  try {
    // the reactive asset cannot cross the structured-clone IPC boundary
    download.value = await api.downloadUpdate({
      asset: { ...update.value.asset },
      dir: info.value.downloadDir,
    });
    progress.value = 100;
  } catch (cause) {
    error.value = message(cause);
  } finally {
    downloading.value = false;
    stop();
  }
}

function install() {
  if (!download.value) return;
  api.openDownload(download.value.file);
  installHint.value = true;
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
          <span class="marina-code">{{ homePath || '—' }}</span>
          <p class="muted marina-about-hint">{{ t('about.runtimeHint') }}</p>
          <div class="marina-about-actions">
            <el-button size="small" link @click="copyHome">
              {{ homeCopied ? t('about.dataDirCopied') : t('about.dataDirCopy') }}
            </el-button>
            <el-button
              v-if="dataHome?.packaged && !dataHome?.overridden"
              size="small"
              :loading="homeBusy"
              @click="changeDataDir"
            >
              {{ t('about.dataDirChange') }}
            </el-button>
          </div>
          <p v-if="dataHome?.packaged && !dataHome?.overridden" class="muted marina-about-hint">{{ t('about.dataDirChangeHint') }}</p>
        </el-descriptions-item>
        <el-descriptions-item :label="t('about.downloadDir')">
          <span class="marina-code">{{ info?.downloadDir ?? '—' }}</span>
        </el-descriptions-item>
      </el-descriptions>
    </div>

    <h3>{{ t('about.cliTitle') }}</h3>
    <div class="marina-card" style="max-width:760px">
      <p class="muted" style="margin-top:0">{{ t('about.cliHint') }}</p>
      <div class="marina-about-actions">
        <el-tag :type="cli?.installed && !cli?.stale ? 'success' : 'info'">
          {{ cli?.stale ? t('about.cliStale') : cli?.installed ? t('about.cliInstalled') : t('about.cliMissing') }}
        </el-tag>
        <el-tag v-if="cli?.installed && cli?.onPath" type="success">{{ t('about.cliOnPath') }}</el-tag>
        <el-tag v-else-if="cli?.installed" type="warning">{{ t('about.cliNotOnPath') }}</el-tag>
        <el-button
          v-if="!cli?.installed || cli?.stale"
          type="primary"
          :disabled="!cli?.available || cliBusy"
          :loading="cliBusy"
          @click="installCli"
        >
          {{ cli?.stale ? t('about.cliReinstall') : t('about.cliInstall') }}
        </el-button>
        <el-button v-else :disabled="cliBusy" :loading="cliBusy" @click="removeCli">{{ t('about.cliRemove') }}</el-button>
      </div>
      <p v-if="cli && !cli.available" class="muted">{{ t('about.cliUnavailable') }}</p>
      <p v-if="cli?.installed" class="marina-code" style="margin-bottom:0">{{ cli.file }}</p>
      <div v-if="cli?.installed && !cli?.onPath" class="marina-cli-fix">
        <p class="muted" style="margin:0 0 6px">
          {{ t('about.cliPathHint', { file: cli.rcFile ?? t('about.cliPathShell') }) }}
        </p>
        <p class="marina-code marina-cli-command">{{ cli.pathFix }}</p>
        <el-button size="small" link @click="copyPathFix">
          {{ pathCopied ? t('about.cliPathCopied') : t('about.cliPathCopy') }}
        </el-button>
      </div>
      <p v-if="cliHint" class="muted">{{ cliHint }}</p>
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
        <el-button v-if="!download" type="primary" :disabled="!update.asset || downloading" :loading="downloading" @click="startUpdate">
          {{ downloading ? t('about.downloading', { percent: progress }) : t('about.download') }}
        </el-button>
        <el-button v-else type="primary" @click="install">{{ t('about.openInstaller') }}</el-button>
        <el-tag v-if="download" type="success" effect="plain">{{ t('about.downloaded') }}</el-tag>
        <el-button link :disabled="!info" @click="api.openRelease(update.release?.pageUrl ?? info?.releasePage ?? '')">
          {{ t('about.releasePage') }}
        </el-button>
      </div>
      <p v-if="update?.available && !update.asset" class="muted">{{ t('about.noAsset') }}</p>
      <p v-if="download" class="muted marina-code">{{ download.file }}</p>
      <p v-if="installHint" class="muted">{{ t('about.installHint') }}</p>
      <el-progress v-if="downloading" :percentage="progress" style="margin-top:12px" />
    </div>
  </section>
</template>
