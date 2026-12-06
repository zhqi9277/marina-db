<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { useI18n } from 'vue-i18n';
import { api } from '../api';
import { progressPhaseKey } from '../progress';
import { useMarinaStore } from '../stores/marina';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ initialRef?: string | null }>();
const { t } = useI18n();
const store = useMarinaStore();
const engineKey = ref('');
const version = ref('');
const useFile = ref(false);
const picking = ref(false);
const form = reactive({ port: null as number | null, file: '', force: false, use: true });

const engines = computed(() => store.engines.map((row) => ({ value: row.key, label: row.label })));
const versions = computed(() => {
  if (!engineKey.value) return [];
  const index = store.versionIndexes.find((item) => item.engine === engineKey.value);
  if (index?.versions.length) return index.versions.map((row) => row.version);
  return store.engines.find((row) => row.key === engineKey.value)?.installed ?? [];
});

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

async function submit() {
  const refValue = version.value ? `${engineKey.value}@${version.value}` : engineKey.value;
  const result = await store.install({
    ref: refValue,
    port: form.port || null,
    file: useFile.value ? form.file.trim() || undefined : undefined,
    force: form.force,
    use: form.use,
  });
  if (result) ElMessage.success(t('install.success'));
  else ElMessage.error(store.error || t('common.error'));
}

const phasePercent = computed(() => (store.installState?.total ? store.installState.percent : 0));
const phaseIndeterminate = computed(() => !store.installState?.total);
const phaseText = computed(() => {
  const event = store.installState;
  if (!event) return t('install.preparing');
  const key = progressPhaseKey(event.phase);
  return key ? t(key) : event.phase;
});

const elapsed = ref(0);
let timer: ReturnType<typeof setInterval> | undefined;
watch(() => store.installing, (active) => {
  if (timer) clearInterval(timer);
  timer = undefined;
  elapsed.value = 0;
  if (active) timer = setInterval(() => { elapsed.value += 1; }, 1000);
}, { immediate: true });
onUnmounted(() => { if (timer) clearInterval(timer); });
const elapsedText = computed(() => `${Math.floor(elapsed.value / 60)}:${String(elapsed.value % 60).padStart(2, '0')}`);
</script>

<template>
  <el-drawer v-model="open" :title="t('install.title')" size="460px">
    <el-form :model="form" label-width="90px" :disabled="store.installing">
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
    </el-form>
    <div v-if="store.installing" class="marina-install-status">
      <el-progress
        :percentage="phasePercent"
        :indeterminate="phaseIndeterminate"
        :duration="2"
        :show-text="false"
        :stroke-width="6"
      />
      <p class="marina-install-phase">
        {{ phaseText }}<template v-if="store.installState?.total"> {{ store.installState.percent }}%</template>
        <span class="marina-install-elapsed">{{ t('install.elapsed') }} {{ elapsedText }}</span>
      </p>
    </div>
    <template #footer>
      <el-button @click="open = false">{{ t('common.cancel') }}</el-button>
      <el-button type="primary" :disabled="!engineKey" :loading="store.installing" @click="submit">
        {{ t('common.submit') }}
      </el-button>
    </template>
  </el-drawer>
</template>
