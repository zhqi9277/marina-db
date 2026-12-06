<script setup lang="ts">
import { onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMarinaStore } from '../stores/marina';

const { t } = useI18n();
const store = useMarinaStore();

onMounted(() => store.runDoctor());
</script>

<template>
  <section>
    <div style="display:flex;align-items:center;justify-content:space-between">
      <h2>{{ t('doctor.title') }}</h2>
      <el-button :loading="store.loading" @click="store.runDoctor">{{ t('doctor.run') }}</el-button>
    </div>
    <div class="marina-grid">
      <div v-for="row in store.doctor" :key="row.name" class="marina-card">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <strong>{{ row.name }}</strong>
          <el-tag :type="row.ok ? 'success' : 'danger'" effect="dark">{{ row.ok ? 'OK' : '!' }}</el-tag>
        </div>
        <p class="marina-code muted">{{ row.value }}</p>
      </div>
    </div>
  </section>
</template>
