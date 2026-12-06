<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMarinaStore } from '../stores/marina';

const open = defineModel<boolean>({ required: true });
const props = defineProps<{ initialRef?: string | null }>();
const { t } = useI18n();
const store = useMarinaStore();
const engineKey = ref('');
const version = ref('');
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

async function submit() {
  const refValue = version.value ? `${engineKey.value}@${version.value}` : engineKey.value;
  await store.install({
    ref: refValue,
    port: form.port || null,
    file: form.file || undefined,
    force: form.force,
    use: form.use,
  });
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
      <el-form-item :label="t('install.file')">
        <el-input v-model="form.file" placeholder="/path/to/package.tar.gz" />
      </el-form-item>
      <el-form-item>
        <el-checkbox v-model="form.force">{{ t('install.force') }}</el-checkbox>
        <el-checkbox v-model="form.use">{{ t('install.use') }}</el-checkbox>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="open = false">{{ t('common.cancel') }}</el-button>
      <el-button type="primary" :disabled="!engineKey" :loading="store.loading" @click="submit">
        {{ t('common.submit') }}
      </el-button>
    </template>
  </el-drawer>
</template>
