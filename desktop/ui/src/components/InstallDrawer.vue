<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { useI18n } from 'vue-i18n';
import { api } from '../api';
import { useMarinaStore } from '../stores/marina';
import type { JavaChoice, RuntimeCheck } from '../types';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ initialRef?: string | null }>();
const { t } = useI18n();
const store = useMarinaStore();
const engineKey = ref('');
const version = ref('');
const useFile = ref(false);
const picking = ref(false);
const submitting = ref(false);
const form = reactive({ port: null as number | null, file: '', force: false, use: true });

// Java pre-flight: only engines without a bundled interpreter set this dialog
const javaDialog = ref(false);
const javaCheck = ref<RuntimeCheck | null>(null);
const javaChoice = ref<'jre' | 'jdk' | 'path'>('jre');
const javaPath = ref('');
const pendingRef = ref('');

const engines = computed(() => store.engines.map((row) => ({ value: row.key, label: row.label })));
const currentEngine = computed(() => store.engines.find((row) => row.key === engineKey.value) || null);
const currentVersion = computed(() => {
  const index = store.versionIndexes.find((item) => item.engine === engineKey.value);
  return index?.versions.find((row) => row.version === version.value) || null;
});
const versions = computed(() => {
  if (!engineKey.value) return [];
  const index = store.versionIndexes.find((item) => item.engine === engineKey.value);
  if (index?.versions.length) return index.versions.map((row) => row.version);
  return store.engines.find((row) => row.key === engineKey.value)?.installed ?? [];
});
const busy = computed(() => Boolean(engineKey.value) && store.engineBusy(engineKey.value));

watch(() => props.initialRef, (value) => {
  if (!value) {
    engineKey.value = '';
    version.value = '';
    return;
  }
  const [key, refVersion] = value.split('@');
  engineKey.value = key;
  version.value = refVersion || '';
}, { immediate: true });

watch([engineKey, versions], ([key, list]) => {
  form.port = store.engines.find((row) => row.key === key)?.port ?? null;
  if (key && !list.includes(version.value)) version.value = list[0] || '';
});

watch(open, (value) => {
  if (!value) {
    useFile.value = false;
    form.file = '';
    javaDialog.value = false;
    javaCheck.value = null;
    javaPath.value = '';
    pendingRef.value = '';
  }
});

async function pickPackage() {
  picking.value = true;
  try {
    const file = await api.pickFile();
    if (file) form.file = file;
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : String(cause));
  } finally {
    picking.value = false;
  }
}

async function queue(refValue: string, java?: JavaChoice) {
  // the install keeps running after the drawer closes; its progress shows in
  // the task list so another engine can be queued right away
  const running = store.startInstall({
    ref: refValue,
    port: form.port || null,
    file: useFile.value ? form.file.trim() || undefined : undefined,
    force: form.force,
    use: form.use,
    java,
  });
  open.value = false;
  ElMessage.info(t('task.started', { ref: refValue }));
  const ok = await running;
  if (ok) ElMessage.success(t('install.success', { ref: refValue }));
  else ElMessage.error(store.taskError(refValue) || t('common.error'));
}

async function submit() {
  const refValue = version.value ? `${engineKey.value}@${version.value}` : engineKey.value;
  submitting.value = true;
  try {
    // a JVM is never downloaded behind the user's back: check first, then ask
    if (currentEngine.value?.runtime) {
      const required = currentVersion.value?.java ?? currentEngine.value.runtime.major;
      const check = await api.runtimeCheck({ ref: refValue, major: required });
      if (check.required && !check.match) {
        javaCheck.value = check;
        pendingRef.value = refValue;
        javaChoice.value = 'jre';
        javaDialog.value = true;
        return;
      }
    }
    await queue(refValue);
  } finally {
    submitting.value = false;
  }
}

async function confirmJava() {
  const choice: JavaChoice = javaChoice.value === 'path' ? { path: javaPath.value.trim() } : javaChoice.value;
  const target = pendingRef.value;
  javaDialog.value = false;
  submitting.value = true;
  try {
    await queue(target, choice);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <el-drawer v-model="open" :title="t('install.title')" size="460px">
    <el-form :model="form" label-width="90px">
      <el-form-item :label="t('install.engine')">
        <el-select v-model="engineKey" style="width:100%">
          <el-option v-for="row in engines" :key="row.value" :label="row.label" :value="row.value" />
        </el-select>
      </el-form-item>
      <el-form-item :label="t('install.version')">
        <el-select v-model="version" clearable :placeholder="t('install.latest')" style="width:100%">
          <el-option v-for="row in versions" :key="row" :label="row" :value="row" />
        </el-select>
      </el-form-item>
      <el-form-item :label="t('install.port')">
        <el-input-number v-model="form.port" :min="1" :max="65535" controls-position="right" />
      </el-form-item>
      <el-form-item>
        <el-checkbox v-model="useFile">{{ t('install.useFile') }}</el-checkbox>
      </el-form-item>
      <el-form-item v-if="useFile" :label="t('install.file')">
        <div class="marina-file-pick">
          <el-input v-model="form.file" placeholder="/path/to/package.tar.gz" />
          <el-button :loading="picking" @click="pickPackage">{{ t('install.pickFile') }}</el-button>
        </div>
      </el-form-item>
      <el-form-item>
        <el-checkbox v-model="form.force">{{ t('install.force') }}</el-checkbox>
        <el-checkbox v-model="form.use">{{ t('install.use') }}</el-checkbox>
      </el-form-item>
      <el-form-item v-if="busy">
        <span class="muted">{{ t('task.busy') }}</span>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="open = false">{{ t('common.cancel') }}</el-button>
      <el-button type="primary" :disabled="!engineKey || busy" :loading="submitting" @click="submit">
        {{ t('common.submit') }}
      </el-button>
    </template>
  </el-drawer>

  <el-dialog v-model="javaDialog" :title="t('install.javaTitle')" width="440px" append-to-body>
    <p class="muted">
      {{ javaCheck?.found.length
        ? t('install.javaFound', { found: javaCheck.found.map((row) => row.major).join(', '), major: javaCheck?.required })
        : t('install.javaMissing', { major: javaCheck?.required }) }}
    </p>
    <el-radio-group v-model="javaChoice" class="java-options">
      <el-radio value="jre">{{ t('install.javaJre') }}</el-radio>
      <el-radio value="jdk">{{ t('install.javaJdk') }}</el-radio>
      <el-radio value="path">{{ t('install.javaPath') }}</el-radio>
    </el-radio-group>
    <el-input
      v-if="javaChoice === 'path'"
      v-model="javaPath"
      :placeholder="t('install.javaPathPlaceholder')"
      class="java-path"
    />
    <template #footer>
      <el-button @click="javaDialog = false">{{ t('common.cancel') }}</el-button>
      <el-button
        type="primary"
        :loading="submitting"
        :disabled="javaChoice === 'path' && !javaPath.trim()"
        @click="confirmJava"
      >
        {{ t('common.submit') }}
      </el-button>
    </template>
  </el-dialog>
</template>
