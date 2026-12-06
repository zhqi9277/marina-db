<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMarinaStore } from '../stores/marina';

const { t } = useI18n();
const store = useMarinaStore();
const target = ref('');

const options = computed(() => store.engines.flatMap((row) => row.installed.map((version) => `${row.key}@${version}`)));

watch(() => store.selectedRef, (value) => {
  if (value) {
    target.value = value;
    store.loadLogs(value);
  }
}, { immediate: true });
</script>

<template>
  <section>
    <div class="marina-card">
      <div style="display:flex;gap:10px;align-items:center;margin-bottom:12px">
        <el-select v-model="target" style="width:220px">
          <el-option v-for="refValue in options" :key="refValue" :label="refValue" :value="refValue" />
        </el-select>
        <el-select v-model="store.logLines" style="width:120px">
          <el-option :label="t('logs.all')" :value="0" />
          <el-option label="100" :value="100" />
          <el-option label="500" :value="500" />
          <el-option label="1000" :value="1000" />
        </el-select>
        <el-button type="primary" :disabled="!target" :loading="store.loading" @click="store.loadLogs(target, store.logLines)">
          {{ t('common.refresh') }}
        </el-button>
      </div>
      <el-input
        v-model="store.logs"
        type="textarea"
        :rows="20"
        readonly
        class="marina-code"
        :placeholder="t('logs.noLog')"
      />
    </div>
  </section>
</template>
