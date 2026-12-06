<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';

const { t, locale } = useI18n();
const theme = ref<'light' | 'dark'>('light');

watch(theme, (value) => {
  document.documentElement.dataset.theme = value;
}, { immediate: true });
</script>

<template>
  <section>
    <h2>{{ t('settings.title') }}</h2>
    <div class="marina-card" style="max-width:520px">
      <el-form label-width="110px">
        <el-form-item :label="t('settings.language')">
          <el-select v-model="locale">
            <el-option label="简体中文" value="zh" />
            <el-option label="English" value="en" />
          </el-select>
        </el-form-item>
        <el-form-item :label="t('settings.theme')">
          <el-select v-model="theme">
            <el-option label="Light" value="light" />
            <el-option label="Dark" value="dark" />
          </el-select>
        </el-form-item>
      </el-form>
    </div>
  </section>
</template>
