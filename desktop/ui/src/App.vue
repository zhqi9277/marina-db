<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { api } from './api';
import { progressPhaseKey } from './progress';
import { useMarinaStore } from './stores/marina';
import type { ProgressEvent } from './types';
import Dashboard from './components/Dashboard.vue';
import Detail from './components/Detail.vue';
import Doctor from './components/Doctor.vue';
import Engines from './components/Engines.vue';
import InstallDrawer from './components/InstallDrawer.vue';
import Logs from './components/Logs.vue';
import Settings from './components/Settings.vue';
import About from './components/About.vue';
import SystemLog from './components/SystemLog.vue';

type Page = 'dashboard' | 'engines' | 'doctor' | 'systemlog' | 'settings' | 'about';

const { t } = useI18n();
const store = useMarinaStore();
const current = ref<Page>('dashboard');
const detailOpen = ref(false);
const logsOpen = ref(false);
const windowApi = typeof window === 'undefined' ? undefined : window.marinaWindow;
const customControls = computed(() => Boolean(windowApi && windowApi.platform !== 'darwin'));
let unsubscribe: (() => void) | undefined;
let unsubscribeLog: (() => void) | undefined;

function toggleMaximize() {
  windowApi?.maximize();
}

function openDetail() {
  if (store.selectedRef) store.loadConnection(store.selectedRef);
  detailOpen.value = true;
}

function openLogs() {
  logsOpen.value = true;
}

function openLogsFromDetail() {
  detailOpen.value = false;
  openLogs();
}

const installOpen = computed({
  get: () => store.installTarget !== null,
  set: (value: boolean) => {
    if (value) store.openInstall('');
    else store.closeInstall();
  },
});

const tasks = computed(() => Object.entries(store.progress).map(([label, event]) => ({ ...event, label })));

function taskText(task: ProgressEvent) {
  const key = progressPhaseKey(task.phase);
  const phase = key ? t(key) : task.phase;
  return task.total ? `${phase} ${task.percent}%` : phase;
}

onMounted(() => {
  unsubscribe = api.onProgress(store.applyProgress);
  unsubscribeLog = api.onLog(store.appendLog);
  store.refresh();
  store.refreshVersions();
  store.refreshAutostart();
});

onUnmounted(() => {
  unsubscribe?.();
  unsubscribeLog?.();
});
</script>

<template>
  <div class="marina-app">
    <header class="marina-titlebar" @dblclick="customControls && toggleMaximize()">
      <span class="marina-titlebar-title">{{ t('app') }}</span>
      <div v-if="customControls" class="marina-titlebar-controls">
        <button type="button" aria-label="Minimize" @click="windowApi?.minimize()">−</button>
        <button type="button" aria-label="Maximize" @click="toggleMaximize()">□</button>
        <button type="button" aria-label="Close" class="marina-window-close" @click="windowApi?.close()">×</button>
      </div>
    </header>

    <el-container class="marina-shell">
      <el-aside class="marina-aside" width="220px">
        <div class="marina-brand">
          <h1>{{ t('app') }}</h1>
          <p>{{ t('subtitle') }}</p>
        </div>
        <el-menu :default-active="current" @select="(key: string) => current = key as Page">
          <el-menu-item index="dashboard">{{ t('nav.dashboard') }}</el-menu-item>
          <el-menu-item index="engines">{{ t('nav.engines') }}</el-menu-item>
          <el-menu-item index="doctor">{{ t('nav.doctor') }}</el-menu-item>
          <el-menu-item index="systemlog">{{ t('nav.systemLog') }}</el-menu-item>
          <el-menu-item index="settings">{{ t('nav.settings') }}</el-menu-item>
          <el-menu-item index="about">{{ t('nav.about') }}</el-menu-item>
        </el-menu>
      </el-aside>

      <el-container>
        <el-header class="marina-header">
          <el-tag type="success" effect="dark">{{ store.runningCount }} {{ t('common.running') }}</el-tag>
          <el-button type="primary" @click="store.openInstall('')">{{ t('common.install') }}</el-button>
        </el-header>

        <el-main class="marina-main">
          <div v-if="store.error" class="marina-error">{{ t('common.error') }}: {{ store.error }}</div>
          <Dashboard
            v-if="current === 'dashboard'"
            @open-engines="current = 'engines'"
            @open-detail="openDetail"
            @open-logs="openLogs"
          />
          <Engines
            v-else-if="current === 'engines'"
            @open-detail="openDetail"
            @open-logs="openLogs"
          />
          <Doctor v-else-if="current === 'doctor'" />
          <SystemLog v-else-if="current === 'systemlog'" />
          <About v-else-if="current === 'about'" />
          <Settings v-else />
        </el-main>

        <el-footer class="marina-footer">
          <strong>{{ t('task.title') }}</strong>
          <template v-if="tasks.length">
            <el-tag v-for="task in tasks" :key="task.label" type="info" effect="plain">
              {{ task.label }} · {{ taskText(task) }}
            </el-tag>
            <el-button link @click="store.clearProgress">Clear</el-button>
          </template>
          <span v-else class="muted">{{ t('task.idle') }}</span>
        </el-footer>
      </el-container>
    </el-container>

    <InstallDrawer v-model="installOpen" :initial-ref="store.installTarget" />
    <el-drawer v-model="detailOpen" :title="t('nav.detail')" size="520px">
      <Detail @open-logs="openLogsFromDetail" />
    </el-drawer>
    <el-drawer v-model="logsOpen" :title="t('logs.title')" size="640px">
      <Logs />
    </el-drawer>
  </div>
</template>
