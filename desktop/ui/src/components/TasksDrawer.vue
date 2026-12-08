<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { progressPhaseKey } from '../progress';
import { useMarinaStore } from '../stores/marina';
import type { InstallTask } from '../stores/marina';

const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const store = useMarinaStore();

function phaseText(task: InstallTask) {
  if (task.status === 'error') return t('task.status.error');
  if (task.status === 'done') return t('progress.finish');
  const key = progressPhaseKey(task.phase);
  return key ? t(key) : task.phase;
}

function tagType(task: InstallTask) {
  if (task.status === 'error') return 'danger';
  return task.status === 'done' ? 'success' : 'warning';
}
</script>

<template>
  <el-drawer v-model="open" :title="t('task.title')" size="420px">
    <div v-if="!store.tasks.length" class="muted">{{ t('task.idle') }}</div>
    <div v-for="task in store.tasks" :key="task.id" class="marina-task">
      <div class="marina-task-head">
        <strong>{{ task.ref }}</strong>
        <el-tag size="small" :type="tagType(task)" effect="plain">{{ phaseText(task) }}</el-tag>
      </div>
      <el-progress
        :percentage="task.percent"
        :indeterminate="task.status === 'running' && !task.total"
        :duration="2"
        :show-text="false"
        :stroke-width="6"
      />
      <p class="marina-task-line muted">
        <span v-if="task.total">{{ task.percent }}% · {{ task.received }} / {{ task.total }}</span>
        <span v-else-if="task.status === 'running'">{{ t('install.preparing') }}</span>
      </p>
      <p v-if="task.error" class="marina-task-error">{{ task.error }}</p>
    </div>
    <template #footer>
      <el-button :disabled="!store.tasks.length" @click="store.clearFinishedTasks()">
        {{ t('task.clear') }}
      </el-button>
    </template>
  </el-drawer>
</template>
